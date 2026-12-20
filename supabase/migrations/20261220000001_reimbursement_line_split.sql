-- ============================================================================
-- Split a reimbursement across several budget lines.
--
-- The area officer (or treasurer) files an approved request under one or more
-- lines of its budget area, with an amount on each; the amounts must add up to
-- the request exactly. The treasurer accepts the split by paying out, or sends
-- the request back to the officer (approved -> submitted) with a note.
--
-- reimbursements.line_item_id is superseded by this table: existing values are
-- copied over and the app no longer reads or writes the column.
-- ============================================================================

CREATE TABLE reimbursement_line_allocations (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reimbursement_id uuid NOT NULL REFERENCES reimbursements(id) ON DELETE CASCADE,
  line_item_id     uuid NOT NULL REFERENCES budget_line_items(id) ON DELETE CASCADE,
  amount           numeric(10,2) NOT NULL CHECK (amount > 0),
  created_by       uuid REFERENCES persons(id) ON DELETE SET NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (reimbursement_id, line_item_id)
);

CREATE INDEX reimbursement_line_allocations_line_item_idx
  ON reimbursement_line_allocations (line_item_id);

ALTER TABLE reimbursement_line_allocations ENABLE ROW LEVEL SECURITY;

-- Visible to exactly the people who can see the request itself (the
-- reimbursements RLS applies inside the subquery).
CREATE POLICY reimbursement_line_allocations_select
  ON reimbursement_line_allocations FOR SELECT
  USING (reimbursement_id IN (SELECT id FROM reimbursements));

-- No INSERT / UPDATE / DELETE policies on purpose: the only write path is
-- set_reimbursement_allocations() below, which replaces a request's whole
-- split in one transaction and checks who is asking.

ALTER TABLE reimbursements ADD COLUMN return_note text;

INSERT INTO reimbursement_line_allocations (reimbursement_id, line_item_id, amount)
SELECT id, line_item_id, amount
FROM reimbursements
WHERE line_item_id IS NOT NULL;

-- ── Replace a request's split ───────────────────────────────────────────────
-- p_allocations: [{"line_item_id": "<uuid>", "amount": 12.34}, ...]; an empty
-- array clears the split (the request then counts as not assigned to a line).

CREATE OR REPLACE FUNCTION set_reimbursement_allocations(
  p_reimbursement_id uuid,
  p_allocations jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r            reimbursements%ROWTYPE;
  is_treasurer boolean;
  is_officer   boolean;
  v_count      integer;
  v_distinct   integer;
  v_total      numeric;
  v_foreign    integer;
BEGIN
  IF p_allocations IS NULL OR jsonb_typeof(p_allocations) <> 'array' THEN
    RAISE EXCEPTION 'The split must be a list of budget lines';
  END IF;

  SELECT * INTO r FROM reimbursements WHERE id = p_reimbursement_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Reimbursement not found';
  END IF;

  is_treasurer := r.group_id IN (SELECT get_my_module_admin_group_ids('treasurer'));
  is_officer := r.proposal_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM budget_proposals bp
    WHERE bp.id = r.proposal_id
      AND bp.position_id IN (SELECT get_my_position_ids())
  );

  IF NOT (is_treasurer OR is_officer) THEN
    RAISE EXCEPTION 'Only the treasurer or this budget area''s officer can assign budget lines'
      USING ERRCODE = '42501';
  END IF;
  IF r.status = 'rejected' THEN
    RAISE EXCEPTION 'A rejected reimbursement cannot be assigned to budget lines';
  END IF;
  IF r.status IN ('reimbursed', 'credited') AND NOT is_treasurer THEN
    RAISE EXCEPTION 'Only the treasurer can change the split after payment'
      USING ERRCODE = '42501';
  END IF;
  IF r.proposal_id IS NULL THEN
    RAISE EXCEPTION 'This request has no budget area to pick lines from';
  END IF;

  SELECT count(*),
         count(DISTINCT e->>'line_item_id'),
         coalesce(sum((e->>'amount')::numeric), 0),
         count(*) FILTER (WHERE NOT EXISTS (
           SELECT 1 FROM budget_line_items li
           WHERE li.id = (e->>'line_item_id')::uuid
             AND li.proposal_id = r.proposal_id
         ))
    INTO v_count, v_distinct, v_total, v_foreign
  FROM jsonb_array_elements(p_allocations) AS e;

  IF v_count > 0 THEN
    IF v_distinct <> v_count THEN
      RAISE EXCEPTION 'Each budget line can only appear once in a split';
    END IF;
    IF v_foreign > 0 THEN
      RAISE EXCEPTION 'A chosen line is not part of this request''s budget area';
    END IF;
    IF v_total <> r.amount THEN
      RAISE EXCEPTION 'The split must add up to the full amount of the request';
    END IF;
  END IF;

  DELETE FROM reimbursement_line_allocations WHERE reimbursement_id = r.id;

  INSERT INTO reimbursement_line_allocations (reimbursement_id, line_item_id, amount, created_by)
  SELECT r.id, (e->>'line_item_id')::uuid, (e->>'amount')::numeric, (SELECT get_my_person_id())
  FROM jsonb_array_elements(p_allocations) AS e;
END;
$$;

REVOKE ALL ON FUNCTION set_reimbursement_allocations(uuid, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION set_reimbursement_allocations(uuid, jsonb) TO authenticated;

-- ── Workflow: let the treasurer send an approved request back ──────────────
-- Unchanged from 20260722000004 except for the approved -> submitted step.

CREATE OR REPLACE FUNCTION enforce_reimbursement_transition()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  is_treasurer boolean;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.group_id <> OLD.group_id
     OR NEW.submitted_by <> OLD.submitted_by
     OR NEW.amount <> OLD.amount
     OR NEW.description <> OLD.description
     OR NEW.occurred_on <> OLD.occurred_on
     OR NEW.receipt_paths IS DISTINCT FROM OLD.receipt_paths
     OR NEW.proposal_id IS DISTINCT FROM OLD.proposal_id THEN
    RAISE EXCEPTION 'A submitted reimbursement request cannot be altered — reject it and ask for a new one';
  END IF;

  is_treasurer :=
    OLD.group_id IN (SELECT get_my_module_admin_group_ids('treasurer'));

  IF NEW.status = OLD.status THEN
    -- Attaching the credit's progress entry is the one legal edit to a
    -- resolved row (treasurer, credited, entry not yet linked)
    IF OLD.status = 'credited'
       AND is_treasurer
       AND OLD.applied_progress_entry_id IS NULL
       AND NEW.applied_progress_entry_id IS NOT NULL THEN
      RETURN NEW;
    END IF;
    IF OLD.status IN ('rejected', 'reimbursed', 'credited') THEN
      RAISE EXCEPTION 'This reimbursement is resolved and read-only';
    END IF;
    RETURN NEW;
  END IF;

  IF OLD.status = 'submitted' AND NEW.status IN ('approved', 'rejected') THEN
    RETURN NEW; -- area officer or treasurer, per the update policy
  END IF;

  -- The treasurer disagrees with the officer's budget-line split: back to the
  -- officer to redo it (return_note says why)
  IF OLD.status = 'approved' AND NEW.status = 'submitted' THEN
    IF NOT is_treasurer THEN
      RAISE EXCEPTION 'Only a treasurer can send an approved reimbursement back';
    END IF;
    RETURN NEW;
  END IF;

  IF OLD.status = 'approved' AND NEW.status IN ('reimbursed', 'credited', 'rejected') THEN
    IF NOT is_treasurer THEN
      RAISE EXCEPTION 'Only a treasurer can resolve an approved reimbursement';
    END IF;
    RETURN NEW;
  END IF;

  -- Rolling back a credit whose progress entry failed to create: the flip
  -- happened but nothing was ever credited, so the treasurer may retry
  IF OLD.status = 'credited' AND NEW.status = 'approved'
     AND OLD.applied_progress_entry_id IS NULL THEN
    IF NOT is_treasurer THEN
      RAISE EXCEPTION 'Only a treasurer can revert a credit';
    END IF;
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Invalid reimbursement status change (% → %)', OLD.status, NEW.status;
END;
$$;
