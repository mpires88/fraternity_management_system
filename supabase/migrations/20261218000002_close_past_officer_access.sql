-- Past officers still counted as current ones. APPROVED by the user 2026-12-18
-- ("1. drop 2. set each assignment end date to its term's end date 3. add the
-- check"). Traced the same day — see docs/PLAN.md.
--
-- "Current" means term_end IS NULL, and term rollover closes old assignments.
-- The 244 imported assignments (Spring 2011 – Spring 2025) were never closed,
-- so 86 people — 70 of them alumni — still passed as treasurer / house manager
-- / rush chair / budget holder in 24 policies. Dormant only because none of
-- them had signed in yet.

-- ── 1. A public list of officers ────────────────────────────────────────────
-- Phase-1 view (20260402000000), granted to anon, owned by postgres and so not
-- subject to RLS: full name + position title of every "current" role holder
-- was readable with the public anon key. No app code uses it.
DROP VIEW IF EXISTS current_system_role_holders;

-- ── 2. Close assignments that belong to finished terms ──────────────────────
-- An assignment for a completed term ended, at the latest, when that term did.
UPDATE position_assignments pa
SET term_end = t.ends_on
FROM terms t
WHERE t.id = pa.term_id
  AND pa.term_end IS NULL
  AND t.status = 'completed';

-- ── 3. An open assignment alone is never enough ─────────────────────────────
-- Both helpers trusted the assignment row and nothing else: someone who left
-- the group, or was expelled, kept module access until an admin remembered to
-- end the assignment. Require a current, non-expelled membership in the same
-- group (get_my_group_ids()).
CREATE OR REPLACE FUNCTION get_my_module_admin_group_ids(p_module text)
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT group_id FROM get_my_admin_group_ids() AS group_id
  UNION
  SELECT pa.group_id
  FROM position_assignments pa
  JOIN positions p ON p.id = pa.position_id
  JOIN system_position_roles spr ON spr.id = p.system_role_id
  WHERE pa.person_id = (SELECT get_my_person_id())
    AND pa.term_end IS NULL
    AND pa.group_id IN (SELECT get_my_group_ids())
    AND (
      (p_module = 'rush' AND spr.is_rush_chair IS TRUE)
      OR (p_module = 'treasurer' AND spr.is_treasurer IS TRUE)
      OR (p_module = 'house_manager' AND spr.is_house_manager IS TRUE)
    )
$$;

CREATE OR REPLACE FUNCTION get_my_position_ids()
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT pa.position_id
  FROM position_assignments pa
  WHERE pa.person_id = (SELECT get_my_person_id())
    AND pa.term_end IS NULL
    AND pa.group_id IN (SELECT get_my_group_ids())
$$;
