-- Let the treasurer or the area's officer change which budget line a PAID
-- (reimbursed / credited) reimbursement is filed under, so spent-against-budget
-- can be corrected after payout. Everything else on a resolved row stays
-- frozen, and rejected rows stay fully read-only. Only the same-status branch
-- changes; the rest of the function is unchanged from
-- 20260722000004_reimbursement_credit_trigger_refinement.sql.

CREATE OR REPLACE FUNCTION public.enforce_reimbursement_transition() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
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
    -- Re-filing a paid request under a different budget line is bookkeeping,
    -- not a change to the request: allowed for whoever the update policy
    -- admits (treasurer or the area's officer), as long as nothing else moves
    IF OLD.status IN ('reimbursed', 'credited')
       AND NEW.line_item_id IS DISTINCT FROM OLD.line_item_id
       AND NEW.term_id IS NOT DISTINCT FROM OLD.term_id
       AND NEW.approved_by IS NOT DISTINCT FROM OLD.approved_by
       AND NEW.approved_at IS NOT DISTINCT FROM OLD.approved_at
       AND NEW.resolved_by IS NOT DISTINCT FROM OLD.resolved_by
       AND NEW.resolved_at IS NOT DISTINCT FROM OLD.resolved_at
       AND NEW.resolution_note IS NOT DISTINCT FROM OLD.resolution_note
       AND NEW.applied_progress_entry_id IS NOT DISTINCT FROM OLD.applied_progress_entry_id
       AND NEW.external_ref IS NOT DISTINCT FROM OLD.external_ref THEN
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
