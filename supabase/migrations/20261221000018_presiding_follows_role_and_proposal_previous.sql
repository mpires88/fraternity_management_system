-- Two fixes found walking Phase 20 through signed in.
--
-- 1. The presiding office follows the core role.
--    Approvals look for `positions.is_presiding_officer`. A position can be
--    linked to the presiding core role (`system_role_id`) and still have the
--    flag false -- any position linked before 20261221000011, or inserted
--    with the role but without the flag. Then "nobody holds the presiding
--    office" and no screen can set it. The flag now follows the role.
--
-- 2. A change proposal keeps the values it replaces.
--    The card showed "from -> to" by reading the requirement as it stands,
--    so once a change was approved it read "$120 -> $120". The proposal now
--    stores the rules as they were when it was made.

-- ── 1. Presiding office ──────────────────────────────────────────────────────

-- Named to run after positions_write_guard (BEFORE triggers fire in name
-- order): the guard clears a role a signed-in person tries to set on insert.
CREATE OR REPLACE FUNCTION positions_presiding_follows_role()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.system_role_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM system_position_roles r
    WHERE r.id = NEW.system_role_id AND r.is_presiding_officer IS TRUE
  ) THEN
    NEW.is_presiding_officer := true;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS positions_zz_presiding_follows_role ON positions;
CREATE TRIGGER positions_zz_presiding_follows_role
  BEFORE INSERT OR UPDATE ON positions
  FOR EACH ROW EXECUTE FUNCTION positions_presiding_follows_role();

UPDATE positions p
SET is_presiding_officer = true
FROM system_position_roles r
WHERE r.id = p.system_role_id
  AND r.is_presiding_officer IS TRUE
  AND p.is_presiding_officer IS NOT TRUE;

-- ── 2. What a proposal replaces ──────────────────────────────────────────────

ALTER TABLE requirement_change_proposals
  ADD COLUMN IF NOT EXISTS previous jsonb;

COMMENT ON COLUMN requirement_change_proposals.previous IS
  'The requirement''s rules when the change was proposed. NULL on proposals made before 20261221000018.';

CREATE OR REPLACE FUNCTION requirement_change_proposals_keep_previous()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  SELECT jsonb_build_object(
           'due_at', r.due_at, 'occurs_at', r.occurs_at,
           'amount_cents', r.amount_cents, 'quota_target', r.quota_target,
           'requires_verification', r.requires_verification
         )
  INTO NEW.previous
  FROM requirements r WHERE r.id = NEW.requirement_id;
  RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION requirement_change_proposals_keep_previous() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS requirement_change_proposals_keep_previous ON requirement_change_proposals;
CREATE TRIGGER requirement_change_proposals_keep_previous
  BEFORE INSERT ON requirement_change_proposals
  FOR EACH ROW EXECUTE FUNCTION requirement_change_proposals_keep_previous();

-- Same as 20261221000012, plus `previous`.
CREATE OR REPLACE FUNCTION get_requirement_change_proposals(p_group_id uuid, p_term_id uuid)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.created_at DESC, x.id), '[]'::jsonb)
  FROM (
    SELECT cp.id, cp.requirement_id, cp.kind, cp.changes, cp.previous, cp.reason, cp.approver,
           cp.vote_rule, cp.tie_rule, cp.status, cp.tied, cp.proposed_by, cp.created_at,
           cp.decided_at, cp.decision_note,
           proposer.full_name AS proposer_name,
           decider.full_name AS decided_by_name,
           jsonb_build_object(
             'title', r.title, 'kind', r.kind, 'due_at', r.due_at, 'occurs_at', r.occurs_at,
             'amount_cents', r.amount_cents, 'quota_target', r.quota_target,
             'quota_unit', r.quota_unit, 'requires_verification', r.requires_verification
           ) AS requirement,
           coalesce((
             SELECT jsonb_agg(jsonb_build_object('person_id', v.person_id, 'vote', v.vote))
             FROM requirement_change_votes v WHERE v.proposal_id = cp.id
           ), '[]'::jsonb) AS votes
    FROM requirement_change_proposals cp
    JOIN requirements r ON r.id = cp.requirement_id
    JOIN persons proposer ON proposer.id = cp.proposed_by
    LEFT JOIN persons decider ON decider.id = cp.decided_by
    WHERE cp.group_id = p_group_id AND (p_term_id IS NULL OR r.term_id = p_term_id)
      AND cp.id IN (SELECT get_my_visible_change_proposal_ids())
      AND (cp.status = 'pending' OR cp.decided_at > now() - interval '14 days')
  ) x
$$;
REVOKE ALL ON FUNCTION get_requirement_change_proposals(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION get_requirement_change_proposals(uuid, uuid) TO authenticated;
