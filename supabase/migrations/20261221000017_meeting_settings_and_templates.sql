-- Phase 21.1: meeting settings and templates (PLAN Phase 21, decisions 2, 3,
-- 4, 8, 11 and 12).
--
-- 1. Templates: the sections a meeting starts with. One built-in template
--    belongs to no group and everyone can read it; a group makes its own.
--    A section has a kind; only a general section can be closed.
-- 2. Per event category: whether minutes are kept, who takes them, which
--    template a meeting starts from, who can read the minutes and who can
--    read their closed sections.
-- 3. The group's publishing deadline, read from its settings.
--
-- Templates are written only through the functions below.

-- ── 1. Templates ─────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS meeting_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid REFERENCES groups(id) ON DELETE CASCADE,  -- NULL = built in
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 60),
  archived_at timestamptz,
  created_by uuid REFERENCES persons(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS meeting_templates_group_name_key
  ON meeting_templates (group_id, lower(name)) WHERE group_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS meeting_template_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id uuid NOT NULL REFERENCES meeting_templates(id) ON DELETE CASCADE,
  position integer NOT NULL CHECK (position >= 1),
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 80),
  kind text NOT NULL DEFAULT 'general'
    CHECK (kind IN ('roll_call', 'approval', 'reports', 'general')),
  is_closed boolean NOT NULL DEFAULT false,
  -- Roll call, approval of the last minutes and reports are always open.
  CONSTRAINT meeting_template_sections_closed_check CHECK (NOT is_closed OR kind = 'general'),
  UNIQUE (template_id, position)
);

ALTER TABLE meeting_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE meeting_template_sections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS meeting_templates_select ON meeting_templates;
CREATE POLICY meeting_templates_select ON meeting_templates
  FOR SELECT USING (group_id IS NULL OR group_id IN (SELECT get_my_group_ids()));

DROP POLICY IF EXISTS meeting_template_sections_select ON meeting_template_sections;
CREATE POLICY meeting_template_sections_select ON meeting_template_sections
  FOR SELECT USING (template_id IN (SELECT t.id FROM meeting_templates t));

REVOKE ALL ON meeting_templates, meeting_template_sections FROM anon, authenticated;
GRANT SELECT ON meeting_templates, meeting_template_sections TO authenticated;
GRANT ALL ON meeting_templates, meeting_template_sections TO service_role;

-- The built-in template.
INSERT INTO meeting_templates (id, group_id, name)
VALUES ('00000000-0000-0000-0000-0000000000a1', NULL, 'Standard meeting')
ON CONFLICT (id) DO NOTHING;

INSERT INTO meeting_template_sections (template_id, position, title, kind) VALUES
  ('00000000-0000-0000-0000-0000000000a1', 1, 'Roll call', 'roll_call'),
  ('00000000-0000-0000-0000-0000000000a1', 2, 'Approval of the last minutes', 'approval'),
  ('00000000-0000-0000-0000-0000000000a1', 3, 'Officer reports', 'reports'),
  ('00000000-0000-0000-0000-0000000000a1', 4, 'Old business', 'general'),
  ('00000000-0000-0000-0000-0000000000a1', 5, 'New business', 'general'),
  ('00000000-0000-0000-0000-0000000000a1', 6, 'Announcements', 'general')
ON CONFLICT (template_id, position) DO NOTHING;

-- Creates a group's template or replaces one's name and sections.
-- p_sections: [{ "title": text, "kind": text, "is_closed": boolean }, …] in order.
CREATE OR REPLACE FUNCTION save_meeting_template(
  p_group_id uuid,
  p_template_id uuid,
  p_name text,
  p_sections jsonb
)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name text := btrim(coalesce(p_name, ''));
  v_id uuid := p_template_id;
  v_count int;
  s jsonb;
  i int := 0;
  v_title text;
  v_kind text;
  v_closed boolean;
BEGIN
  IF p_group_id IS NULL OR p_group_id NOT IN (SELECT get_my_admin_group_ids()) THEN
    RAISE EXCEPTION 'Only group admins can change meeting templates' USING ERRCODE = '42501';
  END IF;
  IF char_length(v_name) NOT BETWEEN 1 AND 60 THEN
    RAISE EXCEPTION 'Give the template a name of up to 60 characters' USING ERRCODE = '22023';
  END IF;
  IF jsonb_typeof(p_sections) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'A template needs at least one section' USING ERRCODE = '22023';
  END IF;
  v_count := jsonb_array_length(p_sections);
  IF v_count NOT BETWEEN 1 AND 20 THEN
    RAISE EXCEPTION 'A template has between 1 and 20 sections' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1 FROM meeting_templates t
    WHERE t.group_id = p_group_id AND lower(t.name) = lower(v_name)
      AND t.id IS DISTINCT FROM p_template_id
  ) THEN
    RAISE EXCEPTION 'There is already a template called "%"', v_name USING ERRCODE = '23505';
  END IF;

  -- Check every section before anything is written.
  FOR s IN SELECT value FROM jsonb_array_elements(p_sections) LOOP
    i := i + 1;
    v_title := btrim(coalesce(s ->> 'title', ''));
    v_kind := coalesce(s ->> 'kind', 'general');
    v_closed := coalesce((s ->> 'is_closed')::boolean, false);
    IF char_length(v_title) NOT BETWEEN 1 AND 80 THEN
      RAISE EXCEPTION 'Every section needs a title of up to 80 characters' USING ERRCODE = '22023';
    END IF;
    IF v_kind NOT IN ('roll_call', 'approval', 'reports', 'general') THEN
      RAISE EXCEPTION 'That is not a kind of section' USING ERRCODE = '22023';
    END IF;
    IF v_closed AND v_kind <> 'general' THEN
      RAISE EXCEPTION 'Roll call, approval of the last minutes and reports are always open'
        USING ERRCODE = '22023';
    END IF;
    IF v_kind = 'roll_call' AND i <> 1 THEN
      RAISE EXCEPTION 'Roll call comes first' USING ERRCODE = '22023';
    END IF;
  END LOOP;
  IF (SELECT count(*) FROM jsonb_array_elements(p_sections) e WHERE e ->> 'kind' = 'roll_call') > 1
     OR (SELECT count(*) FROM jsonb_array_elements(p_sections) e WHERE e ->> 'kind' = 'approval') > 1 THEN
    RAISE EXCEPTION 'A template has one roll call and one approval of the last minutes at most'
      USING ERRCODE = '22023';
  END IF;

  IF v_id IS NULL THEN
    INSERT INTO meeting_templates (group_id, name, created_by)
    VALUES (p_group_id, v_name, get_my_person_id())
    RETURNING id INTO v_id;
  ELSE
    UPDATE meeting_templates SET name = v_name, updated_at = now()
    WHERE id = v_id AND group_id = p_group_id AND archived_at IS NULL;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'That template is no longer there' USING ERRCODE = 'P0002';
    END IF;
    DELETE FROM meeting_template_sections WHERE template_id = v_id;
  END IF;

  INSERT INTO meeting_template_sections (template_id, position, title, kind, is_closed)
  SELECT v_id, e.ord, btrim(e.value ->> 'title'), coalesce(e.value ->> 'kind', 'general'),
         coalesce((e.value ->> 'is_closed')::boolean, false)
  FROM jsonb_array_elements(p_sections) WITH ORDINALITY AS e(value, ord);

  RETURN v_id;
END $$;

REVOKE ALL ON FUNCTION save_meeting_template(uuid, uuid, text, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION save_meeting_template(uuid, uuid, text, jsonb) TO authenticated;

-- Archives a template or brings it back. One that a kind of meeting still
-- starts from cannot be archived.
CREATE OR REPLACE FUNCTION archive_meeting_template(p_template_id uuid, p_archived boolean)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_group uuid;
  v_used text;
BEGIN
  SELECT t.group_id INTO v_group FROM meeting_templates t WHERE t.id = p_template_id;
  IF v_group IS NULL OR v_group NOT IN (SELECT get_my_admin_group_ids()) THEN
    RAISE EXCEPTION 'Only group admins can change meeting templates' USING ERRCODE = '42501';
  END IF;
  IF p_archived THEN
    SELECT c.name INTO v_used FROM event_categories c
    WHERE c.minutes_template_id = p_template_id AND c.archived_at IS NULL AND c.keeps_minutes
    ORDER BY c.display_order LIMIT 1;
    IF v_used IS NOT NULL THEN
      RAISE EXCEPTION '"%" still starts from this template. Choose another one for it first', v_used
        USING ERRCODE = '23503';
    END IF;
  END IF;
  UPDATE meeting_templates
  SET archived_at = CASE WHEN p_archived THEN coalesce(archived_at, now()) END, updated_at = now()
  WHERE id = p_template_id;
END $$;

-- ── 2. Minutes settings on a kind of meeting ─────────────────────────────────

ALTER TABLE event_categories
  ADD COLUMN IF NOT EXISTS keeps_minutes boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS minutes_position_id uuid REFERENCES positions(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS minutes_template_id uuid REFERENCES meeting_templates(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS minutes_audience text NOT NULL DEFAULT 'group'
    CHECK (minutes_audience IN ('group', 'statuses', 'subgroup', 'present')),
  ADD COLUMN IF NOT EXISTS minutes_audience_status_ids uuid[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS minutes_audience_subgroup_id uuid REFERENCES subgroups(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS closed_audience text NOT NULL DEFAULT 'present'
    CHECK (closed_audience IN ('statuses', 'subgroup', 'present')),
  ADD COLUMN IF NOT EXISTS closed_audience_status_ids uuid[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS closed_audience_subgroup_id uuid REFERENCES subgroups(id) ON DELETE SET NULL;

REVOKE ALL ON FUNCTION archive_meeting_template(uuid, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION archive_meeting_template(uuid, boolean) TO authenticated;

-- Checks one audience choice and returns nothing; raises when it is not valid.
CREATE OR REPLACE FUNCTION check_minutes_audience(
  p_group_id uuid, p_audience text, p_status_ids uuid[], p_subgroup_id uuid
)
RETURNS void
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_audience = 'statuses' THEN
    IF coalesce(cardinality(p_status_ids), 0) = 0 THEN
      RAISE EXCEPTION 'Choose at least one status' USING ERRCODE = '22023';
    END IF;
    IF EXISTS (
      SELECT 1 FROM unnest(p_status_ids) AS x(id)
      WHERE NOT EXISTS (
        SELECT 1 FROM status_definitions d
        WHERE d.id = x.id AND (d.group_id IS NULL OR d.group_id = p_group_id)
      )
    ) THEN
      RAISE EXCEPTION 'That status is not part of this group' USING ERRCODE = '22023';
    END IF;
  ELSIF p_audience = 'subgroup' THEN
    IF p_subgroup_id IS NULL OR NOT EXISTS (
      SELECT 1 FROM subgroups s WHERE s.id = p_subgroup_id AND s.group_id = p_group_id
    ) THEN
      RAISE EXCEPTION 'Choose one of this group''s subgroups' USING ERRCODE = '22023';
    END IF;
  END IF;
END $$;

REVOKE ALL ON FUNCTION check_minutes_audience(uuid, text, uuid[], uuid) FROM PUBLIC;

CREATE OR REPLACE FUNCTION guard_event_category_minutes()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- The two built-in meetings keep minutes from the start. Board minutes
  -- start out readable by those present until an admin chooses otherwise.
  IF TG_OP = 'INSERT' AND NEW.slug IN ('chapter_meeting', 'exec_board_meeting') THEN
    NEW.keeps_minutes := NEW.takes_attendance;
    IF NEW.slug = 'exec_board_meeting' THEN NEW.minutes_audience := 'present'; END IF;
  END IF;

  -- Minutes begin with the roll call, so they need attendance.
  IF NOT NEW.takes_attendance THEN NEW.keeps_minutes := false; END IF;

  IF NEW.minutes_position_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM positions p WHERE p.id = NEW.minutes_position_id AND p.group_id = NEW.group_id
  ) THEN
    RAISE EXCEPTION 'That position is not part of this group' USING ERRCODE = '22023';
  END IF;

  IF NEW.minutes_template_id IS NOT NULL
     AND (TG_OP = 'INSERT' OR NEW.minutes_template_id IS DISTINCT FROM OLD.minutes_template_id)
     AND NOT EXISTS (
       SELECT 1 FROM meeting_templates t
       WHERE t.id = NEW.minutes_template_id AND t.archived_at IS NULL
         AND (t.group_id IS NULL OR t.group_id = NEW.group_id)
     ) THEN
    RAISE EXCEPTION 'That template is not available to this group' USING ERRCODE = '22023';
  END IF;

  PERFORM check_minutes_audience(NEW.group_id, NEW.minutes_audience,
    NEW.minutes_audience_status_ids, NEW.minutes_audience_subgroup_id);
  PERFORM check_minutes_audience(NEW.group_id, NEW.closed_audience,
    NEW.closed_audience_status_ids, NEW.closed_audience_subgroup_id);

  -- Keep only what the chosen audience uses.
  IF NEW.minutes_audience <> 'statuses' THEN NEW.minutes_audience_status_ids := '{}'; END IF;
  IF NEW.minutes_audience <> 'subgroup' THEN NEW.minutes_audience_subgroup_id := NULL; END IF;
  IF NEW.closed_audience <> 'statuses' THEN NEW.closed_audience_status_ids := '{}'; END IF;
  IF NEW.closed_audience <> 'subgroup' THEN NEW.closed_audience_subgroup_id := NULL; END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS event_categories_minutes_guard ON event_categories;
CREATE TRIGGER event_categories_minutes_guard
  BEFORE INSERT OR UPDATE ON event_categories
  FOR EACH ROW EXECUTE FUNCTION guard_event_category_minutes();

-- Groups that exist already.
UPDATE event_categories SET keeps_minutes = true
WHERE slug IN ('chapter_meeting', 'exec_board_meeting') AND takes_attendance;
UPDATE event_categories SET minutes_audience = 'present'
WHERE slug = 'exec_board_meeting';

-- ── 3. The publishing deadline ───────────────────────────────────────────────
-- Days after a meeting ends that the note-taker has to publish. 0 = no
-- deadline. The app reads the same stored value (`minutesPublishDays`).

CREATE OR REPLACE FUNCTION minutes_publish_days(p_group_id uuid)
RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce((
    SELECT CASE
      WHEN jsonb_typeof(v) = 'number' AND v::text ~ '^[0-9]{1,2}$' AND v::text::int <= 30
        THEN v::text::int
    END
    FROM (SELECT g.settings -> 'general' -> 'minutes_publish_days' AS v
          FROM groups g WHERE g.id = p_group_id) s
  ), 3);
$$;

REVOKE ALL ON FUNCTION minutes_publish_days(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION minutes_publish_days(uuid) TO authenticated, service_role;
