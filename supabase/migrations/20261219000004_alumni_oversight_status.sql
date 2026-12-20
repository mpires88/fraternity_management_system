-- The "alumni only" oversight view matched nobody. 20261212000004 looked for
-- a status with slug 'alumni', but the alumni status is 'alumni_brother'
-- (see dal/dashboard.ts, and every live group_memberships row) — no status
-- has the slug 'alumni'. So a relationship that grants only can_view_alumni
-- (the alumni group `supports` the chapter, for event invitations) showed an
-- empty roster. The offline fixture used 'alumni' too, which hid it.
--
-- 'alumni_suspended' is deliberately not included: the view exists to invite
-- alumni in good standing.
--
-- Same bodies as 20261218000003 / 20261212000004 apart from the slug.

CREATE OR REPLACE FUNCTION get_my_overseen_person_ids()
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT gm.person_id
  FROM group_memberships gm
  WHERE gm.group_id IN (SELECT get_my_overseen_group_ids('can_view_members'))
  UNION
  SELECT gm.person_id
  FROM group_memberships gm
  JOIN status_definitions sd ON sd.id = gm.status_id
  WHERE sd.slug = 'alumni_brother'
    AND gm.ended_at IS NULL
    AND gm.group_id IN (SELECT get_my_overseen_group_ids('can_view_alumni'))
  UNION
  SELECT pa.person_id
  FROM position_assignments pa
  WHERE (pa.term_end IS NULL OR pa.term_end > CURRENT_DATE)
    AND pa.group_id IN (SELECT get_my_overseen_group_ids('can_view_leadership'))
$$;

DROP POLICY IF EXISTS group_memberships_oversight_select ON group_memberships;
CREATE POLICY group_memberships_oversight_select ON group_memberships FOR SELECT
USING (
  group_id IN (SELECT get_my_overseen_group_ids('can_view_members'))
  OR (
    ended_at IS NULL
    AND group_id IN (SELECT get_my_overseen_group_ids('can_view_alumni'))
    AND status_id IN (SELECT id FROM status_definitions WHERE slug = 'alumni_brother')
  )
);
