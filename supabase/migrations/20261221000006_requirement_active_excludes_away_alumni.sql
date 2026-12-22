-- Phase 20.4c (user decision 2026-12-21): "All active members" leaves out
-- people whose status is Away or Alumni Brother, as it already left out
-- Expelled. A chapter's own extra statuses still count as active; "Chosen
-- statuses" is there for anything finer. Their unfinished all-member items
-- go void (kept, not counted); the last statement does that once for what
-- they already hold.
-- Mirrors NOT_ACTIVE_STATUS_SLUGS in lib/utils/requirements.ts.

CREATE OR REPLACE FUNCTION requirement_audience_person_ids(p_requirement_id uuid)
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT DISTINCT x.person_id
  FROM requirements r
  JOIN groups g ON g.id = r.group_id
  CROSS JOIN LATERAL (
    SELECT gm.person_id
    FROM group_memberships gm
    JOIN status_definitions sd ON sd.id = gm.status_id
    WHERE gm.group_id = r.group_id
      AND gm.ended_at IS NULL
      AND (
        (r.assign_to = 'all_active'
            AND sd.slug NOT IN ('expelled', 'away', 'alumni', 'alumni_brother')
            AND (sd.slug <> 'candidate'
                 OR g.settings -> 'general' -> 'candidates_count_as_active'
                    IS DISTINCT FROM 'false'::jsonb))
        OR (r.assign_to = 'role_types' AND sd.slug <> 'expelled'
            AND gm.role_type_id = ANY (coalesce(r.audience_role_type_ids, '{}')))
        OR (r.assign_to = 'statuses'
            AND gm.status_id = ANY (coalesce(r.audience_status_ids, '{}')))
      )
    UNION ALL
    SELECT pa.person_id
    FROM position_assignments pa
    WHERE r.assign_to = 'positions'
      AND pa.group_id = r.group_id
      AND pa.term_id = r.term_id
      AND pa.position_id = ANY (coalesce(r.audience_position_ids, '{}'))
    UNION ALL
    SELECT sm.person_id
    FROM subgroup_members sm
    JOIN subgroups s ON s.id = sm.subgroup_id
    WHERE r.assign_to = 'subgroups'
      AND s.group_id = r.group_id
      AND sm.left_at IS NULL
      AND sm.subgroup_id = ANY (coalesce(r.audience_subgroup_ids, '{}'))
  ) x
  WHERE r.id = p_requirement_id;
$$;

REVOKE ALL ON FUNCTION requirement_audience_person_ids(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION requirement_audience_person_ids(uuid) TO service_role;

-- One-off: items these people already hold stop counting now. Nothing is
-- added or deleted here.
UPDATE requirement_assignments ra
SET voided_at = now()
FROM requirements r
JOIN terms t ON t.id = r.term_id AND t.status = 'active'
WHERE ra.requirement_id = r.id
  AND r.is_active
  AND r.assign_to = 'all_active'
  AND ra.voided_at IS NULL
  AND ra.status IN ('pending', 'submitted')
  AND ra.person_id NOT IN (SELECT requirement_audience_person_ids(r.id));
