-- ============================================================================
-- REFERENCE ONLY — generated snapshot of the public schema (supabase db dump).
-- This file is NOT a migration and is never applied. Regenerate after schema
-- changes per docs/DEV.md; if it disagrees with lib/supabase/types.ts,
-- types.ts wins.
-- Last regenerated: 2026-12-20 (through 20261220000004)
-- ============================================================================



SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;


CREATE SCHEMA IF NOT EXISTS "public";


ALTER SCHEMA "public" OWNER TO "pg_database_owner";


COMMENT ON SCHEMA "public" IS 'standard public schema';



CREATE OR REPLACE FUNCTION "public"."apply_lottery_pick"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_person uuid;
  v_term uuid;
  v_starts date;
  v_next uuid;
BEGIN
  SELECT e.person_id, l.term_id INTO v_person, v_term
  FROM housing_lottery_entrants e
  JOIN housing_lotteries l ON l.id = e.lottery_id
  WHERE e.id = NEW.entrant_id;

  UPDATE housing_lottery_entrants SET status = 'picked' WHERE id = NEW.entrant_id;

  SELECT starts_on INTO v_starts FROM terms WHERE id = v_term;

  INSERT INTO room_assignments (room_id, member_id, term_id, starts_on)
  VALUES (NEW.room_id, v_person, v_term, COALESCE(v_starts, CURRENT_DATE))
  ON CONFLICT DO NOTHING;

  -- Open the next entrant's turn if it has not started yet
  v_next := current_lottery_turn(NEW.lottery_id);
  IF v_next IS NOT NULL THEN
    UPDATE housing_lottery_entrants
    SET turn_started_at = now()
    WHERE id = v_next AND turn_started_at IS NULL;
  END IF;

  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."apply_lottery_pick"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."can_admin_view_person"("p_person_id" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT EXISTS (
    SELECT 1 FROM group_memberships gm
    WHERE gm.person_id = p_person_id
      AND gm.ended_at IS NULL
      AND gm.group_id IN (SELECT get_my_admin_group_ids())
  )
$$;


ALTER FUNCTION "public"."can_admin_view_person"("p_person_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."can_read_comments"("p_resource_type" "text", "p_resource_id" "uuid") RETURNS boolean
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  CASE p_resource_type
    WHEN 'document' THEN
      RETURN EXISTS (
        SELECT 1 FROM documents d
        WHERE d.id = p_resource_id
          AND d.group_id IN (SELECT get_my_group_ids())
      );
    WHEN 'poll' THEN
      RETURN EXISTS (
        SELECT 1 FROM polls p
        WHERE p.id = p_resource_id
          AND p.group_id IN (SELECT get_my_group_ids())
      );
    WHEN 'requirement' THEN
      RETURN EXISTS (
        SELECT 1 FROM requirements r
        WHERE r.id = p_resource_id
          AND r.group_id IN (SELECT get_my_group_ids())
      );
    WHEN 'budget' THEN
      RETURN EXISTS (
        SELECT 1 FROM budgets b
        WHERE b.id = p_resource_id
          AND (b.group_id IN (SELECT get_my_group_ids())
               OR b.approver_group_id IN (SELECT get_my_group_ids()))
      );
    WHEN 'issue' THEN
      -- Reporting group and escalated-to group may discuss
      RETURN EXISTS (
        SELECT 1 FROM issues i
        WHERE i.id = p_resource_id
          AND (i.group_id IN (SELECT get_my_group_ids())
               OR i.escalated_to_group_id IN (SELECT get_my_group_ids()))
      );
    ELSE
      RETURN false;
  END CASE;
END;
$$;


ALTER FUNCTION "public"."can_read_comments"("p_resource_type" "text", "p_resource_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."can_write_comments"("p_resource_type" "text", "p_resource_id" "uuid") RETURNS boolean
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  -- Same as read gate for our model: group members can comment
  RETURN can_read_comments(p_resource_type, p_resource_id);
END;
$$;


ALTER FUNCTION "public"."can_write_comments"("p_resource_type" "text", "p_resource_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."current_lottery_turn"("p_lottery_id" "uuid") RETURNS "uuid"
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_window int;
  v_status text;
  v_clock  timestamptz;
  v_start  timestamptz;
  r        record;
BEGIN
  SELECT pick_window_hours, status INTO v_window, v_status
  FROM housing_lotteries WHERE id = p_lottery_id;

  IF v_status IS DISTINCT FROM 'active' THEN
    RETURN NULL;
  END IF;

  FOR r IN
    SELECT e.id, e.turn_started_at
    FROM housing_lottery_entrants e
    WHERE e.lottery_id = p_lottery_id
      AND e.status = 'eligible'
      AND e.draft_order IS NOT NULL
    ORDER BY e.draft_order
  LOOP
    v_start := COALESCE(r.turn_started_at, v_clock);
    IF v_window IS NULL
       OR v_start IS NULL
       OR v_start + make_interval(hours => v_window) > now() THEN
      RETURN r.id;
    END IF;
    -- Window came and went with no pick: implicit start of the next turn
    v_clock := v_start + make_interval(hours => v_window);
  END LOOP;

  RETURN NULL;
END;
$$;


ALTER FUNCTION "public"."current_lottery_turn"("p_lottery_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."enforce_budget_transition"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
    AS $$
DECLARE
  is_owning_treasurer   boolean;
  is_approver_treasurer boolean;
BEGIN
  -- Service role / server-side jobs: the app-level gate is the boundary
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.group_id <> OLD.group_id THEN
    RAISE EXCEPTION 'A budget cannot move to another group';
  END IF;

  IF NEW.status = OLD.status THEN
    IF OLD.status IN ('ratified', 'archived') THEN
      RAISE EXCEPTION 'This budget is finalized and read-only';
    END IF;
    -- Title/term and the approval routing are load-bearing for who may
    -- approve — frozen once the budget leaves drafting
    IF OLD.status <> 'drafting' AND (
      NEW.title <> OLD.title
      OR NEW.term_id <> OLD.term_id
      OR NEW.approval_mode <> OLD.approval_mode
      OR NEW.approver_group_id IS DISTINCT FROM OLD.approver_group_id
      OR NEW.approver_position_id IS DISTINCT FROM OLD.approver_position_id
    ) THEN
      RAISE EXCEPTION 'Title, term and approver settings are locked after drafting';
    END IF;
    RETURN NEW;
  END IF;

  is_owning_treasurer :=
    OLD.group_id IN (SELECT get_my_module_admin_group_ids('treasurer'));
  is_approver_treasurer :=
    COALESCE(OLD.approver_group_id, OLD.group_id)
      IN (SELECT get_my_module_admin_group_ids('treasurer'));

  IF OLD.status = 'drafting' AND NEW.status = 'in_review' THEN
    IF NOT is_owning_treasurer THEN
      RAISE EXCEPTION 'Only the owning group''s treasurer can compile a budget';
    END IF;
  ELSIF OLD.status = 'in_review' AND NEW.status = 'drafting' THEN
    IF NOT (is_owning_treasurer OR is_approver_treasurer) THEN
      RAISE EXCEPTION 'Only a treasurer can return a budget to drafting';
    END IF;
  ELSIF OLD.status = 'in_review' AND NEW.status = 'approved' THEN
    IF OLD.approval_mode = 'vote' THEN
      RAISE EXCEPTION 'A vote-mode budget is ratified by its poll, not approved';
    END IF;
    IF NOT is_approver_treasurer THEN
      RAISE EXCEPTION 'Only the approving group''s treasurer can approve this budget';
    END IF;
  ELSIF OLD.status = 'approved' AND NEW.status = 'ratified' THEN
    -- Poll-driven modes ratify exclusively through the poll-close path
    -- (service role, after the supermajority result is verified)
    IF OLD.approval_mode <> 'approver' THEN
      RAISE EXCEPTION 'This budget is ratified by its ratification vote';
    END IF;
    IF NOT is_approver_treasurer THEN
      RAISE EXCEPTION 'Only the approving group''s treasurer can ratify this budget';
    END IF;
  ELSIF NEW.status = 'archived' THEN
    IF NOT is_owning_treasurer THEN
      RAISE EXCEPTION 'Only the owning group''s treasurer can archive a budget';
    END IF;
  ELSE
    RAISE EXCEPTION 'Invalid budget status change (% → %)', OLD.status, NEW.status;
  END IF;

  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."enforce_budget_transition"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."enforce_comment_author_on_content_update"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  IF (
    OLD.body IS NOT DISTINCT FROM NEW.body
    AND OLD.anchor_text IS NOT DISTINCT FROM NEW.anchor_text
    AND OLD.anchor_context_before IS NOT DISTINCT FROM NEW.anchor_context_before
    AND OLD.anchor_context_after IS NOT DISTINCT FROM NEW.anchor_context_after
    AND OLD.anchor_metadata IS NOT DISTINCT FROM NEW.anchor_metadata
  ) THEN
    RETURN NEW;
  END IF;

  IF OLD.created_by != (SELECT get_my_person_id()) THEN
    RAISE EXCEPTION 'Only the comment author can modify content fields'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."enforce_comment_author_on_content_update"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."enforce_issue_integrity"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_org         uuid;
  v_is_reporting_manager boolean;
BEGIN
  -- Facility/room must belong to the issue's own organization
  IF NEW.facility_id IS NOT NULL THEN
    SELECT g.organization_id INTO v_org FROM groups g WHERE g.id = NEW.group_id;
    IF NOT EXISTS (
      SELECT 1 FROM facilities f
      WHERE f.id = NEW.facility_id AND f.organization_id = v_org
    ) THEN
      RAISE EXCEPTION 'That facility does not belong to this organization';
    END IF;
  END IF;
  IF NEW.room_id IS NOT NULL THEN
    IF NEW.facility_id IS NULL OR NOT EXISTS (
      SELECT 1 FROM rooms r
      WHERE r.id = NEW.room_id AND r.facility_id = NEW.facility_id
    ) THEN
      RAISE EXCEPTION 'That room does not belong to the selected facility';
    END IF;
  END IF;

  -- Assignee must belong to the reporting or escalated group
  IF NEW.assigned_to IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM group_memberships gm
    WHERE gm.person_id = NEW.assigned_to
      AND gm.ended_at IS NULL
      AND gm.group_id IN (NEW.group_id, NEW.escalated_to_group_id)
  ) THEN
    RAISE EXCEPTION 'The assignee must be a member of the reporting or escalated group';
  END IF;

  -- Resolution discipline
  IF NEW.status IN ('resolved', 'wont_fix') THEN
    IF btrim(coalesce(NEW.resolution_note, '')) = '' THEN
      RAISE EXCEPTION 'A resolution note is required to resolve or close an issue';
    END IF;
    IF NEW.resolved_at IS NULL THEN
      NEW.resolved_at := now();
    END IF;
  ELSE
    NEW.resolved_at := NULL;
  END IF;

  IF TG_OP = 'INSERT' THEN
    -- Issues are born un-escalated and un-resolved
    IF NEW.escalated_to_group_id IS NOT NULL
       OR NEW.escalated_at IS NOT NULL
       OR NEW.escalated_by IS NOT NULL THEN
      RAISE EXCEPTION 'A new issue cannot start escalated';
    END IF;
    RETURN NEW;
  END IF;

  -- UPDATE from here on. Service role / server jobs pass (app gate applies).
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.group_id <> OLD.group_id THEN
    RAISE EXCEPTION 'An issue cannot move to another group';
  END IF;
  IF NEW.reported_by <> OLD.reported_by THEN
    RAISE EXCEPTION 'The reporter cannot be changed';
  END IF;

  IF NEW.escalated_to_group_id IS DISTINCT FROM OLD.escalated_to_group_id THEN
    -- Only the REPORTING group's managers route the issue outward, and only
    -- along the active 'oversees' relationship edge (or back to null)
    v_is_reporting_manager :=
      OLD.group_id IN (SELECT get_my_admin_group_ids())
      OR OLD.group_id IN (SELECT get_my_module_admin_group_ids('house_manager'));
    IF NOT v_is_reporting_manager THEN
      RAISE EXCEPTION 'Only the reporting group''s managers can change escalation';
    END IF;
    IF NEW.escalated_to_group_id IS NOT NULL AND NOT EXISTS (
      SELECT 1
      FROM group_relationships gr
      JOIN org_relationship_types rt ON rt.id = gr.relationship_type_id
      WHERE gr.child_group_id = OLD.group_id
        AND gr.parent_group_id = NEW.escalated_to_group_id
        AND gr.status = 'active'
        AND rt.slug = 'oversees'
    ) THEN
      RAISE EXCEPTION 'Issues can only be escalated to the group that oversees this one';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."enforce_issue_integrity"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."enforce_lottery_binding"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_facility_org uuid;
  v_group_org    uuid;
BEGIN
  SELECT organization_id INTO v_facility_org FROM facilities WHERE id = NEW.facility_id;
  SELECT organization_id INTO v_group_org FROM groups WHERE id = NEW.group_id;
  IF v_facility_org IS DISTINCT FROM v_group_org THEN
    RAISE EXCEPTION 'The lottery''s facility must belong to the group''s own organization';
  END IF;
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."enforce_lottery_binding"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."enforce_lottery_entrant_lifecycle"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_lstatus  text;
  v_group_id uuid;
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT status, group_id INTO v_lstatus, v_group_id
    FROM housing_lotteries WHERE id = NEW.lottery_id;
    IF v_lstatus NOT IN ('draft', 'published') THEN
      RAISE EXCEPTION 'Entrants are frozen once the lottery is active';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM group_memberships gm
      WHERE gm.group_id = v_group_id
        AND gm.person_id = NEW.person_id
        AND gm.ended_at IS NULL
    ) THEN
      RAISE EXCEPTION 'Entrants must be active members of the lottery''s group';
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'DELETE' THEN
    SELECT status INTO v_lstatus FROM housing_lotteries WHERE id = OLD.lottery_id;
    IF v_lstatus NOT IN ('draft', 'published') THEN
      RAISE EXCEPTION 'Entrants are frozen once the lottery is active';
    END IF;
    RETURN OLD;
  END IF;

  -- UPDATE
  SELECT status INTO v_lstatus FROM housing_lotteries WHERE id = OLD.lottery_id;
  IF v_lstatus IN ('draft', 'published') THEN
    RETURN NEW;
  END IF;
  IF v_lstatus = 'active' THEN
    -- Live draft: only status flips (skip/pick/withdraw) and turn timers may
    -- change — the frozen order and standings may not
    IF NEW.lottery_id <> OLD.lottery_id
       OR NEW.person_id <> OLD.person_id
       OR NEW.draft_order IS DISTINCT FROM OLD.draft_order
       OR NEW.points_snapshot IS DISTINCT FROM OLD.points_snapshot
       OR NEW.points_breakdown IS DISTINCT FROM OLD.points_breakdown THEN
      RAISE EXCEPTION 'Draft order and standings are frozen during an active draft';
    END IF;
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'This lottery is % — entrants can no longer change', v_lstatus;
END;
$$;


ALTER FUNCTION "public"."enforce_lottery_entrant_lifecycle"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."enforce_lottery_pick"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_facility      uuid;
  v_term          uuid;
  v_room_facility uuid;
  v_capacity      int;
  v_taken         int;
BEGIN
  -- One pick at a time per lottery: serializes the capacity check and the
  -- pick_number assignment (no more MAX+1 races surfacing as raw unique
  -- violations)
  PERFORM pg_advisory_xact_lock(hashtextextended('housing_lottery:' || NEW.lottery_id::text, 0));

  SELECT l.facility_id, l.term_id INTO v_facility, v_term
  FROM housing_lotteries l WHERE l.id = NEW.lottery_id;

  -- Lock the room row so concurrent writers on the same room serialize even
  -- across lotteries
  SELECT r.facility_id, COALESCE(r.ideal_capacity, r.capacity)
    INTO v_room_facility, v_capacity
  FROM rooms r WHERE r.id = NEW.room_id
  FOR UPDATE;

  IF v_room_facility IS NULL OR v_room_facility IS DISTINCT FROM v_facility THEN
    RAISE EXCEPTION 'That room is not part of this lottery''s facility'
      USING ERRCODE = 'check_violation';
  END IF;

  IF v_capacity IS NOT NULL THEN
    -- Count the canonical roster, not just this lottery's picks: direct
    -- assignments and every other producer of room_assignments reduce
    -- capacity too (each prior pick wrote its own assignment row)
    SELECT count(*) INTO v_taken
    FROM room_assignments a
    WHERE a.room_id = NEW.room_id
      AND a.term_id = v_term
      AND (a.ends_on IS NULL OR a.ends_on >= CURRENT_DATE);

    IF v_taken >= v_capacity THEN
      RAISE EXCEPTION 'Room is full (capacity %)', v_capacity
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  NEW.pick_number := (
    SELECT COALESCE(max(pick_number), 0) + 1
    FROM housing_lottery_picks
    WHERE lottery_id = NEW.lottery_id
  );

  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."enforce_lottery_pick"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."enforce_package_lifecycle"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_doc_group uuid;
BEGIN
  IF TG_OP = 'INSERT' THEN
    -- The package must live in its document's own group (a manager of group
    -- B must not attach a package to group A's document)
    SELECT group_id INTO v_doc_group FROM documents WHERE id = NEW.document_id;
    IF v_doc_group IS DISTINCT FROM NEW.group_id THEN
      RAISE EXCEPTION 'A signing package must belong to its document''s group';
    END IF;
    -- Auto-version so cancel-and-reissue works instead of hitting the
    -- UNIQUE (document_id, version) constraint
    NEW.version := COALESCE(
      (SELECT max(version) + 1 FROM document_packages WHERE document_id = NEW.document_id),
      1
    );
    RETURN NEW;
  END IF;

  -- UPDATE. Service role / server jobs pass (app gate applies).
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.document_id IS DISTINCT FROM OLD.document_id
     OR NEW.group_id IS DISTINCT FROM OLD.group_id
     OR NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.version IS DISTINCT FROM OLD.version THEN
    RAISE EXCEPTION 'Package identity columns are immutable';
  END IF;

  IF NEW.signing_status = OLD.signing_status THEN
    RETURN NEW;
  END IF;

  -- One-way status machine; the four end states are terminal — a canceled or
  -- completed package is reissued as a new version, never reopened
  IF OLD.signing_status = 'draft'
     AND NEW.signing_status IN ('sealed', 'pending_signatures', 'canceled') THEN
    NULL;
  ELSIF OLD.signing_status = 'sealed'
     AND NEW.signing_status IN ('pending_signatures', 'canceled') THEN
    NULL;
  ELSIF OLD.signing_status = 'pending_signatures'
     AND NEW.signing_status IN ('fully_signed', 'declined', 'expired', 'canceled') THEN
    NULL;
  ELSE
    RAISE EXCEPTION 'Invalid signing status change (% → %)',
      OLD.signing_status, NEW.signing_status;
  END IF;

  IF NEW.signing_status = 'fully_signed' THEN
    IF EXISTS (
      SELECT 1 FROM document_signatures
      WHERE package_id = NEW.id AND status <> 'signed'
    ) THEN
      RAISE EXCEPTION 'A package is fully signed only when every signature row is signed';
    END IF;
    IF NEW.completed_at IS NULL THEN
      NEW.completed_at := now();
    END IF;
  END IF;

  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."enforce_package_lifecycle"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."enforce_reimbursement_transition"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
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


ALTER FUNCTION "public"."enforce_reimbursement_transition"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."enforce_signature_lifecycle"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_pkg_status text;
  v_pkg_group  uuid;
  v_pkg_order  text;
  v_is_self    boolean;
  v_is_manager boolean;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW; -- service role: app gate is the boundary
  END IF;

  IF NEW.package_id IS DISTINCT FROM OLD.package_id
     OR NEW.signer_person_id IS DISTINCT FROM OLD.signer_person_id
     OR NEW.sign_order IS DISTINCT FROM OLD.sign_order
     OR NEW.signer_role IS DISTINCT FROM OLD.signer_role THEN
    RAISE EXCEPTION 'Signature identity columns are immutable';
  END IF;

  -- Terminal rows are frozen entirely — no status flip can reopen them to
  -- rewrite the audit columns
  IF OLD.status IN ('signed', 'declined', 'revoked', 'expired') THEN
    RAISE EXCEPTION 'A % signature row is immutable', OLD.status;
  END IF;

  SELECT dp.signing_status, dp.group_id, dp.signing_order
    INTO v_pkg_status, v_pkg_group, v_pkg_order
  FROM document_packages dp WHERE dp.id = OLD.package_id;

  v_is_self    := OLD.signer_person_id = (SELECT get_my_person_id());
  v_is_manager := v_pkg_group IN (SELECT get_my_module_admin_group_ids('house_manager'));

  -- The request-time hash is written by the sealing manager, only before the
  -- package opens for signing; after that it is the tamper baseline
  IF NEW.document_hash_at_request IS DISTINCT FROM OLD.document_hash_at_request THEN
    IF NOT (v_is_manager AND v_pkg_status IN ('draft', 'sealed')) THEN
      RAISE EXCEPTION 'The request-time document hash is frozen once signing opens';
    END IF;
  END IF;

  IF NEW.status = OLD.status THEN
    -- Non-transition edits must not touch audit columns
    IF NEW.document_hash_at_signing IS DISTINCT FROM OLD.document_hash_at_signing
       OR NEW.ip_address IS DISTINCT FROM OLD.ip_address
       OR NEW.user_agent IS DISTINCT FROM OLD.user_agent
       OR NEW.signed_at IS DISTINCT FROM OLD.signed_at
       OR NEW.consent_text IS DISTINCT FROM OLD.consent_text THEN
      RAISE EXCEPTION 'Audit columns only change as part of the signing transition';
    END IF;
    RETURN NEW;
  END IF;

  -- Status transitions
  IF OLD.status = 'requested' AND NEW.status = 'viewed' THEN
    IF NOT v_is_self THEN
      RAISE EXCEPTION 'Only the signer can mark their signature viewed';
    END IF;
    IF NEW.viewed_at IS NULL THEN
      NEW.viewed_at := now();
    END IF;
    RETURN NEW;
  END IF;

  IF OLD.status IN ('requested', 'viewed') AND NEW.status = 'signed' THEN
    -- ONLY the signer — a manager must never be able to sign someone
    -- else's row
    IF NOT v_is_self THEN
      RAISE EXCEPTION 'Only the signer themselves can sign';
    END IF;
    IF v_pkg_status <> 'pending_signatures' THEN
      RAISE EXCEPTION 'This package is not open for signing';
    END IF;
    IF OLD.document_hash_at_request IS NULL THEN
      RAISE EXCEPTION 'This package was never sealed — nothing to sign against';
    END IF;
    IF NEW.document_hash_at_signing IS NULL
       OR NEW.document_hash_at_signing <> OLD.document_hash_at_request THEN
      RAISE EXCEPTION 'Document hash mismatch — the document changed after it was sealed';
    END IF;
    IF NEW.consent_text IS DISTINCT FROM OLD.consent_text THEN
      RAISE EXCEPTION 'The consent statement of record cannot be replaced at signing';
    END IF;
    IF v_pkg_order = 'sequential' AND EXISTS (
      SELECT 1 FROM document_signatures
      WHERE package_id = OLD.package_id
        AND sign_order < OLD.sign_order
        AND status IN ('requested', 'viewed')
    ) THEN
      RAISE EXCEPTION 'It is not your turn to sign yet';
    END IF;
    NEW.signed_at := now(); -- the DB, not the client, timestamps the signature
    RETURN NEW;
  END IF;

  IF OLD.status IN ('requested', 'viewed') AND NEW.status = 'declined' THEN
    IF NOT v_is_self THEN
      RAISE EXCEPTION 'Only the signer can decline';
    END IF;
    RETURN NEW;
  END IF;

  IF OLD.status IN ('requested', 'viewed') AND NEW.status IN ('revoked', 'expired') THEN
    IF NOT v_is_manager THEN
      RAISE EXCEPTION 'Only a housing manager can revoke or expire a signature request';
    END IF;
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Invalid signature status change (% → %)', OLD.status, NEW.status;
END;
$$;


ALTER FUNCTION "public"."enforce_signature_lifecycle"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."enforce_vote_person_id"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
begin
  if exists (
    select 1 from votes where poll_id = NEW.poll_id and person_id = NEW.person_id
  ) then
    raise exception 'Person has already voted in this poll';
  end if;

  -- enforce poll is open
  if not exists (
    select 1 from polls
    where id = NEW.poll_id and lifecycle = 'published' and status = 'open'
  ) then
    raise exception 'Poll is not open for voting';
  end if;

  return NEW;
end;
$$;


ALTER FUNCTION "public"."enforce_vote_person_id"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."generate_organization_code"("p_org_id" "uuid", "p_org_name" "text", "p_parent_organization_id" "uuid", "p_university_id" "uuid") RETURNS "text"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $_$
DECLARE
  v_parent text;
  v_school text;
  v_first text;
  v_second text;
  v_base text;
  v_code text;
  v_n int := 1;
BEGIN
  SELECT name INTO v_parent FROM parent_organizations WHERE id = p_parent_organization_id;
  SELECT abbreviation INTO v_school FROM universities WHERE id = p_university_id;

  -- Everyday national name: drop legal endings ("Fraternity, Inc." etc.),
  -- mirroring nationalShortName() in lib/utils/group-names.ts
  IF v_parent IS NOT NULL THEN
    v_parent := regexp_replace(v_parent, ',?\s+(inc|incorporated|llc|ltd|corp|corporation|co)\.?$', '', 'i');
    v_parent := regexp_replace(v_parent, ',?\s+international$', '', 'i');
    v_parent := regexp_replace(v_parent, ',?\s+(national|international)?\s*(fraternity|sorority|society)$', '', 'i');
  END IF;

  v_first := name_initials(v_parent);
  v_second := lower(regexp_replace(coalesce(v_school, ''), '[^A-Za-z0-9]', '', 'g'));
  IF v_second = '' THEN
    v_second := name_initials(p_org_name);
  END IF;

  v_base := CASE
    WHEN v_first <> '' AND v_second <> '' THEN v_first || '-' || v_second
    WHEN v_second <> '' THEN v_second
    WHEN v_first <> '' THEN v_first
    ELSE 'org'
  END;
  v_base := left(v_base, 24);

  v_code := v_base;
  -- Taken, too short, or the name of a real top-level page: add a number
  WHILE length(v_code) < 2
     OR v_code IN ('home', 'login', 'claim', 'invite', 'api', 'national',
                   'platform-admin', 'reset-password', 'update-password')
     OR EXISTS (SELECT 1 FROM organizations WHERE code = v_code AND id IS DISTINCT FROM p_org_id)
  LOOP
    v_n := v_n + 1;
    v_code := v_base || '-' || v_n;
  END LOOP;

  RETURN v_code;
END;
$_$;


ALTER FUNCTION "public"."generate_organization_code"("p_org_id" "uuid", "p_org_name" "text", "p_parent_organization_id" "uuid", "p_university_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_my_admin_group_ids"() RETURNS SETOF "uuid"
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT gm.group_id
  FROM group_memberships gm
  JOIN status_definitions sd ON sd.id = gm.status_id
  JOIN role_types rt ON rt.id = gm.role_type_id
  WHERE gm.person_id = (SELECT get_my_person_id())
    AND sd.slug != 'expelled'
    AND gm.ended_at IS NULL
    AND rt.access_level = 'full'
$$;


ALTER FUNCTION "public"."get_my_admin_group_ids"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_my_group_ids"() RETURNS SETOF "uuid"
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT gm.group_id FROM group_memberships gm
  JOIN status_definitions sd ON sd.id = gm.status_id
  WHERE gm.person_id = (SELECT get_my_person_id())
    AND sd.slug != 'expelled'
    AND gm.ended_at IS NULL
$$;


ALTER FUNCTION "public"."get_my_group_ids"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_my_module_admin_group_ids"("p_module" "text") RETURNS SETOF "uuid"
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT group_id FROM get_my_admin_group_ids() AS group_id
  UNION
  SELECT pa.group_id
  FROM position_assignments pa
  JOIN positions p ON p.id = pa.position_id
  JOIN system_position_roles spr ON spr.id = p.system_role_id
  WHERE pa.person_id = (SELECT get_my_person_id())
    AND (pa.term_end IS NULL OR pa.term_end > group_today(pa.group_id))
    AND pa.group_id IN (SELECT get_my_office_eligible_group_ids())
    AND (
      (p_module = 'rush' AND spr.is_rush_chair IS TRUE)
      OR (p_module = 'treasurer' AND spr.is_treasurer IS TRUE)
      OR (p_module = 'house_manager' AND spr.is_house_manager IS TRUE)
    )
$$;


ALTER FUNCTION "public"."get_my_module_admin_group_ids"("p_module" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_my_office_eligible_group_ids"() RETURNS SETOF "uuid"
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT gm.group_id
  FROM group_memberships gm
  JOIN status_definitions sd ON sd.id = gm.status_id
  WHERE gm.person_id = (SELECT get_my_person_id())
    AND sd.slug != 'expelled'
    AND gm.ended_at IS NULL
    AND sd.override_can_hold_office IS NOT FALSE
$$;


ALTER FUNCTION "public"."get_my_office_eligible_group_ids"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_my_officer_group_ids"() RETURNS SETOF "uuid"
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT DISTINCT pa.group_id
  FROM position_assignments pa
  WHERE pa.person_id = (SELECT get_my_person_id())
    AND (pa.term_end IS NULL OR pa.term_end > group_today(pa.group_id))
    AND pa.group_id IN (SELECT get_my_office_eligible_group_ids())
$$;


ALTER FUNCTION "public"."get_my_officer_group_ids"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_my_org_ids"() RETURNS SETOF "uuid"
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select get_my_group_ids()
$$;


ALTER FUNCTION "public"."get_my_org_ids"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_my_organization_ids"() RETURNS SETOF "uuid"
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT DISTINCT g.organization_id
  FROM group_memberships gm
  JOIN groups g ON g.id = gm.group_id
  JOIN status_definitions sd ON sd.id = gm.status_id
  WHERE gm.person_id = (SELECT get_my_person_id())
    AND sd.slug != 'expelled'
    AND gm.ended_at IS NULL
$$;


ALTER FUNCTION "public"."get_my_organization_ids"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_my_overseen_group_ids"("p_permission" "text" DEFAULT NULL::"text") RETURNS SETOF "uuid"
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT gr.child_group_id
  FROM group_relationships gr
  JOIN org_relationship_types rt ON rt.id = gr.relationship_type_id
  WHERE gr.status = 'active'
    AND (
      gr.parent_group_id IN (SELECT get_my_admin_group_ids())
      OR (
        gr.settings ->> 'audience' IS DISTINCT FROM 'admins'
        AND gr.parent_group_id IN (SELECT get_my_officer_group_ids())
      )
    )
    AND (
      p_permission IS NULL
      OR (
        rt.default_permissions ->> p_permission = 'true'
        AND CASE
          WHEN p_permission IN ('can_view_requirements')
            THEN gr.settings -> 'permissions' ->> p_permission = 'true'
          ELSE gr.settings -> 'permissions' ->> p_permission IS DISTINCT FROM 'false'
        END
      )
    )
$$;


ALTER FUNCTION "public"."get_my_overseen_group_ids"("p_permission" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_my_overseen_person_ids"() RETURNS SETOF "uuid"
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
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
  WHERE (pa.term_end IS NULL OR pa.term_end > group_today(pa.group_id))
    AND pa.group_id IN (SELECT get_my_overseen_group_ids('can_view_leadership'))
$$;


ALTER FUNCTION "public"."get_my_overseen_person_ids"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_my_person_id"() RETURNS "uuid"
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT id FROM persons WHERE auth_user_id = auth.uid()
$$;


ALTER FUNCTION "public"."get_my_person_id"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_my_position_ids"() RETURNS SETOF "uuid"
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT pa.position_id
  FROM position_assignments pa
  WHERE pa.person_id = (SELECT get_my_person_id())
    AND (pa.term_end IS NULL OR pa.term_end > group_today(pa.group_id))
    AND pa.group_id IN (SELECT get_my_office_eligible_group_ids())
$$;


ALTER FUNCTION "public"."get_my_position_ids"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."group_today"("p_group_id" "uuid") RETURNS "date"
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_zone text;
BEGIN
  SELECT settings -> 'general' ->> 'time_zone' INTO v_zone FROM groups WHERE id = p_group_id;
  IF v_zone IS NULL OR v_zone = '' THEN
    RETURN (now() AT TIME ZONE 'America/New_York')::date;
  END IF;
  BEGIN
    RETURN (now() AT TIME ZONE v_zone)::date;
  EXCEPTION WHEN OTHERS THEN
    RETURN (now() AT TIME ZONE 'America/New_York')::date;
  END;
END $$;


ALTER FUNCTION "public"."group_today"("p_group_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."guard_group_membership_write"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND (
    NEW.group_id IS DISTINCT FROM OLD.group_id OR NEW.person_id IS DISTINCT FROM OLD.person_id
  ) THEN
    RAISE EXCEPTION 'A membership cannot be moved to another group or person'
      USING ERRCODE = '42501';
  END IF;
  IF NEW.role_type_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM role_types WHERE id = NEW.role_type_id AND group_id = NEW.group_id
  ) THEN
    RAISE EXCEPTION 'That role does not belong to this group' USING ERRCODE = '42501';
  END IF;
  IF NEW.status_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM status_definitions
    WHERE id = NEW.status_id AND (group_id IS NULL OR group_id = NEW.group_id)
  ) THEN
    RAISE EXCEPTION 'That status does not belong to this group' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;


ALTER FUNCTION "public"."guard_group_membership_write"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."guard_group_relationship_write"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  IF is_relationship_superuser(NEW.child_group_id) THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    RAISE EXCEPTION 'Only platform admins can relate one group to another'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.parent_group_id IS DISTINCT FROM OLD.parent_group_id
     OR NEW.child_group_id IS DISTINCT FROM OLD.child_group_id
     OR NEW.relationship_type_id IS DISTINCT FROM OLD.relationship_type_id
     OR NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.settings ->> 'proposed_by' IS DISTINCT FROM OLD.settings ->> 'proposed_by' THEN
    RAISE EXCEPTION 'A relationship''s groups and type cannot be changed'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'Only platform admins can start or end a relationship between groups'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.settings IS DISTINCT FROM OLD.settings
     AND NEW.parent_group_id NOT IN (SELECT get_my_admin_group_ids()) THEN
    RAISE EXCEPTION 'Only the overseeing group''s admins can change relationship settings'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END $$;


ALTER FUNCTION "public"."guard_group_relationship_write"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."guard_group_write"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT is_platform_admin() AND (
    NEW.id IS DISTINCT FROM OLD.id
    OR NEW.organization_id IS DISTINCT FROM OLD.organization_id
    OR NEW.group_type IS DISTINCT FROM OLD.group_type
    OR NEW.is_primary IS DISTINCT FROM OLD.is_primary
    OR NEW.slug IS DISTINCT FROM OLD.slug
  ) THEN
    RAISE EXCEPTION 'A group''s identity cannot be changed' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;


ALTER FUNCTION "public"."guard_group_write"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."guard_person_address_write"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND (
    NEW.person_id IS DISTINCT FROM OLD.person_id OR NEW.kind IS DISTINCT FROM OLD.kind
  ) THEN
    RAISE EXCEPTION 'An address cannot be moved to another person or kind' USING ERRCODE = '42501';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;


ALTER FUNCTION "public"."guard_person_address_write"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."guard_person_write"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND (
    NEW.id IS DISTINCT FROM OLD.id OR NEW.auth_user_id IS DISTINCT FROM OLD.auth_user_id
  ) THEN
    RAISE EXCEPTION 'A person''s login link cannot be changed' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;


ALTER FUNCTION "public"."guard_person_write"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."guard_requirement_assignment_write"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_req requirements%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;  -- service role / cron / migrations
  END IF;

  IF NEW.requirement_id IS DISTINCT FROM OLD.requirement_id
     OR NEW.person_id IS DISTINCT FROM OLD.person_id THEN
    RAISE EXCEPTION 'An assignment cannot be moved to another requirement or person'
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_req FROM requirements WHERE id = OLD.requirement_id;
  IF v_req.group_id IN (SELECT get_my_admin_group_ids()) THEN
    RETURN NEW;
  END IF;

  -- From here on the caller is the assignee, not an officer.
  IF NEW.verified_by IS DISTINCT FROM OLD.verified_by
     OR NEW.note IS DISTINCT FROM OLD.note
     OR NEW.progress IS DISTINCT FROM OLD.progress THEN
    RAISE EXCEPTION 'Only an officer can verify, annotate or change progress'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status AND (
    (OLD.status = 'pending' AND NEW.status = 'submitted' AND v_req.requires_verification)
    OR (OLD.status = 'pending' AND NEW.status = 'complete'
        AND NOT v_req.requires_verification AND v_req.kind = 'task')
  ) IS NOT TRUE THEN
    RAISE EXCEPTION 'Only an officer can make this change to a requirement'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END $$;


ALTER FUNCTION "public"."guard_requirement_assignment_write"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."guard_requirement_progress_entry_insert"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_group uuid;
  v_kind text;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT r.group_id, r.kind INTO v_group, v_kind
  FROM requirement_assignments ra
  JOIN requirements r ON r.id = ra.requirement_id
  WHERE ra.id = NEW.assignment_id;

  IF v_group IN (SELECT get_my_admin_group_ids()) THEN
    RETURN NEW;
  END IF;

  IF v_kind = 'payment' THEN
    RAISE EXCEPTION 'Only an officer can record a payment' USING ERRCODE = '42501';
  END IF;
  IF NEW.approved_by IS NOT NULL
     OR NEW.logged_by IS DISTINCT FROM (SELECT get_my_person_id()) THEN
    RAISE EXCEPTION 'Progress you log needs an officer''s approval' USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END $$;


ALTER FUNCTION "public"."guard_requirement_progress_entry_insert"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_document_signing_party"("p_document_id" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT EXISTS (
    SELECT 1
    FROM document_packages dp
    JOIN document_signatures ds ON ds.package_id = dp.id
    WHERE dp.document_id = p_document_id
      AND ds.signer_person_id = (SELECT get_my_person_id())
  )
$$;


ALTER FUNCTION "public"."is_document_signing_party"("p_document_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_person_in_group"("p_person_id" "uuid", "p_group_id" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT EXISTS (
    SELECT 1 FROM group_memberships gm
    JOIN status_definitions sd ON sd.id = gm.status_id
    WHERE gm.person_id = p_person_id
      AND gm.group_id = p_group_id
      AND gm.ended_at IS NULL
      AND sd.slug != 'expelled'
  )
$$;


ALTER FUNCTION "public"."is_person_in_group"("p_person_id" "uuid", "p_group_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_platform_admin"() RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT EXISTS (SELECT 1 FROM platform_admins WHERE id = (SELECT auth.uid()))
$$;


ALTER FUNCTION "public"."is_platform_admin"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_relationship_superuser"("p_child_group_id" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT auth.uid() IS NULL            -- service role / migrations: no end user
      OR is_platform_admin()
$$;


ALTER FUNCTION "public"."is_relationship_superuser"("p_child_group_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."lock_signed_document"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  IF (OLD.body IS DISTINCT FROM NEW.body
      OR OLD.file_path IS DISTINCT FROM NEW.file_path
      OR OLD.file_name IS DISTINCT FROM NEW.file_name
      OR OLD.file_type IS DISTINCT FROM NEW.file_type
      OR OLD.title IS DISTINCT FROM NEW.title) THEN
    IF EXISTS (
      SELECT 1 FROM document_packages
      WHERE document_id = OLD.id
        AND signing_status IN ('sealed', 'pending_signatures', 'fully_signed')
    ) THEN
      RAISE EXCEPTION 'Cannot modify document content while a signing package is active';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."lock_signed_document"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."log_data_change"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_group_id uuid;
  v_jsonb_new jsonb;
  v_jsonb_old jsonb;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_jsonb_old := to_jsonb(old);
    v_group_id := (v_jsonb_old ->> 'group_id')::uuid;
    INSERT INTO data_change_log (table_name, record_id, group_id, action, old_data, changed_by)
    VALUES (TG_TABLE_NAME, old.id, v_group_id, 'DELETE', v_jsonb_old, (SELECT get_my_person_id()));
    RETURN old;
  ELSE
    v_jsonb_new := to_jsonb(new);
    v_jsonb_old := to_jsonb(old);
    v_group_id := (v_jsonb_new ->> 'group_id')::uuid;
    INSERT INTO data_change_log (table_name, record_id, group_id, action, old_data, new_data, changed_by)
    VALUES (TG_TABLE_NAME, new.id, v_group_id, 'UPDATE', v_jsonb_old, v_jsonb_new, (SELECT get_my_person_id()));
    RETURN new;
  END IF;
END;
$$;


ALTER FUNCTION "public"."log_data_change"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."log_platform_admin_grant"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  INSERT INTO data_change_log (table_name, record_id, group_id, action, new_data, changed_by)
  VALUES (TG_TABLE_NAME, new.id, NULL, 'INSERT', to_jsonb(new), (SELECT get_my_person_id()));
  RETURN new;
END;
$$;


ALTER FUNCTION "public"."log_platform_admin_grant"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."log_platform_settings_change"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  -- The PK is the boolean singleton guard, not a uuid; record_id gets a
  -- fixed sentinel so the shared log table needs no schema change.
  IF TG_OP = 'DELETE' THEN
    INSERT INTO data_change_log (table_name, record_id, group_id, action, old_data, changed_by)
    VALUES (TG_TABLE_NAME, '00000000-0000-0000-0000-000000000001'::uuid, NULL,
            'DELETE', to_jsonb(old), (SELECT get_my_person_id()));
    RETURN old;
  ELSE
    INSERT INTO data_change_log (table_name, record_id, group_id, action, old_data, new_data, changed_by)
    VALUES (TG_TABLE_NAME, '00000000-0000-0000-0000-000000000001'::uuid, NULL,
            'UPDATE', to_jsonb(old), to_jsonb(new), (SELECT get_my_person_id()));
    RETURN new;
  END IF;
END;
$$;


ALTER FUNCTION "public"."log_platform_settings_change"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."lottery_turn_open"("p_entrant_id" "uuid") RETURNS boolean
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_lottery uuid;
  v_estatus text;
  v_lstatus text;
  v_window  int;
  v_clock   timestamptz;
  v_start   timestamptz;
  v_expiry  timestamptz;
  r         record;
BEGIN
  SELECT e.lottery_id, e.status, l.status, l.pick_window_hours
    INTO v_lottery, v_estatus, v_lstatus, v_window
  FROM housing_lottery_entrants e
  JOIN housing_lotteries l ON l.id = e.lottery_id
  WHERE e.id = p_entrant_id;

  IF v_lstatus IS DISTINCT FROM 'active' THEN
    RETURN false;
  END IF;
  IF v_estatus = 'skipped' THEN
    RETURN true;
  END IF;
  IF v_estatus <> 'eligible' THEN
    RETURN false;
  END IF;
  IF current_lottery_turn(v_lottery) = p_entrant_id THEN
    RETURN true;
  END IF;
  IF v_window IS NULL THEN
    RETURN false; -- no timer: only the current turn may pick
  END IF;

  -- Passed-turn check: walk the chain up to this entrant
  FOR r IN
    SELECT e.id, e.turn_started_at
    FROM housing_lottery_entrants e
    WHERE e.lottery_id = v_lottery
      AND e.status = 'eligible'
      AND e.draft_order IS NOT NULL
    ORDER BY e.draft_order
  LOOP
    v_start := COALESCE(r.turn_started_at, v_clock);
    IF r.id = p_entrant_id THEN
      RETURN v_start IS NOT NULL
         AND v_start + make_interval(hours => v_window) < now();
    END IF;
    IF v_start IS NULL THEN
      RETURN false; -- the chain has not reached them yet
    END IF;
    v_expiry := v_start + make_interval(hours => v_window);
    IF v_expiry > now() THEN
      RETURN false; -- someone before them is still on the clock
    END IF;
    v_clock := v_expiry;
  END LOOP;

  RETURN false;
END;
$$;


ALTER FUNCTION "public"."lottery_turn_open"("p_entrant_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."name_initials"("p_name" "text") RETURNS "text"
    LANGUAGE "sql" IMMUTABLE
    SET "search_path" TO 'public'
    AS $$
  SELECT coalesce(string_agg(left(w, 1), '' ORDER BY ord), '')
  FROM regexp_split_to_table(
         lower(regexp_replace(coalesce(p_name, ''), '[^A-Za-z0-9 ]', ' ', 'g')), '\s+'
       ) WITH ORDINALITY AS t(w, ord)
  WHERE w <> '';
$$;


ALTER FUNCTION "public"."name_initials"("p_name" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."organizations_set_code"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  IF NEW.code IS NULL OR btrim(NEW.code) = '' THEN
    NEW.code := generate_organization_code(
      NEW.id, NEW.name, NEW.parent_organization_id, NEW.university_id
    );
  ELSE
    NEW.code := lower(btrim(NEW.code));
  END IF;
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."organizations_set_code"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."prevent_last_platform_admin"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  -- Without the lock, two concurrent single-row deletes at admin-count 2
  -- each see count=2 and together empty the table. The advisory xact lock
  -- makes the second delete wait for the first to commit, so it recounts
  -- and raises. Released automatically at transaction end.
  PERFORM pg_advisory_xact_lock(hashtext('platform_admins_last_guard'));
  IF (SELECT count(*) FROM platform_admins) <= 1 THEN
    RAISE EXCEPTION 'Cannot remove the last platform admin';
  END IF;
  RETURN OLD;
END;
$$;


ALTER FUNCTION "public"."prevent_last_platform_admin"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."provision_advisory_group"("p_organization_id" "uuid", "p_group_name" "text", "p_group_slug" "text", "p_group_type" "text", "p_relationship_slug" "text", "p_active" boolean, "p_admin_email" "text", "p_admin_name" "text") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $_$
DECLARE
  v_email text := lower(btrim(p_admin_email));
  v_parent_org uuid;
  v_chapter uuid;
  v_type uuid;
  v_group uuid;
  v_features jsonb;
  v_admin_role uuid;
  v_status uuid;
  v_definition uuid;
  v_src_term terms%ROWTYPE;
  v_src_def term_definitions%ROWTYPE;
  v_term uuid;
  v_matches int;
  v_person uuid;
  v_has_account boolean := false;
  v_caller_person uuid;
  v_token uuid;
  v_relationship uuid;
BEGIN
  IF NOT is_platform_admin() THEN
    RAISE EXCEPTION 'Only platform admins can provision groups';
  END IF;

  IF p_group_slug !~ '^[a-z0-9][a-z0-9-]{1,60}$' THEN
    RAISE EXCEPTION 'Slugs must be lowercase letters, digits and dashes';
  END IF;
  IF p_group_type !~ '^[a-z][a-z0-9_]{1,40}$' OR p_group_type = 'chapter' THEN
    RAISE EXCEPTION 'Invalid group type';
  END IF;
  IF btrim(p_group_name) = '' OR btrim(p_admin_name) = '' THEN
    RAISE EXCEPTION 'Names cannot be empty';
  END IF;
  IF v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RAISE EXCEPTION 'Invalid admin email';
  END IF;

  SELECT parent_organization_id INTO v_parent_org
    FROM organizations WHERE id = p_organization_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Organization not found';
  END IF;

  SELECT id INTO v_chapter FROM groups
   WHERE organization_id = p_organization_id AND is_primary
   LIMIT 1;
  IF v_chapter IS NULL THEN
    RAISE EXCEPTION 'This organization has no primary group to relate to';
  END IF;

  SELECT id INTO v_type FROM org_relationship_types WHERE slug = p_relationship_slug;
  IF v_type IS NULL THEN
    RAISE EXCEPTION 'Unknown relationship type';
  END IF;

  -- Same feature defaults a chapter gets: platform set, overlaid by national
  SELECT default_features INTO v_features FROM platform_settings;
  SELECT COALESCE(v_features, '{}'::jsonb) ||
         CASE WHEN jsonb_typeof(settings->'features_default') = 'object'
              THEN settings->'features_default'
              ELSE '{}'::jsonb END
    INTO v_features
    FROM parent_organizations WHERE id = v_parent_org;

  INSERT INTO groups (organization_id, name, slug, group_type, is_primary, features)
  VALUES (p_organization_id, btrim(p_group_name), p_group_slug, p_group_type, false,
          COALESCE(v_features, '{}'))
  RETURNING id INTO v_group;

  INSERT INTO role_types (group_id, name, slug, access_level, is_default,
                          can_vote, can_hold_office, can_view_roster, can_view_documents,
                          can_view_financials, can_view_minutes, can_attend_events,
                          can_speak_at_meetings, can_submit_expenses)
  VALUES (v_group, 'Admin', 'admin', 'full', false,
          true, true, true, true, true, true, true, true, true)
  RETURNING id INTO v_admin_role;

  INSERT INTO role_types (group_id, name, slug, access_level, is_default,
                          can_vote, can_hold_office, can_view_roster, can_view_documents,
                          can_view_financials, can_view_minutes, can_attend_events,
                          can_speak_at_meetings, can_submit_expenses)
  VALUES (v_group, 'Member', 'member', 'limited', true,
          true, true, true, true, false, true, true, true, false);

  SELECT id INTO v_status FROM status_definitions
  WHERE group_id IS NULL AND slug = 'active' AND COALESCE(is_base, false)
  LIMIT 1;
  IF v_status IS NULL THEN
    INSERT INTO status_definitions (group_id, name, slug, is_base)
    VALUES (v_group, 'Active', 'active', true)
    RETURNING id INTO v_status;
  END IF;

  -- First term: a copy of the chapter's active term, so officers can be
  -- entered straight away. The group's admins can change it in Settings.
  SELECT * INTO v_src_term FROM terms
   WHERE group_id = v_chapter AND status = 'active'
   ORDER BY starts_on DESC LIMIT 1;
  IF FOUND THEN
    SELECT * INTO v_src_def FROM term_definitions WHERE id = v_src_term.definition_id;
    INSERT INTO term_definitions (group_id, name, slug, ordinal,
                                  start_month, start_day, end_month, end_day)
    VALUES (v_group, v_src_def.name, v_src_def.slug, 1,
            v_src_def.start_month, v_src_def.start_day,
            v_src_def.end_month, v_src_def.end_day)
    RETURNING id INTO v_definition;

    INSERT INTO terms (group_id, definition_id, name, year, starts_on, ends_on, status,
                       has_budget, has_elections, has_rollover, has_rush, officer_selection)
    VALUES (v_group, v_definition, v_src_term.name, v_src_term.year,
            v_src_term.starts_on, v_src_term.ends_on, 'active',
            true, true, true, false, v_src_term.officer_selection)
    RETURNING id INTO v_term;
  END IF;

  -- First admin: reuse the one person with this email, else create one
  SELECT count(*) INTO v_matches FROM persons
   WHERE lower(personal_email) = v_email OR lower(school_email) = v_email;
  IF v_matches > 1 THEN
    RAISE EXCEPTION 'More than one person has that email — use an address only one person has';
  ELSIF v_matches = 1 THEN
    SELECT id, auth_user_id IS NOT NULL INTO v_person, v_has_account FROM persons
     WHERE lower(personal_email) = v_email OR lower(school_email) = v_email;
  ELSE
    v_person := gen_random_uuid();
    INSERT INTO persons (id, full_name, personal_email, school_email)
    VALUES (v_person, btrim(p_admin_name), v_email, v_email);
  END IF;

  INSERT INTO group_memberships (group_id, person_id, role_type_id, status_id, started_at)
  VALUES (v_group, v_person, v_admin_role, v_status, CURRENT_DATE);

  SELECT id INTO v_caller_person FROM persons WHERE auth_user_id = auth.uid() LIMIT 1;

  IF NOT v_has_account THEN
    v_token := gen_random_uuid();
    INSERT INTO claim_tokens (token, email, person_id, group_id, created_by, expires_at)
    VALUES (v_token, v_email, v_person, v_group,
            COALESCE(v_caller_person, v_person), now() + interval '14 days');
  END IF;

  -- The new group is the overseeing (parent) side. `pending` keeps a dormant
  -- group's relationship on record without granting it anything.
  INSERT INTO group_relationships (parent_group_id, child_group_id, relationship_type_id,
                                   status, created_by, settings)
  VALUES (v_group, v_chapter, v_type,
          CASE WHEN p_active THEN 'active' ELSE 'pending' END,
          v_caller_person, jsonb_build_object('proposed_by', 'parent'))
  RETURNING id INTO v_relationship;

  RETURN jsonb_build_object(
    'group_id', v_group,
    'term_id', v_term,
    'relationship_id', v_relationship,
    'admin_person_id', v_person,
    'admin_was_existing', v_matches = 1,
    'claim_token', v_token::text
  );
END;
$_$;


ALTER FUNCTION "public"."provision_advisory_group"("p_organization_id" "uuid", "p_group_name" "text", "p_group_slug" "text", "p_group_type" "text", "p_relationship_slug" "text", "p_active" boolean, "p_admin_email" "text", "p_admin_name" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."provision_chapter"("p_parent_org_id" "uuid", "p_org_name" "text", "p_org_slug" "text", "p_university_id" "uuid", "p_group_name" "text", "p_group_slug" "text", "p_term_name" "text", "p_term_starts" "date", "p_term_ends" "date", "p_admin_email" "text", "p_admin_name" "text") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $_$
DECLARE
  v_org uuid;
  v_group uuid;
  v_features jsonb;
  v_admin_role uuid;
  v_status uuid;
  v_definition uuid;
  v_term uuid;
  v_person uuid;
  v_caller_person uuid;
  v_token uuid;
BEGIN
  IF NOT is_platform_admin() THEN
    RAISE EXCEPTION 'Only platform admins can provision tenants';
  END IF;

  IF p_org_slug !~ '^[a-z0-9][a-z0-9-]{1,60}$' OR p_group_slug !~ '^[a-z0-9][a-z0-9-]{1,60}$' THEN
    RAISE EXCEPTION 'Slugs must be lowercase letters, digits and dashes';
  END IF;
  IF btrim(p_org_name) = '' OR btrim(p_group_name) = ''
     OR btrim(p_term_name) = '' OR btrim(p_admin_name) = '' THEN
    RAISE EXCEPTION 'Names cannot be empty';
  END IF;
  IF p_admin_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RAISE EXCEPTION 'Invalid admin email';
  END IF;
  IF p_term_ends <= p_term_starts THEN
    RAISE EXCEPTION 'The term must end after it starts';
  END IF;

  INSERT INTO organizations (parent_organization_id, name, slug, org_type, university_id)
  VALUES (p_parent_org_id, btrim(p_org_name), p_org_slug, 'chapter', p_university_id)
  RETURNING id INTO v_org;

  -- 16.5: platform default-on set, overlaid per-key by the national tier's
  -- features_default (set in /platform-admin/national-orgs/[id] → Settings)
  SELECT default_features INTO v_features FROM platform_settings;
  SELECT COALESCE(v_features, '{}'::jsonb) ||
         CASE WHEN jsonb_typeof(settings->'features_default') = 'object'
              THEN settings->'features_default'
              ELSE '{}'::jsonb END
    INTO v_features
    FROM parent_organizations WHERE id = p_parent_org_id;

  INSERT INTO groups (organization_id, name, slug, group_type, is_primary, features)
  VALUES (v_org, btrim(p_group_name), p_group_slug, 'chapter', true, COALESCE(v_features, '{}'))
  RETURNING id INTO v_group;

  INSERT INTO role_types (group_id, name, slug, access_level, is_default,
                          can_vote, can_hold_office, can_view_roster, can_view_documents,
                          can_view_financials, can_view_minutes, can_attend_events,
                          can_speak_at_meetings, can_submit_expenses)
  VALUES (v_group, 'Admin', 'admin', 'full', false,
          true, true, true, true, true, true, true, true, true)
  RETURNING id INTO v_admin_role;

  INSERT INTO role_types (group_id, name, slug, access_level, is_default,
                          can_vote, can_hold_office, can_view_roster, can_view_documents,
                          can_view_financials, can_view_minutes, can_attend_events,
                          can_speak_at_meetings, can_submit_expenses)
  VALUES (v_group, 'Member', 'member', 'limited', true,
          true, true, true, true, false, true, true, true, false);

  SELECT id INTO v_status FROM status_definitions
  WHERE group_id IS NULL AND slug = 'active' AND COALESCE(is_base, false)
  LIMIT 1;
  IF v_status IS NULL THEN
    INSERT INTO status_definitions (group_id, name, slug, is_base)
    VALUES (v_group, 'Active', 'active', true)
    RETURNING id INTO v_status;
  END IF;

  INSERT INTO term_definitions (group_id, name, slug, ordinal, start_month, start_day, end_month, end_day)
  VALUES (v_group, btrim(p_term_name),
          regexp_replace(lower(btrim(p_term_name)), '[^a-z0-9]+', '-', 'g'),
          1,
          EXTRACT(MONTH FROM p_term_starts)::int, EXTRACT(DAY FROM p_term_starts)::int,
          EXTRACT(MONTH FROM p_term_ends)::int, EXTRACT(DAY FROM p_term_ends)::int)
  RETURNING id INTO v_definition;

  INSERT INTO terms (group_id, definition_id, name, year, starts_on, ends_on, status,
                     has_budget, has_elections, has_rollover, has_rush, officer_selection)
  VALUES (v_group, v_definition, btrim(p_term_name),
          EXTRACT(YEAR FROM p_term_starts)::int, p_term_starts, p_term_ends, 'active',
          true, true, true, false, 'elected')
  RETURNING id INTO v_term;

  v_person := gen_random_uuid();
  INSERT INTO persons (id, full_name, personal_email, school_email)
  VALUES (v_person, btrim(p_admin_name), lower(btrim(p_admin_email)), lower(btrim(p_admin_email)));

  INSERT INTO group_memberships (group_id, person_id, role_type_id, status_id, started_at)
  VALUES (v_group, v_person, v_admin_role, v_status, CURRENT_DATE);

  SELECT id INTO v_caller_person FROM persons WHERE auth_user_id = auth.uid() LIMIT 1;
  v_token := gen_random_uuid();
  INSERT INTO claim_tokens (token, email, person_id, group_id, created_by, expires_at)
  VALUES (v_token, lower(btrim(p_admin_email)), v_person, v_group,
          COALESCE(v_caller_person, v_person), now() + interval '14 days');

  RETURN jsonb_build_object(
    'organization_id', v_org,
    'group_id', v_group,
    'term_id', v_term,
    'admin_person_id', v_person,
    'claim_token', v_token::text
  );
END;
$_$;


ALTER FUNCTION "public"."provision_chapter"("p_parent_org_id" "uuid", "p_org_name" "text", "p_org_slug" "text", "p_university_id" "uuid", "p_group_name" "text", "p_group_slug" "text", "p_term_name" "text", "p_term_starts" "date", "p_term_ends" "date", "p_admin_email" "text", "p_admin_name" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."save_person_address"("p_person_id" "uuid", "p_kind" "text", "p_street_address" "text", "p_street_address_2" "text", "p_city" "text", "p_state" "text", "p_zip_code" "text", "p_country" "text", "p_moved" boolean, "p_today" "date") RETURNS "uuid"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_open person_addresses%ROWTYPE;
  v_id uuid;
  v_street text := nullif(btrim(p_street_address), '');
  v_street2 text := nullif(btrim(p_street_address_2), '');
  v_city text := nullif(btrim(p_city), '');
  v_state text := nullif(btrim(p_state), '');
  v_zip text := nullif(btrim(p_zip_code), '');
  v_country text := nullif(btrim(p_country), '');
  v_blank boolean;
BEGIN
  v_blank := coalesce(v_street, v_street2, v_city, v_state, v_zip, v_country) IS NULL;

  SELECT * INTO v_open FROM person_addresses
   WHERE person_id = p_person_id AND kind = p_kind AND ended_on IS NULL
   FOR UPDATE;

  IF v_blank THEN
    IF v_open.id IS NOT NULL THEN
      UPDATE person_addresses
         SET ended_on = greatest(p_today, coalesce(starts_on, p_today))
       WHERE id = v_open.id
      RETURNING id INTO v_id;
      IF v_id IS NULL THEN
        RAISE EXCEPTION 'Not allowed to change this address' USING ERRCODE = '42501';
      END IF;
    END IF;
    RETURN NULL;
  END IF;

  IF v_open.id IS NOT NULL AND NOT p_moved THEN
    UPDATE person_addresses
       SET street_address = v_street, street_address_2 = v_street2, city = v_city,
           state = v_state, zip_code = v_zip, country = v_country
     WHERE id = v_open.id
    RETURNING id INTO v_id;
    IF v_id IS NULL THEN
      RAISE EXCEPTION 'Not allowed to change this address' USING ERRCODE = '42501';
    END IF;
    RETURN v_id;
  END IF;

  IF v_open.id IS NOT NULL THEN
    UPDATE person_addresses
       SET ended_on = greatest(p_today, coalesce(starts_on, p_today))
     WHERE id = v_open.id
    RETURNING id INTO v_id;
    IF v_id IS NULL THEN
      RAISE EXCEPTION 'Not allowed to change this address' USING ERRCODE = '42501';
    END IF;
  END IF;

  INSERT INTO person_addresses
    (person_id, kind, street_address, street_address_2, city, state, zip_code, country, starts_on)
  VALUES
    (p_person_id, p_kind, v_street, v_street2, v_city, v_state, v_zip, v_country, p_today)
  RETURNING id INTO v_id;
  RETURN v_id;
END $$;


ALTER FUNCTION "public"."save_person_address"("p_person_id" "uuid", "p_kind" "text", "p_street_address" "text", "p_street_address_2" "text", "p_city" "text", "p_state" "text", "p_zip_code" "text", "p_country" "text", "p_moved" boolean, "p_today" "date") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."set_reimbursement_allocations"("p_reimbursement_id" "uuid", "p_allocations" "jsonb") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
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


ALTER FUNCTION "public"."set_reimbursement_allocations"("p_reimbursement_id" "uuid", "p_allocations" "jsonb") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."stamp_first_lottery_turn"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  UPDATE housing_lottery_entrants
  SET turn_started_at = now()
  WHERE id = (
    SELECT e.id FROM housing_lottery_entrants e
    WHERE e.lottery_id = NEW.id AND e.status = 'eligible' AND e.draft_order IS NOT NULL
    ORDER BY e.draft_order LIMIT 1
  )
  AND turn_started_at IS NULL;
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."stamp_first_lottery_turn"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_documents_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_documents_updated_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."validate_comment_parent_resource"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  IF NEW.parent_comment_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM comments
      WHERE id = NEW.parent_comment_id
        AND resource_type = NEW.resource_type
        AND resource_id = NEW.resource_id
    ) THEN
      RAISE EXCEPTION 'parent_comment_id must reference a comment on the same resource'
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."validate_comment_parent_resource"() OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."budget_line_items" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "proposal_id" "uuid" NOT NULL,
    "description" "text" NOT NULL,
    "amount" numeric(10,2) NOT NULL,
    "category" "text",
    "notes" "text",
    "display_order" integer,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "budget_line_items_amount_check" CHECK (("amount" >= (0)::numeric))
);


ALTER TABLE "public"."budget_line_items" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."budget_proposals" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "budget_id" "uuid" NOT NULL,
    "position_id" "uuid",
    "subgroup_id" "uuid",
    "submitted_by" "uuid" NOT NULL,
    "status" "text" DEFAULT 'draft'::"text" NOT NULL,
    "submitted_at" timestamp with time zone,
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "budget_proposals_check" CHECK ((("position_id" IS NULL) OR ("subgroup_id" IS NULL))),
    CONSTRAINT "budget_proposals_status_check" CHECK (("status" = ANY (ARRAY['draft'::"text", 'submitted'::"text", 'returned'::"text"])))
);


ALTER TABLE "public"."budget_proposals" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."budgets" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "group_id" "uuid" NOT NULL,
    "term_id" "uuid" NOT NULL,
    "title" "text" DEFAULT 'Operating Budget'::"text" NOT NULL,
    "status" "text" DEFAULT 'drafting'::"text" NOT NULL,
    "approval_mode" "text" DEFAULT 'approver'::"text" NOT NULL,
    "approver_group_id" "uuid",
    "approver_position_id" "uuid",
    "submitted_at" timestamp with time zone,
    "approved_at" timestamp with time zone,
    "approved_by" "uuid",
    "poll_id" "uuid",
    "ratified_at" timestamp with time zone,
    "created_by" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "budgets_approval_mode_check" CHECK (("approval_mode" = ANY (ARRAY['approver'::"text", 'vote'::"text", 'approver_then_vote'::"text"]))),
    CONSTRAINT "budgets_status_check" CHECK (("status" = ANY (ARRAY['drafting'::"text", 'in_review'::"text", 'approved'::"text", 'ratified'::"text", 'archived'::"text"])))
);


ALTER TABLE "public"."budgets" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."claim_tokens" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "person_id" "uuid" NOT NULL,
    "token" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "email" "text" NOT NULL,
    "group_id" "uuid" NOT NULL,
    "created_by" "uuid" NOT NULL,
    "expires_at" timestamp with time zone DEFAULT ("now"() + '30 days'::interval) NOT NULL,
    "claimed_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."claim_tokens" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."comment_requirement_links" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "comment_id" "uuid" NOT NULL,
    "requirement_assignment_id" "uuid" NOT NULL,
    "created_by" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."comment_requirement_links" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."comments" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "group_id" "uuid" NOT NULL,
    "resource_type" "text" NOT NULL,
    "resource_id" "uuid" NOT NULL,
    "parent_comment_id" "uuid",
    "body" "text" NOT NULL,
    "visibility" "text" DEFAULT 'internal'::"text" NOT NULL,
    "resolved_at" timestamp with time zone,
    "resolved_by" "uuid",
    "anchor_text" "text",
    "anchor_context_before" "text",
    "anchor_context_after" "text",
    "anchor_metadata" "jsonb",
    "created_by" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "comments_no_self_parent" CHECK ((("parent_comment_id" IS NULL) OR ("parent_comment_id" <> "id"))),
    CONSTRAINT "comments_resolved_consistency" CHECK (((("resolved_at" IS NULL) AND ("resolved_by" IS NULL)) OR (("resolved_at" IS NOT NULL) AND ("resolved_by" IS NOT NULL)))),
    CONSTRAINT "comments_resource_type_check" CHECK (("resource_type" = ANY (ARRAY['document'::"text", 'poll'::"text", 'requirement'::"text", 'budget'::"text", 'issue'::"text"])))
);


ALTER TABLE "public"."comments" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."data_change_log" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "table_name" "text" NOT NULL,
    "record_id" "uuid" NOT NULL,
    "group_id" "uuid",
    "action" "text" NOT NULL,
    "old_data" "jsonb",
    "new_data" "jsonb",
    "changed_by" "uuid" DEFAULT "public"."get_my_person_id"(),
    "changed_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "data_change_log_action_check" CHECK (("action" = ANY (ARRAY['INSERT'::"text", 'UPDATE'::"text", 'DELETE'::"text"])))
);


ALTER TABLE "public"."data_change_log" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."document_packages" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "document_id" "uuid" NOT NULL,
    "group_id" "uuid" NOT NULL,
    "signing_status" "text" DEFAULT 'draft'::"text" NOT NULL,
    "signing_order" "text" DEFAULT 'parallel'::"text" NOT NULL,
    "signing_deadline" "date",
    "sealed_at" timestamp with time zone,
    "sealed_by" "uuid",
    "completed_at" timestamp with time zone,
    "version" integer DEFAULT 1 NOT NULL,
    "superseded_by" "uuid",
    "created_by" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "facility_id" "uuid",
    "term_id" "uuid",
    CONSTRAINT "document_packages_signing_order_check" CHECK (("signing_order" = ANY (ARRAY['parallel'::"text", 'sequential'::"text"]))),
    CONSTRAINT "document_packages_signing_status_check" CHECK (("signing_status" = ANY (ARRAY['draft'::"text", 'sealed'::"text", 'pending_signatures'::"text", 'fully_signed'::"text", 'declined'::"text", 'expired'::"text", 'canceled'::"text"])))
);


ALTER TABLE "public"."document_packages" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."document_signatures" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "package_id" "uuid" NOT NULL,
    "signer_person_id" "uuid" NOT NULL,
    "signer_email" "text",
    "signer_name" "text",
    "signer_role" "text",
    "sign_order" integer DEFAULT 0 NOT NULL,
    "status" "text" DEFAULT 'requested'::"text" NOT NULL,
    "document_hash_at_request" "text",
    "document_hash_at_signing" "text",
    "consent_text" "text",
    "ip_address" "inet",
    "user_agent" "text",
    "signed_at" timestamp with time zone,
    "viewed_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "document_signatures_status_check" CHECK (("status" = ANY (ARRAY['requested'::"text", 'viewed'::"text", 'signed'::"text", 'declined'::"text", 'expired'::"text", 'revoked'::"text"])))
);


ALTER TABLE "public"."document_signatures" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."documents" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "group_id" "uuid" NOT NULL,
    "term_id" "uuid",
    "title" "text" NOT NULL,
    "kind" "text" DEFAULT 'other'::"text" NOT NULL,
    "body" "text",
    "status" "text" DEFAULT 'draft'::"text" NOT NULL,
    "submitted_at" timestamp with time zone,
    "approved_at" timestamp with time zone,
    "approved_by" "uuid",
    "version" integer DEFAULT 1 NOT NULL,
    "parent_document_id" "uuid",
    "file_path" "text",
    "file_name" "text",
    "file_type" "text",
    "poll_id" "uuid",
    "created_by" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "documents_approved_consistency" CHECK ((("approved_at" IS NULL) OR ("approved_by" IS NOT NULL))),
    CONSTRAINT "documents_kind_check" CHECK (("kind" = ANY (ARRAY['minutes'::"text", 'bylaws'::"text", 'budget'::"text", 'contract'::"text", 'other'::"text"]))),
    CONSTRAINT "documents_status_check" CHECK (("status" = ANY (ARRAY['draft'::"text", 'in_review'::"text", 'approved'::"text", 'archived'::"text"])))
);


ALTER TABLE "public"."documents" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."event_categories" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "group_id" "uuid",
    "name" "text" NOT NULL,
    "color" "text",
    "icon" "text"
);


ALTER TABLE "public"."event_categories" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."event_prospect_attendance" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "event_id" "uuid" NOT NULL,
    "prospect_id" "uuid" NOT NULL,
    "checked_in_by" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."event_prospect_attendance" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."events" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "group_id" "uuid" NOT NULL,
    "term_id" "uuid",
    "title" "text" NOT NULL,
    "description" "text",
    "starts_at" timestamp with time zone NOT NULL,
    "ends_at" timestamp with time zone,
    "location" "text",
    "kind" "text" DEFAULT 'other'::"text" NOT NULL,
    "category_id" "uuid",
    "created_by" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "events_kind_check" CHECK (("kind" = ANY (ARRAY['recruitment'::"text", 'meeting'::"text", 'social'::"text", 'service'::"text", 'other'::"text"])))
);


ALTER TABLE "public"."events" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."facilities" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "organization_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "street_address" "text",
    "managed_by_group_id" "uuid",
    "city" "text",
    "state" "text",
    "zip_code" "text",
    "capacity" integer,
    "floors" integer,
    "is_active" boolean DEFAULT true NOT NULL,
    "acquired_date" "date",
    "vacated_date" "date",
    "photo_url" "text",
    "notes" "text"
);


ALTER TABLE "public"."facilities" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."group_memberships" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "person_id" "uuid" NOT NULL,
    "group_id" "uuid" NOT NULL,
    "chapter_email" "text",
    "joined_at" "date",
    "notes" "text",
    "role_type_id" "uuid",
    "status_id" "uuid",
    "started_at" "date" DEFAULT CURRENT_DATE,
    "ended_at" "date"
);


ALTER TABLE "public"."group_memberships" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."group_relationships" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "parent_group_id" "uuid" NOT NULL,
    "child_group_id" "uuid" NOT NULL,
    "relationship_type_id" "uuid" NOT NULL,
    "status" "text" DEFAULT 'active'::"text",
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "settings" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    CONSTRAINT "group_relationships_check" CHECK (("parent_group_id" <> "child_group_id")),
    CONSTRAINT "group_relationships_status_check" CHECK (("status" = ANY (ARRAY['pending'::"text", 'active'::"text", 'rejected'::"text"])))
);


ALTER TABLE "public"."group_relationships" OWNER TO "postgres";


COMMENT ON COLUMN "public"."group_relationships"."settings" IS 'permissions: {can_view_*: bool} overrides of the type defaults (can only narrow, except opt-in keys the type allows); audience: ''admins'' restricts the oversight view to the overseeing group''s admins (default: admins and current officers); proposed_by: parent|child (trigger-owned); terminology/governance/locked: overseer settings tier, same shape as parent_organizations.settings (Phase 18.6).';



CREATE TABLE IF NOT EXISTS "public"."groups" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "organization_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "slug" "text" NOT NULL,
    "group_type" "text",
    "features" "jsonb" DEFAULT '{}'::"jsonb",
    "settings" "jsonb" DEFAULT '{}'::"jsonb",
    "terminology" "jsonb" DEFAULT '{}'::"jsonb",
    "is_primary" boolean DEFAULT false,
    "logo_url" "text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."groups" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."housing_lotteries" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "group_id" "uuid" NOT NULL,
    "facility_id" "uuid" NOT NULL,
    "term_id" "uuid" NOT NULL,
    "status" "text" DEFAULT 'draft'::"text" NOT NULL,
    "opens_at" timestamp with time zone,
    "closes_at" timestamp with time zone,
    "points_config" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "pick_window_hours" integer,
    "created_by" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "housing_lotteries_pick_window_hours_check" CHECK (("pick_window_hours" > 0)),
    CONSTRAINT "housing_lotteries_status_check" CHECK (("status" = ANY (ARRAY['draft'::"text", 'published'::"text", 'active'::"text", 'completed'::"text", 'cancelled'::"text"])))
);


ALTER TABLE "public"."housing_lotteries" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."housing_lottery_entrants" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "lottery_id" "uuid" NOT NULL,
    "person_id" "uuid" NOT NULL,
    "points_snapshot" numeric DEFAULT 0 NOT NULL,
    "points_breakdown" "jsonb",
    "draft_order" integer,
    "turn_started_at" timestamp with time zone,
    "status" "text" DEFAULT 'eligible'::"text" NOT NULL,
    CONSTRAINT "housing_lottery_entrants_status_check" CHECK (("status" = ANY (ARRAY['eligible'::"text", 'skipped'::"text", 'picked'::"text", 'withdrawn'::"text"])))
);


ALTER TABLE "public"."housing_lottery_entrants" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."housing_lottery_picks" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "lottery_id" "uuid" NOT NULL,
    "entrant_id" "uuid" NOT NULL,
    "room_id" "uuid" NOT NULL,
    "pick_number" integer NOT NULL,
    "picked_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."housing_lottery_picks" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."housing_point_adjustments" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "group_id" "uuid" NOT NULL,
    "person_id" "uuid" NOT NULL,
    "term_id" "uuid",
    "amount" numeric NOT NULL,
    "reason" "text" NOT NULL,
    "logged_by" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "housing_point_adjustments_amount_check" CHECK ((("amount" <> (0)::numeric) AND ("abs"("amount") <= (10000)::numeric))),
    CONSTRAINT "housing_point_adjustments_reason_check" CHECK (("btrim"("reason") <> ''::"text"))
);


ALTER TABLE "public"."housing_point_adjustments" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."issues" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "group_id" "uuid" NOT NULL,
    "kind" "text" DEFAULT 'maintenance'::"text" NOT NULL,
    "facility_id" "uuid",
    "room_id" "uuid",
    "location_note" "text",
    "title" "text" NOT NULL,
    "description" "text",
    "photo_paths" "text"[],
    "priority" "text" DEFAULT 'medium'::"text" NOT NULL,
    "status" "text" DEFAULT 'open'::"text" NOT NULL,
    "reported_by" "uuid" NOT NULL,
    "assigned_to" "uuid",
    "escalated_to_group_id" "uuid",
    "escalated_at" timestamp with time zone,
    "escalated_by" "uuid",
    "resolution_note" "text",
    "resolved_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "issues_kind_check" CHECK (("kind" = ANY (ARRAY['maintenance'::"text", 'safety'::"text", 'equipment'::"text", 'operations'::"text", 'other'::"text"]))),
    CONSTRAINT "issues_priority_check" CHECK (("priority" = ANY (ARRAY['low'::"text", 'medium'::"text", 'high'::"text", 'emergency'::"text"]))),
    CONSTRAINT "issues_status_check" CHECK (("status" = ANY (ARRAY['open'::"text", 'acknowledged'::"text", 'in_progress'::"text", 'resolved'::"text", 'wont_fix'::"text"])))
);


ALTER TABLE "public"."issues" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."national_org_templates" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "parent_organization_id" "uuid" NOT NULL,
    "chapter_type" "text" NOT NULL,
    "display_name" "text" NOT NULL,
    "default_features" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "term_structure" "text",
    "is_default" boolean DEFAULT false
);


ALTER TABLE "public"."national_org_templates" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."notification_preferences" (
    "person_id" "uuid" NOT NULL,
    "email_enabled" boolean DEFAULT false NOT NULL,
    "email_digest" boolean DEFAULT true NOT NULL,
    "calendar_feed_token" "uuid" DEFAULT "gen_random_uuid"(),
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."notification_preferences" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."notifications" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "person_id" "uuid" NOT NULL,
    "group_id" "uuid" NOT NULL,
    "type" "text" NOT NULL,
    "group_key" "text",
    "title" "text" NOT NULL,
    "body" "text",
    "href" "text",
    "read_at" timestamp with time zone,
    "emailed_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."notifications" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."org_relationship_types" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "slug" "text" NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "default_permissions" "jsonb" DEFAULT '{"can_view_events": false, "can_view_housing": false, "can_view_members": false, "can_view_documents": false, "can_view_financials": false, "can_view_leadership": true, "can_view_roster_count": true}'::"jsonb" NOT NULL
);


ALTER TABLE "public"."org_relationship_types" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."organization_admins" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "organization_id" "uuid" NOT NULL,
    "person_id" "uuid" NOT NULL,
    "granted_by" "uuid",
    "granted_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."organization_admins" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."organizations" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "slug" "text" NOT NULL,
    "org_type" "text" NOT NULL,
    "features" "jsonb" DEFAULT '{}'::"jsonb",
    "settings" "jsonb" DEFAULT '{}'::"jsonb",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "parent_organization_id" "uuid",
    "logo_url" "text",
    "terminology" "jsonb" DEFAULT '{}'::"jsonb",
    "legal_name" "text",
    "university_id" "uuid",
    "code" "text" NOT NULL,
    CONSTRAINT "organizations_code_format" CHECK ((("code" ~ '^[a-z0-9]+(-[a-z0-9]+)*$'::"text") AND (("length"("code") >= 2) AND ("length"("code") <= 32))))
);


ALTER TABLE "public"."organizations" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."parent_organizations" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "abbreviation" "text",
    "org_type" "text" NOT NULL,
    "founded_year" integer,
    "website" "text",
    "logo_url" "text",
    "status" "text" DEFAULT 'active'::"text",
    "submitted_by" "uuid",
    "approved_by" "uuid",
    "slug" "text" NOT NULL,
    "primary_color" "text",
    "secondary_color" "text",
    "settings" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    CONSTRAINT "national_organizations_status_check" CHECK (("status" = ANY (ARRAY['active'::"text", 'pending'::"text", 'inactive'::"text"])))
);


ALTER TABLE "public"."parent_organizations" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."person_addresses" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "person_id" "uuid" NOT NULL,
    "kind" "text" NOT NULL,
    "street_address" "text",
    "street_address_2" "text",
    "city" "text",
    "state" "text",
    "zip_code" "text",
    "country" "text",
    "starts_on" "date",
    "ended_on" "date",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "person_addresses_dates" CHECK ((("ended_on" IS NULL) OR ("starts_on" IS NULL) OR ("ended_on" >= "starts_on"))),
    CONSTRAINT "person_addresses_kind_check" CHECK (("kind" = ANY (ARRAY['current'::"text", 'mailing'::"text"])))
);


ALTER TABLE "public"."person_addresses" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."person_sensitive_details" (
    "person_id" "uuid" NOT NULL,
    "date_of_birth" "date",
    "street_address" "text",
    "city" "text",
    "state" "text",
    "country" "text",
    "emergency_contact_person_id" "uuid",
    "emergency_contact_relationship" "text",
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "zip_code" "text"
);


ALTER TABLE "public"."person_sensitive_details" OWNER TO "postgres";


COMMENT ON COLUMN "public"."person_sensitive_details"."street_address" IS 'DEPRECATED 2026-12-14: use person_addresses.';



COMMENT ON COLUMN "public"."person_sensitive_details"."city" IS 'DEPRECATED 2026-12-14: use person_addresses.';



COMMENT ON COLUMN "public"."person_sensitive_details"."state" IS 'DEPRECATED 2026-12-14: use person_addresses.';



COMMENT ON COLUMN "public"."person_sensitive_details"."country" IS 'DEPRECATED 2026-12-14: use person_addresses.';



COMMENT ON COLUMN "public"."person_sensitive_details"."zip_code" IS 'DEPRECATED 2026-12-14: use person_addresses.';



CREATE TABLE IF NOT EXISTS "public"."persons" (
    "id" "uuid" NOT NULL,
    "full_name" "text" NOT NULL,
    "school_email" "text" NOT NULL,
    "phone" "text",
    "personal_email" "text",
    "profile_photo" "text",
    "bio" "text",
    "nickname" "text",
    "big_id" "uuid",
    "initiation_date" "date",
    "member_number" "text",
    "expected_grad_year" integer,
    "major" "text",
    "quickbooks_customer_id" "text",
    "quickbooks_vendor_id" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "first_name" "text",
    "middle_name" "text",
    "last_name" "text",
    "preferred_name" "text",
    "bid_date" "date",
    "auth_user_id" "uuid",
    "time_zone" "text",
    CONSTRAINT "persons_time_zone_format" CHECK ((("time_zone" IS NULL) OR (("length"("time_zone") <= 64) AND ("time_zone" ~ '^[A-Za-z][A-Za-z0-9_+-]*(/[A-Za-z0-9_+-]+)*$'::"text"))))
);


ALTER TABLE "public"."persons" OWNER TO "postgres";


COMMENT ON COLUMN "public"."persons"."time_zone" IS 'IANA time zone the person reads times in; NULL = device zone in the app, chapter zone in emails (Phase 19).';



CREATE TABLE IF NOT EXISTS "public"."platform_admins" (
    "id" "uuid" NOT NULL,
    "email" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."platform_admins" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."platform_settings" (
    "id" boolean DEFAULT true NOT NULL,
    "product_name" "text" DEFAULT 'Chapter Management Platform'::"text" NOT NULL,
    "logo_url" "text",
    "support_email" "text",
    "primary_domain" "text",
    "default_features" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "default_terminology" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "default_governance" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "plan_defaults" "jsonb",
    "updated_by" "uuid",
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "platform_settings_id_check" CHECK ("id"),
    CONSTRAINT "platform_settings_product_name_check" CHECK (("btrim"("product_name") <> ''::"text"))
);


ALTER TABLE "public"."platform_settings" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."poll_options" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "poll_id" "uuid" NOT NULL,
    "label" "text" NOT NULL,
    "description" "text",
    "sort_order" integer DEFAULT 0 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."poll_options" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."poll_participants" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "poll_id" "uuid" NOT NULL,
    "person_id" "uuid",
    "invitation_token" "uuid" DEFAULT "gen_random_uuid"(),
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."poll_participants" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."polls" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "group_id" "uuid" NOT NULL,
    "term_id" "uuid",
    "title" "text" NOT NULL,
    "description" "text",
    "lifecycle" "text" DEFAULT 'draft'::"text" NOT NULL,
    "status" "text" DEFAULT 'open'::"text" NOT NULL,
    "opens_at" timestamp with time zone,
    "closes_at" timestamp with time zone,
    "voting_method" "text" DEFAULT 'plurality'::"text" NOT NULL,
    "method_settings" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "vote_privacy" "text" DEFAULT 'public'::"text" NOT NULL,
    "quorum" integer,
    "allow_proxies" boolean DEFAULT false NOT NULL,
    "allow_abstain" boolean DEFAULT true NOT NULL,
    "created_by" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "document_id" "uuid",
    CONSTRAINT "polls_lifecycle_check" CHECK (("lifecycle" = ANY (ARRAY['draft'::"text", 'published'::"text", 'archived'::"text"]))),
    CONSTRAINT "polls_status_check" CHECK (("status" = ANY (ARRAY['open'::"text", 'closed'::"text"]))),
    CONSTRAINT "polls_vote_privacy_check" CHECK (("vote_privacy" = ANY (ARRAY['public'::"text", 'private'::"text"]))),
    CONSTRAINT "polls_voting_method_check" CHECK (("voting_method" = ANY (ARRAY['plurality'::"text", 'approval'::"text", 'supermajority'::"text", 'rcv'::"text"])))
);


ALTER TABLE "public"."polls" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."position_assignments" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "position_id" "uuid" NOT NULL,
    "person_id" "uuid" NOT NULL,
    "group_id" "uuid" NOT NULL,
    "term_id" "uuid" NOT NULL,
    "term_start" "date",
    "term_end" "date",
    "is_acting" boolean DEFAULT false,
    "assigned_by" "uuid"
);


ALTER TABLE "public"."position_assignments" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."positions" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "group_id" "uuid" NOT NULL,
    "title" "text" NOT NULL,
    "slug" "text" NOT NULL,
    "system_role_id" "uuid",
    "type" "text",
    "permission_level" "text",
    "max_holders" integer DEFAULT 1,
    "has_budget" boolean DEFAULT false,
    "is_presiding_officer" boolean DEFAULT false,
    "semester_scope" "text"[],
    "officer_selection" "text",
    "is_locked" boolean DEFAULT false,
    "can_rename" boolean DEFAULT true,
    "display_order" integer,
    CONSTRAINT "positions_officer_selection_check" CHECK (("officer_selection" = ANY (ARRAY['elected'::"text", 'appointed'::"text", 'carried_over'::"text"]))),
    CONSTRAINT "positions_permission_level_check" CHECK (("permission_level" = ANY (ARRAY['exec'::"text", 'officer'::"text"]))),
    CONSTRAINT "positions_type_check" CHECK (("type" = ANY (ARRAY['exec'::"text", 'committee'::"text", 'house'::"text", 'board'::"text", 'other'::"text"])))
);


ALTER TABLE "public"."positions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."profile_change_requests" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "person_id" "uuid" NOT NULL,
    "group_id" "uuid" NOT NULL,
    "field_name" "text" NOT NULL,
    "current_value" "text",
    "requested_value" "text" NOT NULL,
    "reason" "text",
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "reviewed_by" "uuid",
    "reviewed_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "change_requests_reviewed_consistency" CHECK (((("reviewed_by" IS NULL) AND ("reviewed_at" IS NULL) AND ("status" = 'pending'::"text")) OR (("reviewed_by" IS NOT NULL) AND ("reviewed_at" IS NOT NULL) AND ("status" <> 'pending'::"text")))),
    CONSTRAINT "profile_change_requests_status_check" CHECK (("status" = ANY (ARRAY['pending'::"text", 'approved'::"text", 'rejected'::"text"])))
);


ALTER TABLE "public"."profile_change_requests" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."prospect_feedback" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "prospect_id" "uuid" NOT NULL,
    "author_person_id" "uuid" NOT NULL,
    "body" "text" NOT NULL,
    "rating" integer,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "prospect_feedback_rating_check" CHECK ((("rating" >= 1) AND ("rating" <= 5)))
);


ALTER TABLE "public"."prospect_feedback" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."prospects" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "group_id" "uuid" NOT NULL,
    "term_id" "uuid" NOT NULL,
    "full_name" "text" NOT NULL,
    "email" "text",
    "phone" "text",
    "school_year" "text",
    "status" "text" DEFAULT 'prospect'::"text" NOT NULL,
    "poll_id" "uuid",
    "converted_person_id" "uuid",
    "added_by" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "is_legacy" boolean DEFAULT false NOT NULL,
    "photo_path" "text",
    CONSTRAINT "prospects_status_check" CHECK (("status" = ANY (ARRAY['prospect'::"text", 'offered'::"text", 'accepted'::"text", 'declined'::"text", 'withdrawn'::"text"])))
);


ALTER TABLE "public"."prospects" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."reimbursement_line_allocations" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "reimbursement_id" "uuid" NOT NULL,
    "line_item_id" "uuid" NOT NULL,
    "amount" numeric(10,2) NOT NULL,
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "reimbursement_line_allocations_amount_check" CHECK (("amount" > (0)::numeric))
);


ALTER TABLE "public"."reimbursement_line_allocations" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."reimbursements" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "group_id" "uuid" NOT NULL,
    "term_id" "uuid",
    "submitted_by" "uuid" NOT NULL,
    "amount" numeric(10,2) NOT NULL,
    "description" "text" NOT NULL,
    "occurred_on" "date" NOT NULL,
    "receipt_paths" "text"[],
    "proposal_id" "uuid",
    "line_item_id" "uuid",
    "status" "text" DEFAULT 'submitted'::"text" NOT NULL,
    "approved_by" "uuid",
    "approved_at" timestamp with time zone,
    "resolved_by" "uuid",
    "resolved_at" timestamp with time zone,
    "resolution_note" "text",
    "applied_progress_entry_id" "uuid",
    "external_ref" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "return_note" "text",
    CONSTRAINT "reimbursements_amount_check" CHECK (("amount" > (0)::numeric)),
    CONSTRAINT "reimbursements_status_check" CHECK (("status" = ANY (ARRAY['submitted'::"text", 'approved'::"text", 'rejected'::"text", 'reimbursed'::"text", 'credited'::"text"])))
);


ALTER TABLE "public"."reimbursements" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."requirement_assignments" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "requirement_id" "uuid" NOT NULL,
    "person_id" "uuid" NOT NULL,
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "progress" numeric DEFAULT 0 NOT NULL,
    "completed_at" timestamp with time zone,
    "verified_by" "uuid",
    "note" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "requirement_assignments_status_check" CHECK (("status" = ANY (ARRAY['pending'::"text", 'submitted'::"text", 'complete'::"text", 'waived'::"text"])))
);


ALTER TABLE "public"."requirement_assignments" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."requirement_progress_entries" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "assignment_id" "uuid" NOT NULL,
    "amount" numeric NOT NULL,
    "occurred_on" "date" DEFAULT CURRENT_DATE NOT NULL,
    "note" "text",
    "logged_by" "uuid" NOT NULL,
    "approved_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."requirement_progress_entries" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."requirements" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "group_id" "uuid" NOT NULL,
    "term_id" "uuid" NOT NULL,
    "created_by" "uuid" NOT NULL,
    "title" "text" NOT NULL,
    "description" "text",
    "kind" "text" NOT NULL,
    "due_at" timestamp with time zone,
    "occurs_at" timestamp with time zone,
    "amount_cents" integer,
    "quota_target" numeric,
    "quota_unit" "text",
    "requires_verification" boolean DEFAULT false NOT NULL,
    "assign_to" "text" DEFAULT 'all_active'::"text" NOT NULL,
    "audience_role_type_ids" "uuid"[],
    "audience_position_ids" "uuid"[],
    "audience_subgroup_ids" "uuid"[],
    "is_active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "requirements_assign_to_check" CHECK (("assign_to" = ANY (ARRAY['all_active'::"text", 'role_types'::"text", 'positions'::"text", 'subgroups'::"text", 'custom'::"text"]))),
    CONSTRAINT "requirements_kind_check" CHECK (("kind" = ANY (ARRAY['task'::"text", 'payment'::"text", 'attendance'::"text", 'quota'::"text"])))
);


ALTER TABLE "public"."requirements" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."role_types" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "group_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "slug" "text" NOT NULL,
    "description" "text",
    "is_default" boolean DEFAULT false,
    "access_level" "text" NOT NULL,
    "can_vote" boolean DEFAULT false,
    "can_hold_office" boolean DEFAULT false,
    "can_attend_events" boolean DEFAULT true,
    "can_view_roster" boolean DEFAULT true,
    "can_view_financials" boolean DEFAULT false,
    "can_submit_expenses" boolean DEFAULT false,
    "can_view_minutes" boolean DEFAULT true,
    "can_speak_at_meetings" boolean DEFAULT true,
    "can_view_documents" boolean DEFAULT true,
    "color" "text",
    "display_order" integer,
    CONSTRAINT "affiliation_types_access_level_check" CHECK (("access_level" = ANY (ARRAY['full'::"text", 'limited'::"text", 'read_only'::"text", 'none'::"text"])))
);


ALTER TABLE "public"."role_types" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."room_assignments" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "room_id" "uuid" NOT NULL,
    "member_id" "uuid" NOT NULL,
    "term_id" "uuid" NOT NULL,
    "starts_on" "date" NOT NULL,
    "ends_on" "date",
    "notes" "text"
);


ALTER TABLE "public"."room_assignments" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."rooms" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "facility_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "type" "text",
    "floor" "text",
    "capacity" integer DEFAULT 1,
    "is_active" boolean DEFAULT true,
    "display_order" integer,
    "nickname" "text",
    "room_number" "text",
    "square_footage" integer,
    "floor_plan_code" "text",
    "floor_plan_use" "text",
    "description" "text",
    "beds" integer DEFAULT 0,
    "mattresses" integer DEFAULT 0,
    "dressers" integer DEFAULT 0,
    "desks" integer DEFAULT 0,
    "desk_chairs" integer DEFAULT 0,
    "book_shelves" integer DEFAULT 0,
    "closets" integer DEFAULT 0,
    "sofas" integer DEFAULT 0,
    "loft_kits" integer DEFAULT 0,
    "ideal_capacity" integer,
    CONSTRAINT "rooms_type_check" CHECK (("type" = ANY (ARRAY['single'::"text", 'double'::"text", 'common'::"text", 'bathroom'::"text", 'storage'::"text", 'study'::"text", 'lounge'::"text", 'service'::"text", 'other'::"text"])))
);


ALTER TABLE "public"."rooms" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."status_definitions" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "group_id" "uuid",
    "name" "text" NOT NULL,
    "slug" "text" NOT NULL,
    "description" "text",
    "is_base" boolean DEFAULT false,
    "override_access_level" "text",
    "override_can_vote" boolean,
    "override_can_hold_office" boolean,
    "override_can_attend_events" boolean,
    "override_can_view_roster" boolean,
    "override_can_view_financials" boolean,
    "override_can_submit_expenses" boolean,
    "override_can_view_minutes" boolean,
    "override_can_speak_at_meetings" boolean,
    "override_can_view_documents" boolean,
    "color" "text",
    "display_order" integer,
    CONSTRAINT "status_definitions_override_access_level_check" CHECK (("override_access_level" = ANY (ARRAY['full'::"text", 'limited'::"text", 'read_only'::"text", 'none'::"text"])))
);


ALTER TABLE "public"."status_definitions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."subgroup_members" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "subgroup_id" "uuid" NOT NULL,
    "person_id" "uuid" NOT NULL,
    "role" "text" DEFAULT 'member'::"text",
    "join_type" "text",
    "appointed_by" "uuid",
    "joined_at" "date" DEFAULT CURRENT_DATE,
    "left_at" "date",
    CONSTRAINT "subgroup_members_join_type_check" CHECK (("join_type" = ANY (ARRAY['appointed'::"text", 'elected'::"text", 'self_joined'::"text", 'invited'::"text", 'automatic'::"text"]))),
    CONSTRAINT "subgroup_members_role_check" CHECK (("role" = ANY (ARRAY['head'::"text", 'member'::"text"])))
);


ALTER TABLE "public"."subgroup_members" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."subgroups" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "group_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "slug" "text" NOT NULL,
    "subgroup_type" "text",
    "membership_type" "text",
    "head_position_id" "uuid",
    "is_private" boolean DEFAULT false,
    "is_locked" boolean DEFAULT false,
    "can_rename" boolean DEFAULT true,
    CONSTRAINT "subgroups_membership_type_check" CHECK (("membership_type" = ANY (ARRAY['appointed'::"text", 'elected'::"text", 'open'::"text", 'invite_only'::"text", 'automatic'::"text"]))),
    CONSTRAINT "subgroups_subgroup_type_check" CHECK (("subgroup_type" = ANY (ARRAY['committee'::"text", 'exec_board'::"text", 'new_member_class'::"text", 'house_residents'::"text", 'ad_hoc'::"text", 'family_line'::"text", 'advisory_board'::"text"])))
);


ALTER TABLE "public"."subgroups" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."system_position_roles" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "slug" "text" NOT NULL,
    "default_name" "text" NOT NULL,
    "description" "text",
    "is_presiding_officer" boolean DEFAULT false,
    "is_treasurer" boolean DEFAULT false,
    "is_secretary" boolean DEFAULT false,
    "is_vice_president" boolean DEFAULT false,
    "is_house_manager" boolean DEFAULT false,
    "is_rush_chair" boolean DEFAULT false,
    "is_required" boolean DEFAULT false
);


ALTER TABLE "public"."system_position_roles" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."term_definitions" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "group_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "slug" "text" NOT NULL,
    "ordinal" integer NOT NULL,
    "start_month" integer NOT NULL,
    "start_day" integer NOT NULL,
    "end_month" integer NOT NULL,
    "end_day" integer NOT NULL,
    "has_elections" boolean DEFAULT true,
    "has_budget" boolean DEFAULT true,
    "has_rollover" boolean DEFAULT true,
    "has_rush" boolean DEFAULT false,
    "officer_selection" "text" DEFAULT 'elected'::"text",
    "auto_generate" boolean DEFAULT true,
    "generate_months_ahead" integer DEFAULT 2,
    "is_active" boolean DEFAULT true,
    CONSTRAINT "term_definitions_officer_selection_check" CHECK (("officer_selection" = ANY (ARRAY['elected'::"text", 'appointed'::"text", 'carried_over'::"text"])))
);


ALTER TABLE "public"."term_definitions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."terms" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "group_id" "uuid" NOT NULL,
    "definition_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "year" integer NOT NULL,
    "starts_on" "date" NOT NULL,
    "ends_on" "date" NOT NULL,
    "status" "text" DEFAULT 'upcoming'::"text",
    "has_elections" boolean NOT NULL,
    "has_budget" boolean NOT NULL,
    "has_rollover" boolean NOT NULL,
    "has_rush" boolean NOT NULL,
    "officer_selection" "text" NOT NULL,
    CONSTRAINT "terms_status_check" CHECK (("status" = ANY (ARRAY['upcoming'::"text", 'active'::"text", 'completed'::"text"])))
);


ALTER TABLE "public"."terms" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."universities" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "abbreviation" "text",
    "city" "text",
    "state" "text",
    "country" "text" DEFAULT 'US'::"text" NOT NULL,
    "website" "text",
    "greek_life_office_email" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "email_domain" "text",
    CONSTRAINT "universities_email_domain_check" CHECK ((("email_domain" IS NULL) OR ("email_domain" ~ '^[a-z0-9.-]+\.[a-z]{2,}$'::"text"))),
    CONSTRAINT "universities_name_check" CHECK (("btrim"("name") <> ''::"text"))
);


ALTER TABLE "public"."universities" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."votes" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "poll_id" "uuid" NOT NULL,
    "person_id" "uuid" NOT NULL,
    "cast_by_person_id" "uuid",
    "vote_data" "jsonb" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."votes" OWNER TO "postgres";


ALTER TABLE ONLY "public"."role_types"
    ADD CONSTRAINT "affiliation_types_org_id_slug_key" UNIQUE ("group_id", "slug");



ALTER TABLE ONLY "public"."role_types"
    ADD CONSTRAINT "affiliation_types_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."budget_line_items"
    ADD CONSTRAINT "budget_line_items_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."budget_proposals"
    ADD CONSTRAINT "budget_proposals_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."budgets"
    ADD CONSTRAINT "budgets_group_id_term_id_title_key" UNIQUE ("group_id", "term_id", "title");



ALTER TABLE ONLY "public"."budgets"
    ADD CONSTRAINT "budgets_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."claim_tokens"
    ADD CONSTRAINT "claim_tokens_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."claim_tokens"
    ADD CONSTRAINT "claim_tokens_token_key" UNIQUE ("token");



ALTER TABLE ONLY "public"."comment_requirement_links"
    ADD CONSTRAINT "comment_requirement_links_comment_id_requirement_assignment_key" UNIQUE ("comment_id", "requirement_assignment_id");



ALTER TABLE ONLY "public"."comment_requirement_links"
    ADD CONSTRAINT "comment_requirement_links_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."comments"
    ADD CONSTRAINT "comments_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."data_change_log"
    ADD CONSTRAINT "data_change_log_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."document_packages"
    ADD CONSTRAINT "document_packages_document_id_version_key" UNIQUE ("document_id", "version");



ALTER TABLE ONLY "public"."document_packages"
    ADD CONSTRAINT "document_packages_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."document_signatures"
    ADD CONSTRAINT "document_signatures_package_id_signer_person_id_key" UNIQUE ("package_id", "signer_person_id");



ALTER TABLE ONLY "public"."document_signatures"
    ADD CONSTRAINT "document_signatures_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."documents"
    ADD CONSTRAINT "documents_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."event_categories"
    ADD CONSTRAINT "event_categories_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."event_prospect_attendance"
    ADD CONSTRAINT "event_prospect_attendance_event_id_prospect_id_key" UNIQUE ("event_id", "prospect_id");



ALTER TABLE ONLY "public"."event_prospect_attendance"
    ADD CONSTRAINT "event_prospect_attendance_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."events"
    ADD CONSTRAINT "events_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."group_relationships"
    ADD CONSTRAINT "group_relationships_parent_group_id_child_group_id_relation_key" UNIQUE ("parent_group_id", "child_group_id", "relationship_type_id");



ALTER TABLE ONLY "public"."group_relationships"
    ADD CONSTRAINT "group_relationships_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."groups"
    ADD CONSTRAINT "groups_organization_id_slug_key" UNIQUE ("organization_id", "slug");



ALTER TABLE ONLY "public"."groups"
    ADD CONSTRAINT "groups_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."facilities"
    ADD CONSTRAINT "house_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."housing_lotteries"
    ADD CONSTRAINT "housing_lotteries_group_id_facility_id_term_id_key" UNIQUE ("group_id", "facility_id", "term_id");



ALTER TABLE ONLY "public"."housing_lotteries"
    ADD CONSTRAINT "housing_lotteries_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."housing_lottery_entrants"
    ADD CONSTRAINT "housing_lottery_entrants_lottery_id_draft_order_key" UNIQUE ("lottery_id", "draft_order");



ALTER TABLE ONLY "public"."housing_lottery_entrants"
    ADD CONSTRAINT "housing_lottery_entrants_lottery_id_person_id_key" UNIQUE ("lottery_id", "person_id");



ALTER TABLE ONLY "public"."housing_lottery_entrants"
    ADD CONSTRAINT "housing_lottery_entrants_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."housing_lottery_picks"
    ADD CONSTRAINT "housing_lottery_picks_lottery_id_entrant_id_key" UNIQUE ("lottery_id", "entrant_id");



ALTER TABLE ONLY "public"."housing_lottery_picks"
    ADD CONSTRAINT "housing_lottery_picks_lottery_id_pick_number_key" UNIQUE ("lottery_id", "pick_number");



ALTER TABLE ONLY "public"."housing_lottery_picks"
    ADD CONSTRAINT "housing_lottery_picks_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."housing_point_adjustments"
    ADD CONSTRAINT "housing_point_adjustments_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."issues"
    ADD CONSTRAINT "issues_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."national_org_templates"
    ADD CONSTRAINT "national_org_templates_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."parent_organizations"
    ADD CONSTRAINT "national_organizations_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."notification_preferences"
    ADD CONSTRAINT "notification_preferences_pkey" PRIMARY KEY ("person_id");



ALTER TABLE ONLY "public"."notifications"
    ADD CONSTRAINT "notifications_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."group_memberships"
    ADD CONSTRAINT "org_memberships_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."org_relationship_types"
    ADD CONSTRAINT "org_relationship_types_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."org_relationship_types"
    ADD CONSTRAINT "org_relationship_types_slug_key" UNIQUE ("slug");



ALTER TABLE ONLY "public"."organization_admins"
    ADD CONSTRAINT "organization_admins_organization_id_person_id_key" UNIQUE ("organization_id", "person_id");



ALTER TABLE ONLY "public"."organization_admins"
    ADD CONSTRAINT "organization_admins_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."organizations"
    ADD CONSTRAINT "orgs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."person_addresses"
    ADD CONSTRAINT "person_addresses_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."person_sensitive_details"
    ADD CONSTRAINT "person_sensitive_details_pkey" PRIMARY KEY ("person_id");



ALTER TABLE ONLY "public"."persons"
    ADD CONSTRAINT "persons_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."platform_admins"
    ADD CONSTRAINT "platform_admins_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."platform_settings"
    ADD CONSTRAINT "platform_settings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."poll_options"
    ADD CONSTRAINT "poll_options_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."poll_participants"
    ADD CONSTRAINT "poll_participants_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."poll_participants"
    ADD CONSTRAINT "poll_participants_poll_id_person_id_key" UNIQUE ("poll_id", "person_id");



ALTER TABLE ONLY "public"."polls"
    ADD CONSTRAINT "polls_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."position_assignments"
    ADD CONSTRAINT "position_assignments_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."positions"
    ADD CONSTRAINT "positions_org_id_slug_key" UNIQUE ("group_id", "slug");



ALTER TABLE ONLY "public"."positions"
    ADD CONSTRAINT "positions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."profile_change_requests"
    ADD CONSTRAINT "profile_change_requests_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."prospect_feedback"
    ADD CONSTRAINT "prospect_feedback_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."prospects"
    ADD CONSTRAINT "prospects_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."reimbursement_line_allocations"
    ADD CONSTRAINT "reimbursement_line_allocation_reimbursement_id_line_item_id_key" UNIQUE ("reimbursement_id", "line_item_id");



ALTER TABLE ONLY "public"."reimbursement_line_allocations"
    ADD CONSTRAINT "reimbursement_line_allocations_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."reimbursements"
    ADD CONSTRAINT "reimbursements_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."requirement_assignments"
    ADD CONSTRAINT "requirement_assignments_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."requirement_assignments"
    ADD CONSTRAINT "requirement_assignments_requirement_id_person_id_key" UNIQUE ("requirement_id", "person_id");



ALTER TABLE ONLY "public"."requirement_progress_entries"
    ADD CONSTRAINT "requirement_progress_entries_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."requirements"
    ADD CONSTRAINT "requirements_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."room_assignments"
    ADD CONSTRAINT "room_assignments_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."room_assignments"
    ADD CONSTRAINT "room_assignments_room_id_member_id_term_id_key" UNIQUE ("room_id", "member_id", "term_id");



ALTER TABLE ONLY "public"."rooms"
    ADD CONSTRAINT "rooms_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."status_definitions"
    ADD CONSTRAINT "status_definitions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."subgroup_members"
    ADD CONSTRAINT "subgroup_members_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."subgroup_members"
    ADD CONSTRAINT "subgroup_members_subgroup_id_person_id_key" UNIQUE ("subgroup_id", "person_id");



ALTER TABLE ONLY "public"."subgroups"
    ADD CONSTRAINT "subgroups_org_id_slug_key" UNIQUE ("group_id", "slug");



ALTER TABLE ONLY "public"."subgroups"
    ADD CONSTRAINT "subgroups_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."system_position_roles"
    ADD CONSTRAINT "system_position_roles_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."system_position_roles"
    ADD CONSTRAINT "system_position_roles_slug_key" UNIQUE ("slug");



ALTER TABLE ONLY "public"."term_definitions"
    ADD CONSTRAINT "term_definitions_org_id_slug_key" UNIQUE ("group_id", "slug");



ALTER TABLE ONLY "public"."term_definitions"
    ADD CONSTRAINT "term_definitions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."terms"
    ADD CONSTRAINT "terms_org_id_definition_id_year_key" UNIQUE ("group_id", "definition_id", "year");



ALTER TABLE ONLY "public"."terms"
    ADD CONSTRAINT "terms_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."universities"
    ADD CONSTRAINT "universities_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."votes"
    ADD CONSTRAINT "votes_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."votes"
    ADD CONSTRAINT "votes_poll_id_person_id_key" UNIQUE ("poll_id", "person_id");



CREATE INDEX "data_change_log_group_idx" ON "public"."data_change_log" USING "btree" ("group_id");



CREATE INDEX "data_change_log_record_idx" ON "public"."data_change_log" USING "btree" ("table_name", "record_id");



CREATE INDEX "idx_budget_line_items_proposal" ON "public"."budget_line_items" USING "btree" ("proposal_id");



CREATE UNIQUE INDEX "idx_budget_proposals_general" ON "public"."budget_proposals" USING "btree" ("budget_id") WHERE (("position_id" IS NULL) AND ("subgroup_id" IS NULL));



CREATE UNIQUE INDEX "idx_budget_proposals_position" ON "public"."budget_proposals" USING "btree" ("budget_id", "position_id") WHERE ("position_id" IS NOT NULL);



CREATE UNIQUE INDEX "idx_budget_proposals_subgroup" ON "public"."budget_proposals" USING "btree" ("budget_id", "subgroup_id") WHERE ("subgroup_id" IS NOT NULL);



CREATE INDEX "idx_budgets_approver_group" ON "public"."budgets" USING "btree" ("approver_group_id");



CREATE INDEX "idx_budgets_group_term" ON "public"."budgets" USING "btree" ("group_id", "term_id");



CREATE INDEX "idx_change_requests_group_status" ON "public"."profile_change_requests" USING "btree" ("group_id", "status");



CREATE INDEX "idx_change_requests_person" ON "public"."profile_change_requests" USING "btree" ("person_id");



CREATE INDEX "idx_claim_tokens_person" ON "public"."claim_tokens" USING "btree" ("person_id");



CREATE INDEX "idx_claim_tokens_token" ON "public"."claim_tokens" USING "btree" ("token");



CREATE INDEX "idx_comments_group" ON "public"."comments" USING "btree" ("group_id", "created_at" DESC);



CREATE INDEX "idx_comments_parent" ON "public"."comments" USING "btree" ("parent_comment_id") WHERE ("parent_comment_id" IS NOT NULL);



CREATE INDEX "idx_comments_resource" ON "public"."comments" USING "btree" ("resource_type", "resource_id", "created_at" DESC);



CREATE INDEX "idx_comments_unresolved" ON "public"."comments" USING "btree" ("group_id", "resource_type") WHERE ("resolved_at" IS NULL);



CREATE INDEX "idx_crl_assignment" ON "public"."comment_requirement_links" USING "btree" ("requirement_assignment_id");



CREATE INDEX "idx_crl_comment" ON "public"."comment_requirement_links" USING "btree" ("comment_id");



CREATE INDEX "idx_data_change_log_changed_at" ON "public"."data_change_log" USING "btree" ("changed_at");



CREATE INDEX "idx_document_packages_context" ON "public"."document_packages" USING "btree" ("group_id", "facility_id", "term_id") WHERE ("facility_id" IS NOT NULL);



CREATE INDEX "idx_document_packages_group" ON "public"."document_packages" USING "btree" ("group_id");



CREATE INDEX "idx_document_signatures_signer" ON "public"."document_signatures" USING "btree" ("signer_person_id");



CREATE INDEX "idx_documents_group" ON "public"."documents" USING "btree" ("group_id", "status", "created_at" DESC);



CREATE INDEX "idx_documents_parent" ON "public"."documents" USING "btree" ("parent_document_id") WHERE ("parent_document_id" IS NOT NULL);



CREATE INDEX "idx_documents_term" ON "public"."documents" USING "btree" ("term_id") WHERE ("term_id" IS NOT NULL);



CREATE INDEX "idx_event_prospect_attendance_prospect" ON "public"."event_prospect_attendance" USING "btree" ("prospect_id");



CREATE INDEX "idx_events_group_term" ON "public"."events" USING "btree" ("group_id", "term_id");



CREATE INDEX "idx_events_starts_at" ON "public"."events" USING "btree" ("starts_at");



CREATE INDEX "idx_group_memberships_group" ON "public"."group_memberships" USING "btree" ("group_id");



CREATE INDEX "idx_housing_point_adjustments_person" ON "public"."housing_point_adjustments" USING "btree" ("group_id", "person_id");



CREATE INDEX "idx_issues_assigned" ON "public"."issues" USING "btree" ("assigned_to");



CREATE INDEX "idx_issues_escalated" ON "public"."issues" USING "btree" ("escalated_to_group_id");



CREATE INDEX "idx_issues_group_status" ON "public"."issues" USING "btree" ("group_id", "status");



CREATE INDEX "idx_notifications_group_key" ON "public"."notifications" USING "btree" ("person_id", "group_key");



CREATE INDEX "idx_notifications_person" ON "public"."notifications" USING "btree" ("person_id", "read_at");



CREATE UNIQUE INDEX "idx_persons_auth_user_id" ON "public"."persons" USING "btree" ("auth_user_id") WHERE ("auth_user_id" IS NOT NULL);



CREATE INDEX "idx_poll_options_poll" ON "public"."poll_options" USING "btree" ("poll_id");



CREATE INDEX "idx_poll_participants_person" ON "public"."poll_participants" USING "btree" ("person_id");



CREATE INDEX "idx_poll_participants_poll" ON "public"."poll_participants" USING "btree" ("poll_id");



CREATE INDEX "idx_poll_participants_token" ON "public"."poll_participants" USING "btree" ("invitation_token");



CREATE INDEX "idx_polls_group" ON "public"."polls" USING "btree" ("group_id");



CREATE INDEX "idx_position_assignments_group_term" ON "public"."position_assignments" USING "btree" ("group_id", "term_id");



CREATE INDEX "idx_position_assignments_person" ON "public"."position_assignments" USING "btree" ("person_id");



CREATE INDEX "idx_progress_entries_assignment" ON "public"."requirement_progress_entries" USING "btree" ("assignment_id");



CREATE INDEX "idx_prospect_feedback_prospect" ON "public"."prospect_feedback" USING "btree" ("prospect_id");



CREATE INDEX "idx_prospects_group_term" ON "public"."prospects" USING "btree" ("group_id", "term_id");



CREATE UNIQUE INDEX "idx_prospects_group_term_email" ON "public"."prospects" USING "btree" ("group_id", "term_id", "lower"("email")) WHERE ("email" IS NOT NULL);



CREATE INDEX "idx_reimbursements_group" ON "public"."reimbursements" USING "btree" ("group_id", "status");



CREATE INDEX "idx_reimbursements_proposal" ON "public"."reimbursements" USING "btree" ("proposal_id");



CREATE INDEX "idx_reimbursements_submitter" ON "public"."reimbursements" USING "btree" ("submitted_by");



CREATE INDEX "idx_requirement_assignments_person" ON "public"."requirement_assignments" USING "btree" ("person_id");



CREATE INDEX "idx_requirements_group_term" ON "public"."requirements" USING "btree" ("group_id", "term_id");



CREATE INDEX "idx_subgroup_members_person" ON "public"."subgroup_members" USING "btree" ("person_id");



CREATE INDEX "idx_subgroup_members_subgroup" ON "public"."subgroup_members" USING "btree" ("subgroup_id");



CREATE INDEX "idx_votes_person" ON "public"."votes" USING "btree" ("person_id");



CREATE INDEX "idx_votes_poll" ON "public"."votes" USING "btree" ("poll_id");



CREATE UNIQUE INDEX "org_memberships_active_role_idx" ON "public"."group_memberships" USING "btree" ("person_id", "group_id", "role_type_id") WHERE ("ended_at" IS NULL);



CREATE UNIQUE INDEX "organizations_code_idx" ON "public"."organizations" USING "btree" ("code");



CREATE UNIQUE INDEX "organizations_slug_idx" ON "public"."organizations" USING "btree" ("slug");



CREATE UNIQUE INDEX "parent_organizations_slug_idx" ON "public"."parent_organizations" USING "btree" ("slug");



CREATE UNIQUE INDEX "person_addresses_one_open_per_kind" ON "public"."person_addresses" USING "btree" ("person_id", "kind") WHERE ("ended_on" IS NULL);



CREATE INDEX "person_addresses_person_id_idx" ON "public"."person_addresses" USING "btree" ("person_id");



CREATE INDEX "reimbursement_line_allocations_line_item_idx" ON "public"."reimbursement_line_allocations" USING "btree" ("line_item_id");



CREATE UNIQUE INDEX "status_definitions_org_slug_idx" ON "public"."status_definitions" USING "btree" (COALESCE("group_id", '00000000-0000-0000-0000-000000000000'::"uuid"), "slug");



CREATE UNIQUE INDEX "universities_email_domain_unique" ON "public"."universities" USING "btree" ("lower"("email_domain")) WHERE ("email_domain" IS NOT NULL);



CREATE UNIQUE INDEX "universities_name_unique" ON "public"."universities" USING "btree" ("lower"("btrim"("name")));



CREATE OR REPLACE TRIGGER "budget_line_items_audit" AFTER DELETE OR UPDATE ON "public"."budget_line_items" FOR EACH ROW EXECUTE FUNCTION "public"."log_data_change"();



CREATE OR REPLACE TRIGGER "budget_proposals_audit" AFTER DELETE OR UPDATE ON "public"."budget_proposals" FOR EACH ROW EXECUTE FUNCTION "public"."log_data_change"();



CREATE OR REPLACE TRIGGER "budgets_audit" AFTER DELETE OR UPDATE ON "public"."budgets" FOR EACH ROW EXECUTE FUNCTION "public"."log_data_change"();



CREATE OR REPLACE TRIGGER "budgets_enforce_transition" BEFORE UPDATE ON "public"."budgets" FOR EACH ROW EXECUTE FUNCTION "public"."enforce_budget_transition"();



CREATE OR REPLACE TRIGGER "document_packages_audit" AFTER DELETE OR UPDATE ON "public"."document_packages" FOR EACH ROW EXECUTE FUNCTION "public"."log_data_change"();



CREATE OR REPLACE TRIGGER "document_packages_lifecycle" BEFORE INSERT OR UPDATE ON "public"."document_packages" FOR EACH ROW EXECUTE FUNCTION "public"."enforce_package_lifecycle"();



CREATE OR REPLACE TRIGGER "document_signatures_audit" AFTER DELETE OR UPDATE ON "public"."document_signatures" FOR EACH ROW EXECUTE FUNCTION "public"."log_data_change"();



CREATE OR REPLACE TRIGGER "document_signatures_lifecycle" BEFORE UPDATE ON "public"."document_signatures" FOR EACH ROW EXECUTE FUNCTION "public"."enforce_signature_lifecycle"();



CREATE OR REPLACE TRIGGER "documents_lock_signed" BEFORE UPDATE ON "public"."documents" FOR EACH ROW EXECUTE FUNCTION "public"."lock_signed_document"();



CREATE OR REPLACE TRIGGER "event_prospect_attendance_audit" AFTER DELETE OR UPDATE ON "public"."event_prospect_attendance" FOR EACH ROW EXECUTE FUNCTION "public"."log_data_change"();



CREATE OR REPLACE TRIGGER "events_audit" AFTER DELETE OR UPDATE ON "public"."events" FOR EACH ROW EXECUTE FUNCTION "public"."log_data_change"();



CREATE OR REPLACE TRIGGER "group_memberships_guard" BEFORE INSERT OR UPDATE ON "public"."group_memberships" FOR EACH ROW EXECUTE FUNCTION "public"."guard_group_membership_write"();



CREATE OR REPLACE TRIGGER "group_relationships_guard" BEFORE INSERT OR UPDATE ON "public"."group_relationships" FOR EACH ROW EXECUTE FUNCTION "public"."guard_group_relationship_write"();



CREATE OR REPLACE TRIGGER "groups_guard" BEFORE UPDATE ON "public"."groups" FOR EACH ROW EXECUTE FUNCTION "public"."guard_group_write"();



CREATE OR REPLACE TRIGGER "housing_lotteries_activate" AFTER UPDATE OF "status" ON "public"."housing_lotteries" FOR EACH ROW WHEN ((("new"."status" = 'active'::"text") AND ("old"."status" IS DISTINCT FROM 'active'::"text"))) EXECUTE FUNCTION "public"."stamp_first_lottery_turn"();



CREATE OR REPLACE TRIGGER "housing_lotteries_audit" AFTER DELETE OR UPDATE ON "public"."housing_lotteries" FOR EACH ROW EXECUTE FUNCTION "public"."log_data_change"();



CREATE OR REPLACE TRIGGER "housing_lotteries_binding" BEFORE INSERT OR UPDATE OF "facility_id", "group_id" ON "public"."housing_lotteries" FOR EACH ROW EXECUTE FUNCTION "public"."enforce_lottery_binding"();



CREATE OR REPLACE TRIGGER "housing_lottery_entrants_audit" AFTER DELETE OR UPDATE ON "public"."housing_lottery_entrants" FOR EACH ROW EXECUTE FUNCTION "public"."log_data_change"();



CREATE OR REPLACE TRIGGER "housing_lottery_entrants_lifecycle" BEFORE INSERT OR DELETE OR UPDATE ON "public"."housing_lottery_entrants" FOR EACH ROW EXECUTE FUNCTION "public"."enforce_lottery_entrant_lifecycle"();



CREATE OR REPLACE TRIGGER "housing_lottery_picks_after" AFTER INSERT ON "public"."housing_lottery_picks" FOR EACH ROW EXECUTE FUNCTION "public"."apply_lottery_pick"();



CREATE OR REPLACE TRIGGER "housing_lottery_picks_before" BEFORE INSERT ON "public"."housing_lottery_picks" FOR EACH ROW EXECUTE FUNCTION "public"."enforce_lottery_pick"();



CREATE OR REPLACE TRIGGER "housing_point_adjustments_audit" AFTER DELETE OR UPDATE ON "public"."housing_point_adjustments" FOR EACH ROW EXECUTE FUNCTION "public"."log_data_change"();



CREATE OR REPLACE TRIGGER "issues_audit" AFTER DELETE OR UPDATE ON "public"."issues" FOR EACH ROW EXECUTE FUNCTION "public"."log_data_change"();



CREATE OR REPLACE TRIGGER "issues_integrity" BEFORE INSERT OR UPDATE ON "public"."issues" FOR EACH ROW EXECUTE FUNCTION "public"."enforce_issue_integrity"();



CREATE OR REPLACE TRIGGER "organizations_set_code" BEFORE INSERT OR UPDATE OF "code" ON "public"."organizations" FOR EACH ROW EXECUTE FUNCTION "public"."organizations_set_code"();



CREATE OR REPLACE TRIGGER "person_addresses_guard" BEFORE UPDATE ON "public"."person_addresses" FOR EACH ROW EXECUTE FUNCTION "public"."guard_person_address_write"();



CREATE OR REPLACE TRIGGER "persons_guard" BEFORE UPDATE ON "public"."persons" FOR EACH ROW EXECUTE FUNCTION "public"."guard_person_write"();



CREATE OR REPLACE TRIGGER "platform_admins_audit" AFTER DELETE OR UPDATE ON "public"."platform_admins" FOR EACH ROW EXECUTE FUNCTION "public"."log_data_change"();



CREATE OR REPLACE TRIGGER "platform_admins_grant_audit" AFTER INSERT ON "public"."platform_admins" FOR EACH ROW EXECUTE FUNCTION "public"."log_platform_admin_grant"();



CREATE OR REPLACE TRIGGER "platform_admins_last_guard" BEFORE DELETE ON "public"."platform_admins" FOR EACH ROW EXECUTE FUNCTION "public"."prevent_last_platform_admin"();



CREATE OR REPLACE TRIGGER "platform_settings_audit" AFTER DELETE OR UPDATE ON "public"."platform_settings" FOR EACH ROW EXECUTE FUNCTION "public"."log_platform_settings_change"();



CREATE OR REPLACE TRIGGER "position_assignments_audit" AFTER DELETE OR UPDATE ON "public"."position_assignments" FOR EACH ROW EXECUTE FUNCTION "public"."log_data_change"();



CREATE OR REPLACE TRIGGER "prospects_audit" AFTER DELETE OR UPDATE ON "public"."prospects" FOR EACH ROW EXECUTE FUNCTION "public"."log_data_change"();



CREATE OR REPLACE TRIGGER "reimbursements_audit" AFTER DELETE OR UPDATE ON "public"."reimbursements" FOR EACH ROW EXECUTE FUNCTION "public"."log_data_change"();



CREATE OR REPLACE TRIGGER "reimbursements_enforce_transition" BEFORE UPDATE ON "public"."reimbursements" FOR EACH ROW EXECUTE FUNCTION "public"."enforce_reimbursement_transition"();



CREATE OR REPLACE TRIGGER "requirement_assignments_audit" AFTER DELETE OR UPDATE ON "public"."requirement_assignments" FOR EACH ROW EXECUTE FUNCTION "public"."log_data_change"();



CREATE OR REPLACE TRIGGER "requirement_assignments_guard" BEFORE UPDATE ON "public"."requirement_assignments" FOR EACH ROW EXECUTE FUNCTION "public"."guard_requirement_assignment_write"();



CREATE OR REPLACE TRIGGER "requirement_progress_entries_audit" AFTER DELETE OR UPDATE ON "public"."requirement_progress_entries" FOR EACH ROW EXECUTE FUNCTION "public"."log_data_change"();



CREATE OR REPLACE TRIGGER "requirement_progress_entries_guard" BEFORE INSERT ON "public"."requirement_progress_entries" FOR EACH ROW EXECUTE FUNCTION "public"."guard_requirement_progress_entry_insert"();



CREATE OR REPLACE TRIGGER "requirements_audit" AFTER DELETE OR UPDATE ON "public"."requirements" FOR EACH ROW EXECUTE FUNCTION "public"."log_data_change"();



CREATE OR REPLACE TRIGGER "room_assignments_audit" AFTER DELETE OR UPDATE ON "public"."room_assignments" FOR EACH ROW EXECUTE FUNCTION "public"."log_data_change"();



CREATE OR REPLACE TRIGGER "rooms_audit" AFTER DELETE OR UPDATE ON "public"."rooms" FOR EACH ROW EXECUTE FUNCTION "public"."log_data_change"();



CREATE OR REPLACE TRIGGER "trg_comments_author_content" BEFORE UPDATE ON "public"."comments" FOR EACH ROW EXECUTE FUNCTION "public"."enforce_comment_author_on_content_update"();



CREATE OR REPLACE TRIGGER "trg_comments_validate_parent" BEFORE INSERT OR UPDATE ON "public"."comments" FOR EACH ROW EXECUTE FUNCTION "public"."validate_comment_parent_resource"();



CREATE OR REPLACE TRIGGER "trg_documents_updated_at" BEFORE UPDATE ON "public"."documents" FOR EACH ROW EXECUTE FUNCTION "public"."update_documents_updated_at"();



CREATE OR REPLACE TRIGGER "trg_enforce_vote" BEFORE INSERT ON "public"."votes" FOR EACH ROW EXECUTE FUNCTION "public"."enforce_vote_person_id"();



CREATE OR REPLACE TRIGGER "universities_audit" AFTER DELETE OR UPDATE ON "public"."universities" FOR EACH ROW EXECUTE FUNCTION "public"."log_data_change"();



ALTER TABLE ONLY "public"."budget_line_items"
    ADD CONSTRAINT "budget_line_items_proposal_id_fkey" FOREIGN KEY ("proposal_id") REFERENCES "public"."budget_proposals"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."budget_proposals"
    ADD CONSTRAINT "budget_proposals_budget_id_fkey" FOREIGN KEY ("budget_id") REFERENCES "public"."budgets"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."budget_proposals"
    ADD CONSTRAINT "budget_proposals_position_id_fkey" FOREIGN KEY ("position_id") REFERENCES "public"."positions"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."budget_proposals"
    ADD CONSTRAINT "budget_proposals_subgroup_id_fkey" FOREIGN KEY ("subgroup_id") REFERENCES "public"."subgroups"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."budget_proposals"
    ADD CONSTRAINT "budget_proposals_submitted_by_fkey" FOREIGN KEY ("submitted_by") REFERENCES "public"."persons"("id");



ALTER TABLE ONLY "public"."budgets"
    ADD CONSTRAINT "budgets_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "public"."persons"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."budgets"
    ADD CONSTRAINT "budgets_approver_group_id_fkey" FOREIGN KEY ("approver_group_id") REFERENCES "public"."groups"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."budgets"
    ADD CONSTRAINT "budgets_approver_position_id_fkey" FOREIGN KEY ("approver_position_id") REFERENCES "public"."positions"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."budgets"
    ADD CONSTRAINT "budgets_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."persons"("id");



ALTER TABLE ONLY "public"."budgets"
    ADD CONSTRAINT "budgets_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."budgets"
    ADD CONSTRAINT "budgets_poll_id_fkey" FOREIGN KEY ("poll_id") REFERENCES "public"."polls"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."budgets"
    ADD CONSTRAINT "budgets_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id");



ALTER TABLE ONLY "public"."claim_tokens"
    ADD CONSTRAINT "claim_tokens_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."persons"("id");



ALTER TABLE ONLY "public"."claim_tokens"
    ADD CONSTRAINT "claim_tokens_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."claim_tokens"
    ADD CONSTRAINT "claim_tokens_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "public"."persons"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."comment_requirement_links"
    ADD CONSTRAINT "comment_requirement_links_comment_id_fkey" FOREIGN KEY ("comment_id") REFERENCES "public"."comments"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."comment_requirement_links"
    ADD CONSTRAINT "comment_requirement_links_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."persons"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."comment_requirement_links"
    ADD CONSTRAINT "comment_requirement_links_requirement_assignment_id_fkey" FOREIGN KEY ("requirement_assignment_id") REFERENCES "public"."requirement_assignments"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."comments"
    ADD CONSTRAINT "comments_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."persons"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."comments"
    ADD CONSTRAINT "comments_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."comments"
    ADD CONSTRAINT "comments_parent_comment_id_fkey" FOREIGN KEY ("parent_comment_id") REFERENCES "public"."comments"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."comments"
    ADD CONSTRAINT "comments_resolved_by_fkey" FOREIGN KEY ("resolved_by") REFERENCES "public"."persons"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."data_change_log"
    ADD CONSTRAINT "data_change_log_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id");



ALTER TABLE ONLY "public"."document_packages"
    ADD CONSTRAINT "document_packages_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."persons"("id");



ALTER TABLE ONLY "public"."document_packages"
    ADD CONSTRAINT "document_packages_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id");



ALTER TABLE ONLY "public"."document_packages"
    ADD CONSTRAINT "document_packages_facility_id_fkey" FOREIGN KEY ("facility_id") REFERENCES "public"."facilities"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."document_packages"
    ADD CONSTRAINT "document_packages_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id");



ALTER TABLE ONLY "public"."document_packages"
    ADD CONSTRAINT "document_packages_sealed_by_fkey" FOREIGN KEY ("sealed_by") REFERENCES "public"."persons"("id");



ALTER TABLE ONLY "public"."document_packages"
    ADD CONSTRAINT "document_packages_superseded_by_fkey" FOREIGN KEY ("superseded_by") REFERENCES "public"."document_packages"("id");



ALTER TABLE ONLY "public"."document_packages"
    ADD CONSTRAINT "document_packages_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."document_signatures"
    ADD CONSTRAINT "document_signatures_package_id_fkey" FOREIGN KEY ("package_id") REFERENCES "public"."document_packages"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."document_signatures"
    ADD CONSTRAINT "document_signatures_signer_person_id_fkey" FOREIGN KEY ("signer_person_id") REFERENCES "public"."persons"("id");



ALTER TABLE ONLY "public"."documents"
    ADD CONSTRAINT "documents_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "public"."persons"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."documents"
    ADD CONSTRAINT "documents_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."persons"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."documents"
    ADD CONSTRAINT "documents_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."documents"
    ADD CONSTRAINT "documents_parent_document_id_fkey" FOREIGN KEY ("parent_document_id") REFERENCES "public"."documents"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."documents"
    ADD CONSTRAINT "documents_poll_id_fkey" FOREIGN KEY ("poll_id") REFERENCES "public"."polls"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."documents"
    ADD CONSTRAINT "documents_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."event_prospect_attendance"
    ADD CONSTRAINT "event_prospect_attendance_checked_in_by_fkey" FOREIGN KEY ("checked_in_by") REFERENCES "public"."persons"("id");



ALTER TABLE ONLY "public"."event_prospect_attendance"
    ADD CONSTRAINT "event_prospect_attendance_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."event_prospect_attendance"
    ADD CONSTRAINT "event_prospect_attendance_prospect_id_fkey" FOREIGN KEY ("prospect_id") REFERENCES "public"."prospects"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."events"
    ADD CONSTRAINT "events_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "public"."event_categories"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."events"
    ADD CONSTRAINT "events_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."persons"("id");



ALTER TABLE ONLY "public"."events"
    ADD CONSTRAINT "events_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."events"
    ADD CONSTRAINT "events_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."facilities"
    ADD CONSTRAINT "facilities_managed_by_group_id_fkey" FOREIGN KEY ("managed_by_group_id") REFERENCES "public"."groups"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."facilities"
    ADD CONSTRAINT "facilities_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id");



ALTER TABLE ONLY "public"."group_memberships"
    ADD CONSTRAINT "group_memberships_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id");



ALTER TABLE ONLY "public"."group_relationships"
    ADD CONSTRAINT "group_relationships_child_group_id_fkey" FOREIGN KEY ("child_group_id") REFERENCES "public"."groups"("id");



ALTER TABLE ONLY "public"."group_relationships"
    ADD CONSTRAINT "group_relationships_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."persons"("id");



ALTER TABLE ONLY "public"."group_relationships"
    ADD CONSTRAINT "group_relationships_parent_group_id_fkey" FOREIGN KEY ("parent_group_id") REFERENCES "public"."groups"("id");



ALTER TABLE ONLY "public"."group_relationships"
    ADD CONSTRAINT "group_relationships_relationship_type_id_fkey" FOREIGN KEY ("relationship_type_id") REFERENCES "public"."org_relationship_types"("id");



ALTER TABLE ONLY "public"."groups"
    ADD CONSTRAINT "groups_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id");



ALTER TABLE ONLY "public"."housing_lotteries"
    ADD CONSTRAINT "housing_lotteries_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."persons"("id");



ALTER TABLE ONLY "public"."housing_lotteries"
    ADD CONSTRAINT "housing_lotteries_facility_id_fkey" FOREIGN KEY ("facility_id") REFERENCES "public"."facilities"("id");



ALTER TABLE ONLY "public"."housing_lotteries"
    ADD CONSTRAINT "housing_lotteries_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."housing_lotteries"
    ADD CONSTRAINT "housing_lotteries_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id");



ALTER TABLE ONLY "public"."housing_lottery_entrants"
    ADD CONSTRAINT "housing_lottery_entrants_lottery_id_fkey" FOREIGN KEY ("lottery_id") REFERENCES "public"."housing_lotteries"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."housing_lottery_entrants"
    ADD CONSTRAINT "housing_lottery_entrants_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "public"."persons"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."housing_lottery_picks"
    ADD CONSTRAINT "housing_lottery_picks_entrant_id_fkey" FOREIGN KEY ("entrant_id") REFERENCES "public"."housing_lottery_entrants"("id");



ALTER TABLE ONLY "public"."housing_lottery_picks"
    ADD CONSTRAINT "housing_lottery_picks_lottery_id_fkey" FOREIGN KEY ("lottery_id") REFERENCES "public"."housing_lotteries"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."housing_lottery_picks"
    ADD CONSTRAINT "housing_lottery_picks_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "public"."rooms"("id");



ALTER TABLE ONLY "public"."housing_point_adjustments"
    ADD CONSTRAINT "housing_point_adjustments_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."housing_point_adjustments"
    ADD CONSTRAINT "housing_point_adjustments_logged_by_fkey" FOREIGN KEY ("logged_by") REFERENCES "public"."persons"("id");



ALTER TABLE ONLY "public"."housing_point_adjustments"
    ADD CONSTRAINT "housing_point_adjustments_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "public"."persons"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."housing_point_adjustments"
    ADD CONSTRAINT "housing_point_adjustments_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."issues"
    ADD CONSTRAINT "issues_assigned_to_fkey" FOREIGN KEY ("assigned_to") REFERENCES "public"."persons"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."issues"
    ADD CONSTRAINT "issues_escalated_by_fkey" FOREIGN KEY ("escalated_by") REFERENCES "public"."persons"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."issues"
    ADD CONSTRAINT "issues_escalated_to_group_id_fkey" FOREIGN KEY ("escalated_to_group_id") REFERENCES "public"."groups"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."issues"
    ADD CONSTRAINT "issues_facility_id_fkey" FOREIGN KEY ("facility_id") REFERENCES "public"."facilities"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."issues"
    ADD CONSTRAINT "issues_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."issues"
    ADD CONSTRAINT "issues_reported_by_fkey" FOREIGN KEY ("reported_by") REFERENCES "public"."persons"("id");



ALTER TABLE ONLY "public"."issues"
    ADD CONSTRAINT "issues_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "public"."rooms"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."national_org_templates"
    ADD CONSTRAINT "national_org_templates_national_org_id_fkey" FOREIGN KEY ("parent_organization_id") REFERENCES "public"."parent_organizations"("id");



ALTER TABLE ONLY "public"."parent_organizations"
    ADD CONSTRAINT "national_organizations_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "public"."persons"("id");



ALTER TABLE ONLY "public"."parent_organizations"
    ADD CONSTRAINT "national_organizations_submitted_by_fkey" FOREIGN KEY ("submitted_by") REFERENCES "public"."persons"("id");



ALTER TABLE ONLY "public"."notification_preferences"
    ADD CONSTRAINT "notification_preferences_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "public"."persons"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."notifications"
    ADD CONSTRAINT "notifications_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."notifications"
    ADD CONSTRAINT "notifications_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "public"."persons"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."group_memberships"
    ADD CONSTRAINT "org_memberships_affiliation_type_id_fkey" FOREIGN KEY ("role_type_id") REFERENCES "public"."role_types"("id");



ALTER TABLE ONLY "public"."group_memberships"
    ADD CONSTRAINT "org_memberships_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "public"."persons"("id");



ALTER TABLE ONLY "public"."group_memberships"
    ADD CONSTRAINT "org_memberships_status_id_fkey" FOREIGN KEY ("status_id") REFERENCES "public"."status_definitions"("id");



ALTER TABLE ONLY "public"."organization_admins"
    ADD CONSTRAINT "organization_admins_granted_by_fkey" FOREIGN KEY ("granted_by") REFERENCES "public"."persons"("id");



ALTER TABLE ONLY "public"."organization_admins"
    ADD CONSTRAINT "organization_admins_org_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id");



ALTER TABLE ONLY "public"."organization_admins"
    ADD CONSTRAINT "organization_admins_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "public"."persons"("id");



ALTER TABLE ONLY "public"."organizations"
    ADD CONSTRAINT "organizations_university_id_fkey" FOREIGN KEY ("university_id") REFERENCES "public"."universities"("id");



ALTER TABLE ONLY "public"."organizations"
    ADD CONSTRAINT "orgs_parent_organization_id_fkey" FOREIGN KEY ("parent_organization_id") REFERENCES "public"."parent_organizations"("id");



ALTER TABLE ONLY "public"."person_addresses"
    ADD CONSTRAINT "person_addresses_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "public"."persons"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."person_sensitive_details"
    ADD CONSTRAINT "person_sensitive_details_emergency_contact_person_id_fkey" FOREIGN KEY ("emergency_contact_person_id") REFERENCES "public"."persons"("id");



ALTER TABLE ONLY "public"."person_sensitive_details"
    ADD CONSTRAINT "person_sensitive_details_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "public"."persons"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."persons"
    ADD CONSTRAINT "persons_big_id_fkey" FOREIGN KEY ("big_id") REFERENCES "public"."persons"("id");



ALTER TABLE ONLY "public"."platform_admins"
    ADD CONSTRAINT "platform_admins_id_fkey" FOREIGN KEY ("id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."poll_options"
    ADD CONSTRAINT "poll_options_poll_id_fkey" FOREIGN KEY ("poll_id") REFERENCES "public"."polls"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."poll_participants"
    ADD CONSTRAINT "poll_participants_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "public"."persons"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."poll_participants"
    ADD CONSTRAINT "poll_participants_poll_id_fkey" FOREIGN KEY ("poll_id") REFERENCES "public"."polls"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."polls"
    ADD CONSTRAINT "polls_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."persons"("id");



ALTER TABLE ONLY "public"."polls"
    ADD CONSTRAINT "polls_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."polls"
    ADD CONSTRAINT "polls_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."polls"
    ADD CONSTRAINT "polls_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."position_assignments"
    ADD CONSTRAINT "position_assignments_assigned_by_fkey" FOREIGN KEY ("assigned_by") REFERENCES "public"."persons"("id");



ALTER TABLE ONLY "public"."position_assignments"
    ADD CONSTRAINT "position_assignments_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "public"."persons"("id");



ALTER TABLE ONLY "public"."position_assignments"
    ADD CONSTRAINT "position_assignments_position_id_fkey" FOREIGN KEY ("position_id") REFERENCES "public"."positions"("id");



ALTER TABLE ONLY "public"."position_assignments"
    ADD CONSTRAINT "position_assignments_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id");



ALTER TABLE ONLY "public"."positions"
    ADD CONSTRAINT "positions_system_role_id_fkey" FOREIGN KEY ("system_role_id") REFERENCES "public"."system_position_roles"("id");



ALTER TABLE ONLY "public"."profile_change_requests"
    ADD CONSTRAINT "profile_change_requests_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."profile_change_requests"
    ADD CONSTRAINT "profile_change_requests_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "public"."persons"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."profile_change_requests"
    ADD CONSTRAINT "profile_change_requests_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "public"."persons"("id");



ALTER TABLE ONLY "public"."prospect_feedback"
    ADD CONSTRAINT "prospect_feedback_author_person_id_fkey" FOREIGN KEY ("author_person_id") REFERENCES "public"."persons"("id");



ALTER TABLE ONLY "public"."prospect_feedback"
    ADD CONSTRAINT "prospect_feedback_prospect_id_fkey" FOREIGN KEY ("prospect_id") REFERENCES "public"."prospects"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."prospects"
    ADD CONSTRAINT "prospects_added_by_fkey" FOREIGN KEY ("added_by") REFERENCES "public"."persons"("id");



ALTER TABLE ONLY "public"."prospects"
    ADD CONSTRAINT "prospects_converted_person_id_fkey" FOREIGN KEY ("converted_person_id") REFERENCES "public"."persons"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."prospects"
    ADD CONSTRAINT "prospects_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."prospects"
    ADD CONSTRAINT "prospects_poll_id_fkey" FOREIGN KEY ("poll_id") REFERENCES "public"."polls"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."prospects"
    ADD CONSTRAINT "prospects_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id");



ALTER TABLE ONLY "public"."reimbursement_line_allocations"
    ADD CONSTRAINT "reimbursement_line_allocations_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."persons"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."reimbursement_line_allocations"
    ADD CONSTRAINT "reimbursement_line_allocations_line_item_id_fkey" FOREIGN KEY ("line_item_id") REFERENCES "public"."budget_line_items"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."reimbursement_line_allocations"
    ADD CONSTRAINT "reimbursement_line_allocations_reimbursement_id_fkey" FOREIGN KEY ("reimbursement_id") REFERENCES "public"."reimbursements"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."reimbursements"
    ADD CONSTRAINT "reimbursements_applied_progress_entry_id_fkey" FOREIGN KEY ("applied_progress_entry_id") REFERENCES "public"."requirement_progress_entries"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."reimbursements"
    ADD CONSTRAINT "reimbursements_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "public"."persons"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."reimbursements"
    ADD CONSTRAINT "reimbursements_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."reimbursements"
    ADD CONSTRAINT "reimbursements_line_item_id_fkey" FOREIGN KEY ("line_item_id") REFERENCES "public"."budget_line_items"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."reimbursements"
    ADD CONSTRAINT "reimbursements_proposal_id_fkey" FOREIGN KEY ("proposal_id") REFERENCES "public"."budget_proposals"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."reimbursements"
    ADD CONSTRAINT "reimbursements_resolved_by_fkey" FOREIGN KEY ("resolved_by") REFERENCES "public"."persons"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."reimbursements"
    ADD CONSTRAINT "reimbursements_submitted_by_fkey" FOREIGN KEY ("submitted_by") REFERENCES "public"."persons"("id");



ALTER TABLE ONLY "public"."reimbursements"
    ADD CONSTRAINT "reimbursements_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."requirement_assignments"
    ADD CONSTRAINT "requirement_assignments_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "public"."persons"("id");



ALTER TABLE ONLY "public"."requirement_assignments"
    ADD CONSTRAINT "requirement_assignments_requirement_id_fkey" FOREIGN KEY ("requirement_id") REFERENCES "public"."requirements"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."requirement_assignments"
    ADD CONSTRAINT "requirement_assignments_verified_by_fkey" FOREIGN KEY ("verified_by") REFERENCES "public"."persons"("id");



ALTER TABLE ONLY "public"."requirement_progress_entries"
    ADD CONSTRAINT "requirement_progress_entries_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "public"."persons"("id");



ALTER TABLE ONLY "public"."requirement_progress_entries"
    ADD CONSTRAINT "requirement_progress_entries_assignment_id_fkey" FOREIGN KEY ("assignment_id") REFERENCES "public"."requirement_assignments"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."requirement_progress_entries"
    ADD CONSTRAINT "requirement_progress_entries_logged_by_fkey" FOREIGN KEY ("logged_by") REFERENCES "public"."persons"("id");



ALTER TABLE ONLY "public"."requirements"
    ADD CONSTRAINT "requirements_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."persons"("id");



ALTER TABLE ONLY "public"."requirements"
    ADD CONSTRAINT "requirements_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id");



ALTER TABLE ONLY "public"."requirements"
    ADD CONSTRAINT "requirements_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id");



ALTER TABLE ONLY "public"."room_assignments"
    ADD CONSTRAINT "room_assignments_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "public"."persons"("id");



ALTER TABLE ONLY "public"."room_assignments"
    ADD CONSTRAINT "room_assignments_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "public"."rooms"("id");



ALTER TABLE ONLY "public"."room_assignments"
    ADD CONSTRAINT "room_assignments_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id");



ALTER TABLE ONLY "public"."rooms"
    ADD CONSTRAINT "rooms_facility_id_fkey" FOREIGN KEY ("facility_id") REFERENCES "public"."facilities"("id");



ALTER TABLE ONLY "public"."subgroup_members"
    ADD CONSTRAINT "subgroup_members_appointed_by_fkey" FOREIGN KEY ("appointed_by") REFERENCES "public"."persons"("id");



ALTER TABLE ONLY "public"."subgroup_members"
    ADD CONSTRAINT "subgroup_members_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "public"."persons"("id");



ALTER TABLE ONLY "public"."subgroup_members"
    ADD CONSTRAINT "subgroup_members_subgroup_id_fkey" FOREIGN KEY ("subgroup_id") REFERENCES "public"."subgroups"("id");



ALTER TABLE ONLY "public"."subgroups"
    ADD CONSTRAINT "subgroups_head_position_id_fkey" FOREIGN KEY ("head_position_id") REFERENCES "public"."positions"("id");



ALTER TABLE ONLY "public"."terms"
    ADD CONSTRAINT "terms_definition_id_fkey" FOREIGN KEY ("definition_id") REFERENCES "public"."term_definitions"("id");



ALTER TABLE ONLY "public"."votes"
    ADD CONSTRAINT "votes_cast_by_person_id_fkey" FOREIGN KEY ("cast_by_person_id") REFERENCES "public"."persons"("id");



ALTER TABLE ONLY "public"."votes"
    ADD CONSTRAINT "votes_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "public"."persons"("id");



ALTER TABLE ONLY "public"."votes"
    ADD CONSTRAINT "votes_poll_id_fkey" FOREIGN KEY ("poll_id") REFERENCES "public"."polls"("id") ON DELETE CASCADE;



ALTER TABLE "public"."budget_line_items" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "budget_line_items_delete" ON "public"."budget_line_items" FOR DELETE USING (("proposal_id" IN ( SELECT "p"."id"
   FROM ("public"."budget_proposals" "p"
     JOIN "public"."budgets" "b" ON (("b"."id" = "p"."budget_id")))
  WHERE ((("b"."group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('treasurer'::"text") AS "get_my_module_admin_group_ids")) AND ("b"."status" = ANY (ARRAY['drafting'::"text", 'in_review'::"text"]))) OR (("p"."position_id" IN ( SELECT "public"."get_my_position_ids"() AS "get_my_position_ids")) AND ("p"."status" = ANY (ARRAY['draft'::"text", 'returned'::"text"])) AND ("b"."status" = 'drafting'::"text"))))));



CREATE POLICY "budget_line_items_insert" ON "public"."budget_line_items" FOR INSERT WITH CHECK (("proposal_id" IN ( SELECT "p"."id"
   FROM ("public"."budget_proposals" "p"
     JOIN "public"."budgets" "b" ON (("b"."id" = "p"."budget_id")))
  WHERE ((("b"."group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('treasurer'::"text") AS "get_my_module_admin_group_ids")) AND ("b"."status" = ANY (ARRAY['drafting'::"text", 'in_review'::"text"]))) OR (("p"."position_id" IN ( SELECT "public"."get_my_position_ids"() AS "get_my_position_ids")) AND ("p"."status" = ANY (ARRAY['draft'::"text", 'returned'::"text"])) AND ("b"."status" = 'drafting'::"text"))))));



CREATE POLICY "budget_line_items_select" ON "public"."budget_line_items" FOR SELECT USING (("proposal_id" IN ( SELECT "p"."id"
   FROM ("public"."budget_proposals" "p"
     JOIN "public"."budgets" "b" ON (("b"."id" = "p"."budget_id")))
  WHERE (("b"."group_id" IN ( SELECT "public"."get_my_group_ids"() AS "get_my_group_ids")) OR ("b"."approver_group_id" IN ( SELECT "public"."get_my_group_ids"() AS "get_my_group_ids"))))));



CREATE POLICY "budget_line_items_update" ON "public"."budget_line_items" FOR UPDATE USING (("proposal_id" IN ( SELECT "p"."id"
   FROM ("public"."budget_proposals" "p"
     JOIN "public"."budgets" "b" ON (("b"."id" = "p"."budget_id")))
  WHERE ((("b"."group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('treasurer'::"text") AS "get_my_module_admin_group_ids")) AND ("b"."status" = ANY (ARRAY['drafting'::"text", 'in_review'::"text"]))) OR (("p"."position_id" IN ( SELECT "public"."get_my_position_ids"() AS "get_my_position_ids")) AND ("p"."status" = ANY (ARRAY['draft'::"text", 'returned'::"text"])) AND ("b"."status" = 'drafting'::"text")))))) WITH CHECK (("proposal_id" IN ( SELECT "p"."id"
   FROM ("public"."budget_proposals" "p"
     JOIN "public"."budgets" "b" ON (("b"."id" = "p"."budget_id")))
  WHERE ((("b"."group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('treasurer'::"text") AS "get_my_module_admin_group_ids")) AND ("b"."status" = ANY (ARRAY['drafting'::"text", 'in_review'::"text"]))) OR (("p"."position_id" IN ( SELECT "public"."get_my_position_ids"() AS "get_my_position_ids")) AND ("p"."status" = ANY (ARRAY['draft'::"text", 'returned'::"text"])) AND ("b"."status" = 'drafting'::"text"))))));



ALTER TABLE "public"."budget_proposals" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "budget_proposals_delete" ON "public"."budget_proposals" FOR DELETE USING (("budget_id" IN ( SELECT "budgets"."id"
   FROM "public"."budgets"
  WHERE (("budgets"."group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('treasurer'::"text") AS "get_my_module_admin_group_ids")) AND ("budgets"."status" = ANY (ARRAY['drafting'::"text", 'in_review'::"text"]))))));



CREATE POLICY "budget_proposals_insert" ON "public"."budget_proposals" FOR INSERT WITH CHECK ((("budget_id" IN ( SELECT "budgets"."id"
   FROM "public"."budgets"
  WHERE (("budgets"."group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('treasurer'::"text") AS "get_my_module_admin_group_ids")) AND ("budgets"."status" = 'drafting'::"text")))) OR (("position_id" IN ( SELECT "public"."get_my_position_ids"() AS "get_my_position_ids")) AND ("submitted_by" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id")) AND (EXISTS ( SELECT 1
   FROM ("public"."budgets" "b"
     JOIN "public"."positions" "pos" ON (("pos"."id" = "budget_proposals"."position_id")))
  WHERE (("b"."id" = "budget_proposals"."budget_id") AND ("b"."status" = 'drafting'::"text") AND ("pos"."group_id" = "b"."group_id")))))));



CREATE POLICY "budget_proposals_select" ON "public"."budget_proposals" FOR SELECT USING (("budget_id" IN ( SELECT "budgets"."id"
   FROM "public"."budgets"
  WHERE (("budgets"."group_id" IN ( SELECT "public"."get_my_group_ids"() AS "get_my_group_ids")) OR ("budgets"."approver_group_id" IN ( SELECT "public"."get_my_group_ids"() AS "get_my_group_ids"))))));



CREATE POLICY "budget_proposals_update" ON "public"."budget_proposals" FOR UPDATE USING ((("budget_id" IN ( SELECT "budgets"."id"
   FROM "public"."budgets"
  WHERE (("budgets"."group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('treasurer'::"text") AS "get_my_module_admin_group_ids")) AND ("budgets"."status" = ANY (ARRAY['drafting'::"text", 'in_review'::"text"]))))) OR (("position_id" IN ( SELECT "public"."get_my_position_ids"() AS "get_my_position_ids")) AND ("status" = ANY (ARRAY['draft'::"text", 'returned'::"text"])) AND ("budget_id" IN ( SELECT "budgets"."id"
   FROM "public"."budgets"
  WHERE ("budgets"."status" = 'drafting'::"text")))))) WITH CHECK ((("budget_id" IN ( SELECT "budgets"."id"
   FROM "public"."budgets"
  WHERE (("budgets"."group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('treasurer'::"text") AS "get_my_module_admin_group_ids")) AND ("budgets"."status" = ANY (ARRAY['drafting'::"text", 'in_review'::"text"]))))) OR (("position_id" IN ( SELECT "public"."get_my_position_ids"() AS "get_my_position_ids")) AND ("status" = ANY (ARRAY['draft'::"text", 'submitted'::"text"])) AND ("budget_id" IN ( SELECT "budgets"."id"
   FROM "public"."budgets"
  WHERE ("budgets"."status" = 'drafting'::"text"))))));



ALTER TABLE "public"."budgets" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "budgets_delete" ON "public"."budgets" FOR DELETE USING (("group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('treasurer'::"text") AS "get_my_module_admin_group_ids")));



CREATE POLICY "budgets_insert" ON "public"."budgets" FOR INSERT WITH CHECK ((("group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('treasurer'::"text") AS "get_my_module_admin_group_ids")) AND ("created_by" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id"))));



CREATE POLICY "budgets_select" ON "public"."budgets" FOR SELECT USING ((("group_id" IN ( SELECT "public"."get_my_group_ids"() AS "get_my_group_ids")) OR ("approver_group_id" IN ( SELECT "public"."get_my_group_ids"() AS "get_my_group_ids"))));



CREATE POLICY "budgets_update" ON "public"."budgets" FOR UPDATE USING ((("group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('treasurer'::"text") AS "get_my_module_admin_group_ids")) OR (COALESCE("approver_group_id", "group_id") IN ( SELECT "public"."get_my_module_admin_group_ids"('treasurer'::"text") AS "get_my_module_admin_group_ids"))));



CREATE POLICY "change_requests_admin_select" ON "public"."profile_change_requests" FOR SELECT TO "authenticated" USING (("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")));



CREATE POLICY "change_requests_admin_update" ON "public"."profile_change_requests" FOR UPDATE TO "authenticated" USING (("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")));



CREATE POLICY "change_requests_insert" ON "public"."profile_change_requests" FOR INSERT TO "authenticated" WITH CHECK (("person_id" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id")));



CREATE POLICY "change_requests_own_select" ON "public"."profile_change_requests" FOR SELECT TO "authenticated" USING (("person_id" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id")));



ALTER TABLE "public"."claim_tokens" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "claim_tokens_admin_select" ON "public"."claim_tokens" FOR SELECT TO "authenticated" USING (("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")));



ALTER TABLE "public"."comment_requirement_links" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."comments" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "comments_delete" ON "public"."comments" FOR DELETE TO "authenticated" USING (("created_by" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id")));



CREATE POLICY "comments_insert" ON "public"."comments" FOR INSERT TO "authenticated" WITH CHECK ((("created_by" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id")) AND "public"."can_write_comments"("resource_type", "resource_id")));



CREATE POLICY "comments_select" ON "public"."comments" FOR SELECT TO "authenticated" USING ("public"."can_read_comments"("resource_type", "resource_id"));



CREATE POLICY "comments_update" ON "public"."comments" FOR UPDATE TO "authenticated" USING ("public"."can_read_comments"("resource_type", "resource_id")) WITH CHECK ("public"."can_read_comments"("resource_type", "resource_id"));



CREATE POLICY "crl_delete" ON "public"."comment_requirement_links" FOR DELETE TO "authenticated" USING (("created_by" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id")));



CREATE POLICY "crl_insert" ON "public"."comment_requirement_links" FOR INSERT TO "authenticated" WITH CHECK ((("created_by" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id")) AND (EXISTS ( SELECT 1
   FROM "public"."comments" "c"
  WHERE (("c"."id" = "comment_requirement_links"."comment_id") AND ("c"."group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")))))));



CREATE POLICY "crl_select" ON "public"."comment_requirement_links" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."comments" "c"
  WHERE (("c"."id" = "comment_requirement_links"."comment_id") AND "public"."can_read_comments"("c"."resource_type", "c"."resource_id")))));



ALTER TABLE "public"."data_change_log" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "data_change_log_select" ON "public"."data_change_log" FOR SELECT USING (("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")));



ALTER TABLE "public"."document_packages" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "document_packages_delete" ON "public"."document_packages" FOR DELETE USING ((("group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('house_manager'::"text") AS "get_my_module_admin_group_ids")) AND ("signing_status" = 'draft'::"text")));



CREATE POLICY "document_packages_insert" ON "public"."document_packages" FOR INSERT WITH CHECK (("group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('house_manager'::"text") AS "get_my_module_admin_group_ids")));



CREATE POLICY "document_packages_oversight_select" ON "public"."document_packages" FOR SELECT USING (("group_id" IN ( SELECT "public"."get_my_overseen_group_ids"('can_view_housing'::"text") AS "get_my_overseen_group_ids")));



CREATE POLICY "document_packages_select" ON "public"."document_packages" FOR SELECT USING (("group_id" IN ( SELECT "public"."get_my_group_ids"() AS "get_my_group_ids")));



CREATE POLICY "document_packages_update" ON "public"."document_packages" FOR UPDATE USING (("group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('house_manager'::"text") AS "get_my_module_admin_group_ids")));



ALTER TABLE "public"."document_signatures" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "document_signatures_admin_update" ON "public"."document_signatures" FOR UPDATE USING (("package_id" IN ( SELECT "document_packages"."id"
   FROM "public"."document_packages"
  WHERE ("document_packages"."group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('house_manager'::"text") AS "get_my_module_admin_group_ids")))));



CREATE POLICY "document_signatures_delete" ON "public"."document_signatures" FOR DELETE USING (("package_id" IN ( SELECT "document_packages"."id"
   FROM "public"."document_packages"
  WHERE (("document_packages"."group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('house_manager'::"text") AS "get_my_module_admin_group_ids")) AND ("document_packages"."signing_status" = 'draft'::"text")))));



CREATE POLICY "document_signatures_insert" ON "public"."document_signatures" FOR INSERT WITH CHECK (("package_id" IN ( SELECT "document_packages"."id"
   FROM "public"."document_packages"
  WHERE (("document_packages"."group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('house_manager'::"text") AS "get_my_module_admin_group_ids")) AND ("document_packages"."signing_status" = 'draft'::"text")))));



CREATE POLICY "document_signatures_oversight_select" ON "public"."document_signatures" FOR SELECT USING (("package_id" IN ( SELECT "document_packages"."id"
   FROM "public"."document_packages"
  WHERE ("document_packages"."group_id" IN ( SELECT "public"."get_my_overseen_group_ids"('can_view_housing'::"text") AS "get_my_overseen_group_ids")))));



CREATE POLICY "document_signatures_select" ON "public"."document_signatures" FOR SELECT USING (("package_id" IN ( SELECT "document_packages"."id"
   FROM "public"."document_packages"
  WHERE ("document_packages"."group_id" IN ( SELECT "public"."get_my_group_ids"() AS "get_my_group_ids")))));



CREATE POLICY "document_signatures_update" ON "public"."document_signatures" FOR UPDATE USING ((("signer_person_id" = "public"."get_my_person_id"()) AND ("package_id" IN ( SELECT "document_packages"."id"
   FROM "public"."document_packages"
  WHERE ("document_packages"."signing_status" = 'pending_signatures'::"text")))));



ALTER TABLE "public"."documents" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "documents_delete" ON "public"."documents" FOR DELETE TO "authenticated" USING (("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")));



CREATE POLICY "documents_insert" ON "public"."documents" FOR INSERT WITH CHECK ((("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")) OR (("kind" = 'contract'::"text") AND ("group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('house_manager'::"text") AS "get_my_module_admin_group_ids")))));



CREATE POLICY "documents_oversight_select" ON "public"."documents" FOR SELECT USING (((("kind" = 'contract'::"text") AND ("group_id" IN ( SELECT "public"."get_my_overseen_group_ids"('can_view_housing'::"text") AS "get_my_overseen_group_ids"))) OR (("kind" <> 'contract'::"text") AND ("group_id" IN ( SELECT "public"."get_my_overseen_group_ids"('can_view_documents'::"text") AS "get_my_overseen_group_ids")))));



CREATE POLICY "documents_select" ON "public"."documents" FOR SELECT USING ((("group_id" IN ( SELECT "public"."get_my_group_ids"() AS "get_my_group_ids")) AND (("kind" <> 'contract'::"text") OR ("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")) OR ("group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('house_manager'::"text") AS "get_my_module_admin_group_ids")) OR "public"."is_document_signing_party"("id"))));



CREATE POLICY "documents_update" ON "public"."documents" FOR UPDATE TO "authenticated" USING (("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids"))) WITH CHECK (("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")));



ALTER TABLE "public"."event_categories" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "event_categories_select" ON "public"."event_categories" FOR SELECT USING ((("group_id" IS NULL) OR ("group_id" IN ( SELECT "public"."get_my_org_ids"() AS "get_my_org_ids"))));



ALTER TABLE "public"."event_prospect_attendance" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "event_prospect_attendance_delete" ON "public"."event_prospect_attendance" FOR DELETE USING (("event_id" IN ( SELECT "events"."id"
   FROM "public"."events"
  WHERE ("events"."group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('rush'::"text") AS "get_my_module_admin_group_ids")))));



CREATE POLICY "event_prospect_attendance_insert" ON "public"."event_prospect_attendance" FOR INSERT WITH CHECK ((("checked_in_by" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id")) AND ("event_id" IN ( SELECT "events"."id"
   FROM "public"."events"
  WHERE ("events"."group_id" IN ( SELECT "public"."get_my_group_ids"() AS "get_my_group_ids"))))));



CREATE POLICY "event_prospect_attendance_select" ON "public"."event_prospect_attendance" FOR SELECT USING (("event_id" IN ( SELECT "events"."id"
   FROM "public"."events"
  WHERE ("events"."group_id" IN ( SELECT "public"."get_my_group_ids"() AS "get_my_group_ids")))));



ALTER TABLE "public"."events" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "events_delete" ON "public"."events" FOR DELETE USING ((("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")) OR (("kind" = 'recruitment'::"text") AND ("group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('rush'::"text") AS "get_my_module_admin_group_ids")))));



CREATE POLICY "events_insert" ON "public"."events" FOR INSERT WITH CHECK ((("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")) OR (("kind" = 'recruitment'::"text") AND ("group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('rush'::"text") AS "get_my_module_admin_group_ids")))));



CREATE POLICY "events_select" ON "public"."events" FOR SELECT USING (("group_id" IN ( SELECT "public"."get_my_group_ids"() AS "get_my_group_ids")));



CREATE POLICY "events_update" ON "public"."events" FOR UPDATE USING ((("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")) OR (("kind" = 'recruitment'::"text") AND ("group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('rush'::"text") AS "get_my_module_admin_group_ids")))));



ALTER TABLE "public"."facilities" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "facilities_select" ON "public"."facilities" FOR SELECT USING (("organization_id" IN ( SELECT "public"."get_my_organization_ids"() AS "get_my_organization_ids")));



CREATE POLICY "facilities_update" ON "public"."facilities" FOR UPDATE USING (("managed_by_group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('house_manager'::"text") AS "get_my_module_admin_group_ids")));



ALTER TABLE "public"."group_memberships" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "group_memberships_insert" ON "public"."group_memberships" FOR INSERT WITH CHECK (("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")));



CREATE POLICY "group_memberships_oversight_select" ON "public"."group_memberships" FOR SELECT USING ((("group_id" IN ( SELECT "public"."get_my_overseen_group_ids"('can_view_members'::"text") AS "get_my_overseen_group_ids")) OR (("ended_at" IS NULL) AND ("group_id" IN ( SELECT "public"."get_my_overseen_group_ids"('can_view_alumni'::"text") AS "get_my_overseen_group_ids")) AND ("status_id" IN ( SELECT "status_definitions"."id"
   FROM "public"."status_definitions"
  WHERE ("status_definitions"."slug" = 'alumni_brother'::"text"))))));



CREATE POLICY "group_memberships_update" ON "public"."group_memberships" FOR UPDATE USING (("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids"))) WITH CHECK (("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")));



ALTER TABLE "public"."group_relationships" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "group_relationships_delete" ON "public"."group_relationships" FOR DELETE USING ("public"."is_relationship_superuser"("child_group_id"));



CREATE POLICY "group_relationships_insert" ON "public"."group_relationships" FOR INSERT WITH CHECK ("public"."is_relationship_superuser"("child_group_id"));



CREATE POLICY "group_relationships_platform_admin_select" ON "public"."group_relationships" FOR SELECT USING ("public"."is_platform_admin"());



CREATE POLICY "group_relationships_select" ON "public"."group_relationships" FOR SELECT USING ((("parent_group_id" IN ( SELECT "public"."get_my_group_ids"() AS "get_my_group_ids")) OR ("child_group_id" IN ( SELECT "public"."get_my_group_ids"() AS "get_my_group_ids"))));



CREATE POLICY "group_relationships_update" ON "public"."group_relationships" FOR UPDATE USING ((("parent_group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")) OR "public"."is_relationship_superuser"("child_group_id"))) WITH CHECK ((("parent_group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")) OR "public"."is_relationship_superuser"("child_group_id")));



ALTER TABLE "public"."groups" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "groups_delete" ON "public"."groups" FOR DELETE USING ("public"."is_platform_admin"());



CREATE POLICY "groups_insert" ON "public"."groups" FOR INSERT WITH CHECK ("public"."is_platform_admin"());



CREATE POLICY "groups_oversight_select" ON "public"."groups" FOR SELECT USING (("id" IN ( SELECT "public"."get_my_overseen_group_ids"() AS "get_my_overseen_group_ids")));



CREATE POLICY "groups_platform_admin_select" ON "public"."groups" FOR SELECT USING ("public"."is_platform_admin"());



CREATE POLICY "groups_select" ON "public"."groups" FOR SELECT USING (("id" IN ( SELECT "public"."get_my_group_ids"() AS "get_my_group_ids")));



CREATE POLICY "groups_update" ON "public"."groups" FOR UPDATE USING ((("id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")) OR "public"."is_platform_admin"())) WITH CHECK ((("id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")) OR "public"."is_platform_admin"()));



ALTER TABLE "public"."housing_lotteries" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "housing_lotteries_delete" ON "public"."housing_lotteries" FOR DELETE USING (("group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('house_manager'::"text") AS "get_my_module_admin_group_ids")));



CREATE POLICY "housing_lotteries_insert" ON "public"."housing_lotteries" FOR INSERT WITH CHECK ((("group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('house_manager'::"text") AS "get_my_module_admin_group_ids")) AND ("created_by" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id"))));



CREATE POLICY "housing_lotteries_select" ON "public"."housing_lotteries" FOR SELECT USING (("group_id" IN ( SELECT "public"."get_my_group_ids"() AS "get_my_group_ids")));



CREATE POLICY "housing_lotteries_update" ON "public"."housing_lotteries" FOR UPDATE USING (("group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('house_manager'::"text") AS "get_my_module_admin_group_ids")));



ALTER TABLE "public"."housing_lottery_entrants" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "housing_lottery_entrants_delete" ON "public"."housing_lottery_entrants" FOR DELETE USING (("lottery_id" IN ( SELECT "housing_lotteries"."id"
   FROM "public"."housing_lotteries"
  WHERE ("housing_lotteries"."group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('house_manager'::"text") AS "get_my_module_admin_group_ids")))));



CREATE POLICY "housing_lottery_entrants_insert" ON "public"."housing_lottery_entrants" FOR INSERT WITH CHECK (("lottery_id" IN ( SELECT "housing_lotteries"."id"
   FROM "public"."housing_lotteries"
  WHERE ("housing_lotteries"."group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('house_manager'::"text") AS "get_my_module_admin_group_ids")))));



CREATE POLICY "housing_lottery_entrants_select" ON "public"."housing_lottery_entrants" FOR SELECT USING (("lottery_id" IN ( SELECT "housing_lotteries"."id"
   FROM "public"."housing_lotteries"
  WHERE ("housing_lotteries"."group_id" IN ( SELECT "public"."get_my_group_ids"() AS "get_my_group_ids")))));



CREATE POLICY "housing_lottery_entrants_update" ON "public"."housing_lottery_entrants" FOR UPDATE USING (("lottery_id" IN ( SELECT "housing_lotteries"."id"
   FROM "public"."housing_lotteries"
  WHERE ("housing_lotteries"."group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('house_manager'::"text") AS "get_my_module_admin_group_ids")))));



ALTER TABLE "public"."housing_lottery_picks" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "housing_lottery_picks_insert" ON "public"."housing_lottery_picks" FOR INSERT WITH CHECK ((EXISTS ( SELECT 1
   FROM ("public"."housing_lottery_entrants" "e"
     JOIN "public"."housing_lotteries" "l" ON (("l"."id" = "e"."lottery_id")))
  WHERE (("e"."id" = "housing_lottery_picks"."entrant_id") AND ("e"."lottery_id" = "housing_lottery_picks"."lottery_id") AND ("l"."status" = 'active'::"text") AND ("e"."status" = ANY (ARRAY['eligible'::"text", 'skipped'::"text"])) AND ((("e"."person_id" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id")) AND "public"."lottery_turn_open"("e"."id")) OR ("l"."group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('house_manager'::"text") AS "get_my_module_admin_group_ids")))))));



CREATE POLICY "housing_lottery_picks_select" ON "public"."housing_lottery_picks" FOR SELECT USING (("lottery_id" IN ( SELECT "housing_lotteries"."id"
   FROM "public"."housing_lotteries"
  WHERE ("housing_lotteries"."group_id" IN ( SELECT "public"."get_my_group_ids"() AS "get_my_group_ids")))));



ALTER TABLE "public"."housing_point_adjustments" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "housing_point_adjustments_delete" ON "public"."housing_point_adjustments" FOR DELETE USING (("group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('house_manager'::"text") AS "get_my_module_admin_group_ids")));



CREATE POLICY "housing_point_adjustments_insert" ON "public"."housing_point_adjustments" FOR INSERT WITH CHECK ((("group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('house_manager'::"text") AS "get_my_module_admin_group_ids")) AND ("logged_by" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id"))));



CREATE POLICY "housing_point_adjustments_select" ON "public"."housing_point_adjustments" FOR SELECT USING (("group_id" IN ( SELECT "public"."get_my_group_ids"() AS "get_my_group_ids")));



CREATE POLICY "housing_point_adjustments_update" ON "public"."housing_point_adjustments" FOR UPDATE USING (("group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('house_manager'::"text") AS "get_my_module_admin_group_ids")));



ALTER TABLE "public"."issues" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "issues_delete" ON "public"."issues" FOR DELETE USING (("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")));



CREATE POLICY "issues_insert" ON "public"."issues" FOR INSERT WITH CHECK ((("reported_by" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id")) AND ("group_id" IN ( SELECT "public"."get_my_group_ids"() AS "get_my_group_ids"))));



CREATE POLICY "issues_select" ON "public"."issues" FOR SELECT USING ((("group_id" IN ( SELECT "public"."get_my_group_ids"() AS "get_my_group_ids")) OR ("escalated_to_group_id" IN ( SELECT "public"."get_my_group_ids"() AS "get_my_group_ids"))));



CREATE POLICY "issues_update" ON "public"."issues" FOR UPDATE USING ((("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")) OR ("escalated_to_group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")) OR ("group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('house_manager'::"text") AS "get_my_module_admin_group_ids")) OR ("escalated_to_group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('house_manager'::"text") AS "get_my_module_admin_group_ids"))));



ALTER TABLE "public"."national_org_templates" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."notification_preferences" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "notification_preferences_insert" ON "public"."notification_preferences" FOR INSERT WITH CHECK (("person_id" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id")));



CREATE POLICY "notification_preferences_select" ON "public"."notification_preferences" FOR SELECT USING (("person_id" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id")));



CREATE POLICY "notification_preferences_update" ON "public"."notification_preferences" FOR UPDATE USING (("person_id" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id")));



ALTER TABLE "public"."notifications" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "notifications_insert" ON "public"."notifications" FOR INSERT WITH CHECK ((("group_id" IN ( SELECT "public"."get_my_group_ids"() AS "get_my_group_ids")) AND "public"."is_person_in_group"("person_id", "group_id")));



CREATE POLICY "notifications_select" ON "public"."notifications" FOR SELECT USING (("person_id" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id")));



CREATE POLICY "notifications_update" ON "public"."notifications" FOR UPDATE USING (("person_id" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id")));



CREATE POLICY "org_memberships_select" ON "public"."group_memberships" FOR SELECT USING (("group_id" IN ( SELECT "public"."get_my_org_ids"() AS "get_my_org_ids")));



ALTER TABLE "public"."org_relationship_types" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "org_relationship_types_admin_all" ON "public"."org_relationship_types" USING ((EXISTS ( SELECT 1
   FROM "public"."platform_admins"
  WHERE ("platform_admins"."id" = ( SELECT "auth"."uid"() AS "uid")))));



CREATE POLICY "org_relationship_types_select" ON "public"."org_relationship_types" FOR SELECT USING (("auth"."uid"() IS NOT NULL));



ALTER TABLE "public"."organization_admins" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "organization_admins_delete" ON "public"."organization_admins" FOR DELETE USING ((("organization_id" IN ( SELECT "organization_admins_1"."organization_id"
   FROM "public"."organization_admins" "organization_admins_1"
  WHERE ("organization_admins_1"."person_id" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id")))) OR (EXISTS ( SELECT 1
   FROM "public"."platform_admins"
  WHERE ("platform_admins"."id" = ( SELECT "auth"."uid"() AS "uid"))))));



CREATE POLICY "organization_admins_insert" ON "public"."organization_admins" FOR INSERT WITH CHECK ((("organization_id" IN ( SELECT "organization_admins_1"."organization_id"
   FROM "public"."organization_admins" "organization_admins_1"
  WHERE ("organization_admins_1"."person_id" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id")))) OR (EXISTS ( SELECT 1
   FROM "public"."platform_admins"
  WHERE ("platform_admins"."id" = ( SELECT "auth"."uid"() AS "uid"))))));



CREATE POLICY "organization_admins_select" ON "public"."organization_admins" FOR SELECT USING (("organization_id" IN ( SELECT "public"."get_my_organization_ids"() AS "get_my_organization_ids")));



CREATE POLICY "organization_admins_update" ON "public"."organization_admins" FOR UPDATE USING ((("organization_id" IN ( SELECT "organization_admins_1"."organization_id"
   FROM "public"."organization_admins" "organization_admins_1"
  WHERE ("organization_admins_1"."person_id" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id")))) OR (EXISTS ( SELECT 1
   FROM "public"."platform_admins"
  WHERE ("platform_admins"."id" = ( SELECT "auth"."uid"() AS "uid"))))));



ALTER TABLE "public"."organizations" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "organizations_admin_all" ON "public"."organizations" USING ((EXISTS ( SELECT 1
   FROM "public"."platform_admins"
  WHERE ("platform_admins"."id" = ( SELECT "auth"."uid"() AS "uid")))));



CREATE POLICY "organizations_platform_admin_select" ON "public"."organizations" FOR SELECT USING ("public"."is_platform_admin"());



CREATE POLICY "organizations_select" ON "public"."organizations" FOR SELECT USING ((("id" IN ( SELECT "g"."organization_id"
   FROM "public"."groups" "g"
  WHERE ("g"."id" IN ( SELECT "public"."get_my_group_ids"() AS "get_my_group_ids")))) OR (EXISTS ( SELECT 1
   FROM "public"."platform_admins"
  WHERE ("platform_admins"."id" = ( SELECT "auth"."uid"() AS "uid"))))));



CREATE POLICY "parent_org_templates_select" ON "public"."national_org_templates" FOR SELECT USING (("auth"."uid"() IS NOT NULL));



ALTER TABLE "public"."parent_organizations" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "parent_organizations_insert" ON "public"."parent_organizations" FOR INSERT WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."platform_admins"
  WHERE ("platform_admins"."id" = "auth"."uid"()))));



CREATE POLICY "parent_organizations_select" ON "public"."parent_organizations" FOR SELECT USING (("auth"."uid"() IS NOT NULL));



CREATE POLICY "parent_organizations_update" ON "public"."parent_organizations" FOR UPDATE USING ((EXISTS ( SELECT 1
   FROM "public"."platform_admins"
  WHERE ("platform_admins"."id" = ( SELECT "auth"."uid"() AS "uid")))));



ALTER TABLE "public"."person_addresses" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "person_addresses_delete" ON "public"."person_addresses" FOR DELETE USING ("public"."can_admin_view_person"("person_id"));



CREATE POLICY "person_addresses_insert" ON "public"."person_addresses" FOR INSERT WITH CHECK ((("person_id" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id")) OR "public"."can_admin_view_person"("person_id")));



CREATE POLICY "person_addresses_select" ON "public"."person_addresses" FOR SELECT USING ((("person_id" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id")) OR "public"."can_admin_view_person"("person_id")));



CREATE POLICY "person_addresses_update" ON "public"."person_addresses" FOR UPDATE USING ((("person_id" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id")) OR "public"."can_admin_view_person"("person_id"))) WITH CHECK ((("person_id" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id")) OR "public"."can_admin_view_person"("person_id")));



ALTER TABLE "public"."person_sensitive_details" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "person_sensitive_details_delete" ON "public"."person_sensitive_details" FOR DELETE USING ("public"."can_admin_view_person"("person_id"));



CREATE POLICY "person_sensitive_details_insert" ON "public"."person_sensitive_details" FOR INSERT WITH CHECK ((("person_id" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id")) OR "public"."can_admin_view_person"("person_id")));



CREATE POLICY "person_sensitive_details_select" ON "public"."person_sensitive_details" FOR SELECT USING ((("person_id" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id")) OR "public"."can_admin_view_person"("person_id")));



CREATE POLICY "person_sensitive_details_update" ON "public"."person_sensitive_details" FOR UPDATE USING ((("person_id" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id")) OR "public"."can_admin_view_person"("person_id")));



ALTER TABLE "public"."persons" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "persons_oversight_select" ON "public"."persons" FOR SELECT USING (("id" IN ( SELECT "public"."get_my_overseen_person_ids"() AS "get_my_overseen_person_ids")));



CREATE POLICY "persons_select" ON "public"."persons" FOR SELECT USING ((("id" IN ( SELECT "gm2"."person_id"
   FROM ("public"."group_memberships" "gm1"
     JOIN "public"."group_memberships" "gm2" ON (("gm2"."group_id" = "gm1"."group_id")))
  WHERE (("gm1"."person_id" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id")) AND ("gm1"."ended_at" IS NULL)))) OR ("id" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id"))));



CREATE POLICY "persons_update" ON "public"."persons" FOR UPDATE USING ((("id" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id")) OR "public"."can_admin_view_person"("id"))) WITH CHECK ((("id" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id")) OR "public"."can_admin_view_person"("id")));



ALTER TABLE "public"."platform_admins" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "platform_admins_delete" ON "public"."platform_admins" FOR DELETE TO "authenticated" USING ("public"."is_platform_admin"());



CREATE POLICY "platform_admins_insert" ON "public"."platform_admins" FOR INSERT TO "authenticated" WITH CHECK ("public"."is_platform_admin"());



CREATE POLICY "platform_admins_select" ON "public"."platform_admins" FOR SELECT TO "authenticated" USING ((("id" = ( SELECT "auth"."uid"() AS "uid")) OR "public"."is_platform_admin"()));



ALTER TABLE "public"."platform_settings" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "platform_settings_insert" ON "public"."platform_settings" FOR INSERT WITH CHECK ("public"."is_platform_admin"());



CREATE POLICY "platform_settings_select" ON "public"."platform_settings" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "platform_settings_update" ON "public"."platform_settings" FOR UPDATE USING ("public"."is_platform_admin"()) WITH CHECK ("public"."is_platform_admin"());



ALTER TABLE "public"."poll_options" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "poll_options_insert" ON "public"."poll_options" FOR INSERT WITH CHECK (("poll_id" IN ( SELECT "polls"."id"
   FROM "public"."polls"
  WHERE ("polls"."group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")))));



CREATE POLICY "poll_options_select" ON "public"."poll_options" FOR SELECT USING (("poll_id" IN ( SELECT "polls"."id"
   FROM "public"."polls"
  WHERE ("polls"."group_id" IN ( SELECT "public"."get_my_group_ids"() AS "get_my_group_ids")))));



ALTER TABLE "public"."poll_participants" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "poll_participants_delete" ON "public"."poll_participants" FOR DELETE USING (("poll_id" IN ( SELECT "polls"."id"
   FROM "public"."polls"
  WHERE ("polls"."group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")))));



CREATE POLICY "poll_participants_insert" ON "public"."poll_participants" FOR INSERT WITH CHECK (("poll_id" IN ( SELECT "polls"."id"
   FROM "public"."polls"
  WHERE ("polls"."group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")))));



CREATE POLICY "poll_participants_select" ON "public"."poll_participants" FOR SELECT USING ((("person_id" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id")) OR ("poll_id" IN ( SELECT "polls"."id"
   FROM "public"."polls"
  WHERE ("polls"."group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids"))))));



ALTER TABLE "public"."polls" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "polls_delete" ON "public"."polls" FOR DELETE USING (("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")));



CREATE POLICY "polls_insert" ON "public"."polls" FOR INSERT WITH CHECK (("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")));



CREATE POLICY "polls_select" ON "public"."polls" FOR SELECT USING (("group_id" IN ( SELECT "public"."get_my_group_ids"() AS "get_my_group_ids")));



CREATE POLICY "polls_update" ON "public"."polls" FOR UPDATE USING (("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")));



ALTER TABLE "public"."position_assignments" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "position_assignments_delete" ON "public"."position_assignments" FOR DELETE USING (("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")));



CREATE POLICY "position_assignments_insert" ON "public"."position_assignments" FOR INSERT WITH CHECK (("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")));



CREATE POLICY "position_assignments_oversight_select" ON "public"."position_assignments" FOR SELECT USING (("group_id" IN ( SELECT "public"."get_my_overseen_group_ids"('can_view_leadership'::"text") AS "get_my_overseen_group_ids")));



CREATE POLICY "position_assignments_select" ON "public"."position_assignments" FOR SELECT USING (("group_id" IN ( SELECT "public"."get_my_org_ids"() AS "get_my_org_ids")));



CREATE POLICY "position_assignments_update" ON "public"."position_assignments" FOR UPDATE USING (("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids"))) WITH CHECK (("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")));



ALTER TABLE "public"."positions" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "positions_delete" ON "public"."positions" FOR DELETE USING (("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")));



CREATE POLICY "positions_insert" ON "public"."positions" FOR INSERT WITH CHECK (("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")));



CREATE POLICY "positions_oversight_select" ON "public"."positions" FOR SELECT USING (("group_id" IN ( SELECT "public"."get_my_overseen_group_ids"('can_view_leadership'::"text") AS "get_my_overseen_group_ids")));



CREATE POLICY "positions_select" ON "public"."positions" FOR SELECT USING (("group_id" IN ( SELECT "public"."get_my_org_ids"() AS "get_my_org_ids")));



CREATE POLICY "positions_update" ON "public"."positions" FOR UPDATE USING (("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")));



ALTER TABLE "public"."profile_change_requests" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."prospect_feedback" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "prospect_feedback_delete" ON "public"."prospect_feedback" FOR DELETE USING ((("author_person_id" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id")) OR ("prospect_id" IN ( SELECT "prospects"."id"
   FROM "public"."prospects"
  WHERE ("prospects"."group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('rush'::"text") AS "get_my_module_admin_group_ids"))))));



CREATE POLICY "prospect_feedback_insert" ON "public"."prospect_feedback" FOR INSERT WITH CHECK ((("author_person_id" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id")) AND ("prospect_id" IN ( SELECT "prospects"."id"
   FROM "public"."prospects"
  WHERE ("prospects"."group_id" IN ( SELECT "public"."get_my_group_ids"() AS "get_my_group_ids"))))));



CREATE POLICY "prospect_feedback_select" ON "public"."prospect_feedback" FOR SELECT USING (("prospect_id" IN ( SELECT "prospects"."id"
   FROM "public"."prospects"
  WHERE ("prospects"."group_id" IN ( SELECT "public"."get_my_group_ids"() AS "get_my_group_ids")))));



ALTER TABLE "public"."prospects" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "prospects_delete" ON "public"."prospects" FOR DELETE USING (("group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('rush'::"text") AS "get_my_module_admin_group_ids")));



CREATE POLICY "prospects_insert" ON "public"."prospects" FOR INSERT WITH CHECK (("group_id" IN ( SELECT "public"."get_my_group_ids"() AS "get_my_group_ids")));



CREATE POLICY "prospects_select" ON "public"."prospects" FOR SELECT USING (("group_id" IN ( SELECT "public"."get_my_group_ids"() AS "get_my_group_ids")));



CREATE POLICY "prospects_update" ON "public"."prospects" FOR UPDATE USING (("group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('rush'::"text") AS "get_my_module_admin_group_ids")));



ALTER TABLE "public"."reimbursement_line_allocations" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "reimbursement_line_allocations_select" ON "public"."reimbursement_line_allocations" FOR SELECT USING (("reimbursement_id" IN ( SELECT "reimbursements"."id"
   FROM "public"."reimbursements")));



ALTER TABLE "public"."reimbursements" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "reimbursements_delete" ON "public"."reimbursements" FOR DELETE USING (((("submitted_by" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id")) AND ("status" = 'submitted'::"text")) OR ("group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('treasurer'::"text") AS "get_my_module_admin_group_ids"))));



CREATE POLICY "reimbursements_insert" ON "public"."reimbursements" FOR INSERT WITH CHECK ((("submitted_by" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id")) AND ("group_id" IN ( SELECT "public"."get_my_group_ids"() AS "get_my_group_ids"))));



CREATE POLICY "reimbursements_select" ON "public"."reimbursements" FOR SELECT USING ((("submitted_by" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id")) OR ("group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('treasurer'::"text") AS "get_my_module_admin_group_ids")) OR ("proposal_id" IN ( SELECT "budget_proposals"."id"
   FROM "public"."budget_proposals"
  WHERE ("budget_proposals"."position_id" IN ( SELECT "public"."get_my_position_ids"() AS "get_my_position_ids"))))));



CREATE POLICY "reimbursements_update" ON "public"."reimbursements" FOR UPDATE USING ((("group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('treasurer'::"text") AS "get_my_module_admin_group_ids")) OR ("proposal_id" IN ( SELECT "budget_proposals"."id"
   FROM "public"."budget_proposals"
  WHERE ("budget_proposals"."position_id" IN ( SELECT "public"."get_my_position_ids"() AS "get_my_position_ids"))))));



ALTER TABLE "public"."requirement_assignments" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "requirement_assignments_delete" ON "public"."requirement_assignments" FOR DELETE USING (("requirement_id" IN ( SELECT "requirements"."id"
   FROM "public"."requirements"
  WHERE ("requirements"."group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")))));



CREATE POLICY "requirement_assignments_insert" ON "public"."requirement_assignments" FOR INSERT WITH CHECK (("requirement_id" IN ( SELECT "requirements"."id"
   FROM "public"."requirements"
  WHERE ("requirements"."group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")))));



CREATE POLICY "requirement_assignments_oversight_select" ON "public"."requirement_assignments" FOR SELECT USING (("requirement_id" IN ( SELECT "requirements"."id"
   FROM "public"."requirements"
  WHERE ("requirements"."group_id" IN ( SELECT "public"."get_my_overseen_group_ids"('can_view_requirements'::"text") AS "get_my_overseen_group_ids")))));



CREATE POLICY "requirement_assignments_select" ON "public"."requirement_assignments" FOR SELECT USING ((("person_id" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id")) OR ("requirement_id" IN ( SELECT "requirements"."id"
   FROM "public"."requirements"
  WHERE ("requirements"."group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids"))))));



CREATE POLICY "requirement_assignments_update" ON "public"."requirement_assignments" FOR UPDATE USING ((("person_id" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id")) OR ("requirement_id" IN ( SELECT "requirements"."id"
   FROM "public"."requirements"
  WHERE ("requirements"."group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids"))))));



ALTER TABLE "public"."requirement_progress_entries" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "requirement_progress_entries_delete" ON "public"."requirement_progress_entries" FOR DELETE USING (("assignment_id" IN ( SELECT "ra"."id"
   FROM ("public"."requirement_assignments" "ra"
     JOIN "public"."requirements" "r" ON (("r"."id" = "ra"."requirement_id")))
  WHERE ("r"."group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")))));



CREATE POLICY "requirement_progress_entries_insert" ON "public"."requirement_progress_entries" FOR INSERT WITH CHECK ((("assignment_id" IN ( SELECT "ra"."id"
   FROM "public"."requirement_assignments" "ra"
  WHERE ("ra"."person_id" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id")))) OR ("assignment_id" IN ( SELECT "ra"."id"
   FROM ("public"."requirement_assignments" "ra"
     JOIN "public"."requirements" "r" ON (("r"."id" = "ra"."requirement_id")))
  WHERE ("r"."group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids"))))));



CREATE POLICY "requirement_progress_entries_select" ON "public"."requirement_progress_entries" FOR SELECT USING (("assignment_id" IN ( SELECT "ra"."id"
   FROM ("public"."requirement_assignments" "ra"
     JOIN "public"."requirements" "r" ON (("r"."id" = "ra"."requirement_id")))
  WHERE ("r"."group_id" IN ( SELECT "public"."get_my_group_ids"() AS "get_my_group_ids")))));



CREATE POLICY "requirement_progress_entries_update" ON "public"."requirement_progress_entries" FOR UPDATE USING (("assignment_id" IN ( SELECT "ra"."id"
   FROM ("public"."requirement_assignments" "ra"
     JOIN "public"."requirements" "r" ON (("r"."id" = "ra"."requirement_id")))
  WHERE ("r"."group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")))));



ALTER TABLE "public"."requirements" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "requirements_delete" ON "public"."requirements" FOR DELETE USING (("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")));



CREATE POLICY "requirements_insert" ON "public"."requirements" FOR INSERT WITH CHECK (("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")));



CREATE POLICY "requirements_oversight_select" ON "public"."requirements" FOR SELECT USING (("group_id" IN ( SELECT "public"."get_my_overseen_group_ids"('can_view_requirements'::"text") AS "get_my_overseen_group_ids")));



CREATE POLICY "requirements_select" ON "public"."requirements" FOR SELECT USING (("group_id" IN ( SELECT "public"."get_my_group_ids"() AS "get_my_group_ids")));



CREATE POLICY "requirements_update" ON "public"."requirements" FOR UPDATE USING (("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")));



ALTER TABLE "public"."role_types" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "role_types_delete" ON "public"."role_types" FOR DELETE USING (("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")));



CREATE POLICY "role_types_insert" ON "public"."role_types" FOR INSERT WITH CHECK (("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")));



CREATE POLICY "role_types_oversight_select" ON "public"."role_types" FOR SELECT USING (("group_id" IN ( SELECT "public"."get_my_overseen_group_ids"() AS "get_my_overseen_group_ids")));



CREATE POLICY "role_types_select" ON "public"."role_types" FOR SELECT USING (("group_id" IN ( SELECT "public"."get_my_org_ids"() AS "get_my_org_ids")));



CREATE POLICY "role_types_update" ON "public"."role_types" FOR UPDATE USING (("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")));



ALTER TABLE "public"."room_assignments" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "room_assignments_delete" ON "public"."room_assignments" FOR DELETE USING (("room_id" IN ( SELECT "r"."id"
   FROM ("public"."rooms" "r"
     JOIN "public"."facilities" "f" ON (("f"."id" = "r"."facility_id")))
  WHERE ("f"."managed_by_group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('house_manager'::"text") AS "get_my_module_admin_group_ids")))));



CREATE POLICY "room_assignments_insert" ON "public"."room_assignments" FOR INSERT WITH CHECK (("room_id" IN ( SELECT "r"."id"
   FROM ("public"."rooms" "r"
     JOIN "public"."facilities" "f" ON (("f"."id" = "r"."facility_id")))
  WHERE ("f"."managed_by_group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('house_manager'::"text") AS "get_my_module_admin_group_ids")))));



CREATE POLICY "room_assignments_select" ON "public"."room_assignments" FOR SELECT USING (("room_id" IN ( SELECT "r"."id"
   FROM ("public"."rooms" "r"
     JOIN "public"."facilities" "f" ON (("f"."id" = "r"."facility_id")))
  WHERE ("f"."organization_id" IN ( SELECT "public"."get_my_organization_ids"() AS "get_my_organization_ids")))));



CREATE POLICY "room_assignments_update" ON "public"."room_assignments" FOR UPDATE USING (("room_id" IN ( SELECT "r"."id"
   FROM ("public"."rooms" "r"
     JOIN "public"."facilities" "f" ON (("f"."id" = "r"."facility_id")))
  WHERE ("f"."managed_by_group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('house_manager'::"text") AS "get_my_module_admin_group_ids")))));



ALTER TABLE "public"."rooms" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "rooms_delete" ON "public"."rooms" FOR DELETE USING (("facility_id" IN ( SELECT "facilities"."id"
   FROM "public"."facilities"
  WHERE ("facilities"."managed_by_group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('house_manager'::"text") AS "get_my_module_admin_group_ids")))));



CREATE POLICY "rooms_insert" ON "public"."rooms" FOR INSERT WITH CHECK (("facility_id" IN ( SELECT "facilities"."id"
   FROM "public"."facilities"
  WHERE ("facilities"."managed_by_group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('house_manager'::"text") AS "get_my_module_admin_group_ids")))));



CREATE POLICY "rooms_select" ON "public"."rooms" FOR SELECT USING (("facility_id" IN ( SELECT "facilities"."id"
   FROM "public"."facilities"
  WHERE ("facilities"."organization_id" IN ( SELECT "public"."get_my_organization_ids"() AS "get_my_organization_ids")))));



CREATE POLICY "rooms_update" ON "public"."rooms" FOR UPDATE USING (("facility_id" IN ( SELECT "facilities"."id"
   FROM "public"."facilities"
  WHERE ("facilities"."managed_by_group_id" IN ( SELECT "public"."get_my_module_admin_group_ids"('house_manager'::"text") AS "get_my_module_admin_group_ids")))));



ALTER TABLE "public"."status_definitions" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "status_definitions_delete" ON "public"."status_definitions" FOR DELETE USING (("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")));



CREATE POLICY "status_definitions_insert" ON "public"."status_definitions" FOR INSERT WITH CHECK (("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")));



CREATE POLICY "status_definitions_oversight_select" ON "public"."status_definitions" FOR SELECT USING (("group_id" IN ( SELECT "public"."get_my_overseen_group_ids"() AS "get_my_overseen_group_ids")));



CREATE POLICY "status_definitions_select" ON "public"."status_definitions" FOR SELECT USING ((("group_id" IS NULL) OR ("group_id" IN ( SELECT "public"."get_my_org_ids"() AS "get_my_org_ids"))));



CREATE POLICY "status_definitions_update" ON "public"."status_definitions" FOR UPDATE USING (((("group_id" IS NULL) AND (EXISTS ( SELECT 1
   FROM "public"."platform_admins"
  WHERE ("platform_admins"."id" = ( SELECT "auth"."uid"() AS "uid"))))) OR ("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids"))));



ALTER TABLE "public"."subgroup_members" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "subgroup_members_insert" ON "public"."subgroup_members" FOR INSERT WITH CHECK (("subgroup_id" IN ( SELECT "subgroups"."id"
   FROM "public"."subgroups"
  WHERE ("subgroups"."group_id" IN ( SELECT "public"."get_my_org_ids"() AS "get_my_org_ids")))));



CREATE POLICY "subgroup_members_select" ON "public"."subgroup_members" FOR SELECT USING (("subgroup_id" IN ( SELECT "subgroups"."id"
   FROM "public"."subgroups"
  WHERE ("subgroups"."group_id" IN ( SELECT "public"."get_my_org_ids"() AS "get_my_org_ids")))));



CREATE POLICY "subgroup_members_update" ON "public"."subgroup_members" FOR UPDATE USING (("subgroup_id" IN ( SELECT "subgroups"."id"
   FROM "public"."subgroups"
  WHERE ("subgroups"."group_id" IN ( SELECT "public"."get_my_org_ids"() AS "get_my_org_ids")))));



ALTER TABLE "public"."subgroups" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "subgroups_delete" ON "public"."subgroups" FOR DELETE USING ((("group_id" IN ( SELECT "public"."get_my_org_ids"() AS "get_my_org_ids")) AND (NOT "is_locked")));



CREATE POLICY "subgroups_insert" ON "public"."subgroups" FOR INSERT WITH CHECK (("group_id" IN ( SELECT "public"."get_my_org_ids"() AS "get_my_org_ids")));



CREATE POLICY "subgroups_select" ON "public"."subgroups" FOR SELECT USING (("group_id" IN ( SELECT "public"."get_my_org_ids"() AS "get_my_org_ids")));



CREATE POLICY "subgroups_update" ON "public"."subgroups" FOR UPDATE USING (("group_id" IN ( SELECT "public"."get_my_org_ids"() AS "get_my_org_ids")));



ALTER TABLE "public"."system_position_roles" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "system_position_roles_select" ON "public"."system_position_roles" FOR SELECT USING (("auth"."uid"() IS NOT NULL));



ALTER TABLE "public"."term_definitions" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "term_definitions_delete" ON "public"."term_definitions" FOR DELETE USING (("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")));



CREATE POLICY "term_definitions_insert" ON "public"."term_definitions" FOR INSERT WITH CHECK (("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")));



CREATE POLICY "term_definitions_select" ON "public"."term_definitions" FOR SELECT USING (("group_id" IN ( SELECT "public"."get_my_org_ids"() AS "get_my_org_ids")));



CREATE POLICY "term_definitions_update" ON "public"."term_definitions" FOR UPDATE USING (("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")));



ALTER TABLE "public"."terms" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "terms_delete" ON "public"."terms" FOR DELETE USING (("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")));



CREATE POLICY "terms_insert" ON "public"."terms" FOR INSERT WITH CHECK (("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")));



CREATE POLICY "terms_oversight_select" ON "public"."terms" FOR SELECT USING (("group_id" IN ( SELECT "public"."get_my_overseen_group_ids"() AS "get_my_overseen_group_ids")));



CREATE POLICY "terms_select" ON "public"."terms" FOR SELECT USING (("group_id" IN ( SELECT "public"."get_my_org_ids"() AS "get_my_org_ids")));



CREATE POLICY "terms_update" ON "public"."terms" FOR UPDATE USING (("group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")));



ALTER TABLE "public"."universities" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "universities_delete" ON "public"."universities" FOR DELETE USING ((EXISTS ( SELECT 1
   FROM "public"."platform_admins"
  WHERE ("platform_admins"."id" = ( SELECT "auth"."uid"() AS "uid")))));



CREATE POLICY "universities_insert" ON "public"."universities" FOR INSERT WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."platform_admins"
  WHERE ("platform_admins"."id" = "auth"."uid"()))));



CREATE POLICY "universities_select" ON "public"."universities" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "universities_update" ON "public"."universities" FOR UPDATE USING ((EXISTS ( SELECT 1
   FROM "public"."platform_admins"
  WHERE ("platform_admins"."id" = ( SELECT "auth"."uid"() AS "uid"))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."platform_admins"
  WHERE ("platform_admins"."id" = ( SELECT "auth"."uid"() AS "uid")))));



ALTER TABLE "public"."votes" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "votes_insert" ON "public"."votes" FOR INSERT WITH CHECK ((("poll_id" IN ( SELECT "polls"."id"
   FROM "public"."polls"
  WHERE (("polls"."group_id" IN ( SELECT "public"."get_my_group_ids"() AS "get_my_group_ids")) AND ("polls"."lifecycle" = 'published'::"text") AND ("polls"."status" = 'open'::"text")))) AND (("person_id" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id")) OR (("cast_by_person_id" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id")) AND ("poll_id" IN ( SELECT "polls"."id"
   FROM "public"."polls"
  WHERE ("polls"."allow_proxies" = true)))))));



CREATE POLICY "votes_select" ON "public"."votes" FOR SELECT USING ((("person_id" = ( SELECT "public"."get_my_person_id"() AS "get_my_person_id")) OR ("poll_id" IN ( SELECT "polls"."id"
   FROM "public"."polls"
  WHERE ("polls"."group_id" IN ( SELECT "public"."get_my_admin_group_ids"() AS "get_my_admin_group_ids")))) OR ("poll_id" IN ( SELECT "polls"."id"
   FROM "public"."polls"
  WHERE (("polls"."group_id" IN ( SELECT "public"."get_my_group_ids"() AS "get_my_group_ids")) AND ("polls"."vote_privacy" = 'public'::"text") AND ("polls"."status" = 'closed'::"text"))))));



GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";



GRANT ALL ON FUNCTION "public"."apply_lottery_pick"() TO "anon";
GRANT ALL ON FUNCTION "public"."apply_lottery_pick"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."apply_lottery_pick"() TO "service_role";



GRANT ALL ON FUNCTION "public"."can_admin_view_person"("p_person_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."can_admin_view_person"("p_person_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."can_admin_view_person"("p_person_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."can_read_comments"("p_resource_type" "text", "p_resource_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."can_read_comments"("p_resource_type" "text", "p_resource_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."can_read_comments"("p_resource_type" "text", "p_resource_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."can_write_comments"("p_resource_type" "text", "p_resource_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."can_write_comments"("p_resource_type" "text", "p_resource_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."can_write_comments"("p_resource_type" "text", "p_resource_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."current_lottery_turn"("p_lottery_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."current_lottery_turn"("p_lottery_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."current_lottery_turn"("p_lottery_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."enforce_budget_transition"() TO "anon";
GRANT ALL ON FUNCTION "public"."enforce_budget_transition"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."enforce_budget_transition"() TO "service_role";



GRANT ALL ON FUNCTION "public"."enforce_comment_author_on_content_update"() TO "anon";
GRANT ALL ON FUNCTION "public"."enforce_comment_author_on_content_update"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."enforce_comment_author_on_content_update"() TO "service_role";



GRANT ALL ON FUNCTION "public"."enforce_issue_integrity"() TO "anon";
GRANT ALL ON FUNCTION "public"."enforce_issue_integrity"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."enforce_issue_integrity"() TO "service_role";



GRANT ALL ON FUNCTION "public"."enforce_lottery_binding"() TO "anon";
GRANT ALL ON FUNCTION "public"."enforce_lottery_binding"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."enforce_lottery_binding"() TO "service_role";



GRANT ALL ON FUNCTION "public"."enforce_lottery_entrant_lifecycle"() TO "anon";
GRANT ALL ON FUNCTION "public"."enforce_lottery_entrant_lifecycle"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."enforce_lottery_entrant_lifecycle"() TO "service_role";



GRANT ALL ON FUNCTION "public"."enforce_lottery_pick"() TO "anon";
GRANT ALL ON FUNCTION "public"."enforce_lottery_pick"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."enforce_lottery_pick"() TO "service_role";



GRANT ALL ON FUNCTION "public"."enforce_package_lifecycle"() TO "anon";
GRANT ALL ON FUNCTION "public"."enforce_package_lifecycle"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."enforce_package_lifecycle"() TO "service_role";



GRANT ALL ON FUNCTION "public"."enforce_reimbursement_transition"() TO "anon";
GRANT ALL ON FUNCTION "public"."enforce_reimbursement_transition"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."enforce_reimbursement_transition"() TO "service_role";



GRANT ALL ON FUNCTION "public"."enforce_signature_lifecycle"() TO "anon";
GRANT ALL ON FUNCTION "public"."enforce_signature_lifecycle"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."enforce_signature_lifecycle"() TO "service_role";



GRANT ALL ON FUNCTION "public"."enforce_vote_person_id"() TO "anon";
GRANT ALL ON FUNCTION "public"."enforce_vote_person_id"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."enforce_vote_person_id"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."generate_organization_code"("p_org_id" "uuid", "p_org_name" "text", "p_parent_organization_id" "uuid", "p_university_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."generate_organization_code"("p_org_id" "uuid", "p_org_name" "text", "p_parent_organization_id" "uuid", "p_university_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_my_admin_group_ids"() TO "anon";
GRANT ALL ON FUNCTION "public"."get_my_admin_group_ids"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_my_admin_group_ids"() TO "service_role";



GRANT ALL ON FUNCTION "public"."get_my_group_ids"() TO "anon";
GRANT ALL ON FUNCTION "public"."get_my_group_ids"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_my_group_ids"() TO "service_role";



GRANT ALL ON FUNCTION "public"."get_my_module_admin_group_ids"("p_module" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."get_my_module_admin_group_ids"("p_module" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_my_module_admin_group_ids"("p_module" "text") TO "service_role";



REVOKE ALL ON FUNCTION "public"."get_my_office_eligible_group_ids"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."get_my_office_eligible_group_ids"() TO "anon";
GRANT ALL ON FUNCTION "public"."get_my_office_eligible_group_ids"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_my_office_eligible_group_ids"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."get_my_officer_group_ids"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."get_my_officer_group_ids"() TO "anon";
GRANT ALL ON FUNCTION "public"."get_my_officer_group_ids"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_my_officer_group_ids"() TO "service_role";



GRANT ALL ON FUNCTION "public"."get_my_org_ids"() TO "anon";
GRANT ALL ON FUNCTION "public"."get_my_org_ids"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_my_org_ids"() TO "service_role";



GRANT ALL ON FUNCTION "public"."get_my_organization_ids"() TO "anon";
GRANT ALL ON FUNCTION "public"."get_my_organization_ids"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_my_organization_ids"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."get_my_overseen_group_ids"("p_permission" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."get_my_overseen_group_ids"("p_permission" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_my_overseen_group_ids"("p_permission" "text") TO "service_role";



REVOKE ALL ON FUNCTION "public"."get_my_overseen_person_ids"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."get_my_overseen_person_ids"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_my_overseen_person_ids"() TO "service_role";



GRANT ALL ON FUNCTION "public"."get_my_person_id"() TO "anon";
GRANT ALL ON FUNCTION "public"."get_my_person_id"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_my_person_id"() TO "service_role";



GRANT ALL ON FUNCTION "public"."get_my_position_ids"() TO "anon";
GRANT ALL ON FUNCTION "public"."get_my_position_ids"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_my_position_ids"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."group_today"("p_group_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."group_today"("p_group_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."group_today"("p_group_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."group_today"("p_group_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."guard_group_membership_write"() TO "anon";
GRANT ALL ON FUNCTION "public"."guard_group_membership_write"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."guard_group_membership_write"() TO "service_role";



GRANT ALL ON FUNCTION "public"."guard_group_relationship_write"() TO "anon";
GRANT ALL ON FUNCTION "public"."guard_group_relationship_write"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."guard_group_relationship_write"() TO "service_role";



GRANT ALL ON FUNCTION "public"."guard_group_write"() TO "anon";
GRANT ALL ON FUNCTION "public"."guard_group_write"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."guard_group_write"() TO "service_role";



GRANT ALL ON FUNCTION "public"."guard_person_address_write"() TO "anon";
GRANT ALL ON FUNCTION "public"."guard_person_address_write"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."guard_person_address_write"() TO "service_role";



GRANT ALL ON FUNCTION "public"."guard_person_write"() TO "anon";
GRANT ALL ON FUNCTION "public"."guard_person_write"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."guard_person_write"() TO "service_role";



GRANT ALL ON FUNCTION "public"."guard_requirement_assignment_write"() TO "anon";
GRANT ALL ON FUNCTION "public"."guard_requirement_assignment_write"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."guard_requirement_assignment_write"() TO "service_role";



GRANT ALL ON FUNCTION "public"."guard_requirement_progress_entry_insert"() TO "anon";
GRANT ALL ON FUNCTION "public"."guard_requirement_progress_entry_insert"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."guard_requirement_progress_entry_insert"() TO "service_role";



GRANT ALL ON FUNCTION "public"."is_document_signing_party"("p_document_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."is_document_signing_party"("p_document_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_document_signing_party"("p_document_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."is_person_in_group"("p_person_id" "uuid", "p_group_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."is_person_in_group"("p_person_id" "uuid", "p_group_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_person_in_group"("p_person_id" "uuid", "p_group_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."is_platform_admin"() TO "anon";
GRANT ALL ON FUNCTION "public"."is_platform_admin"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_platform_admin"() TO "service_role";



GRANT ALL ON FUNCTION "public"."is_relationship_superuser"("p_child_group_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."is_relationship_superuser"("p_child_group_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_relationship_superuser"("p_child_group_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."lock_signed_document"() TO "anon";
GRANT ALL ON FUNCTION "public"."lock_signed_document"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."lock_signed_document"() TO "service_role";



GRANT ALL ON FUNCTION "public"."log_data_change"() TO "anon";
GRANT ALL ON FUNCTION "public"."log_data_change"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."log_data_change"() TO "service_role";



GRANT ALL ON FUNCTION "public"."log_platform_admin_grant"() TO "anon";
GRANT ALL ON FUNCTION "public"."log_platform_admin_grant"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."log_platform_admin_grant"() TO "service_role";



GRANT ALL ON FUNCTION "public"."log_platform_settings_change"() TO "anon";
GRANT ALL ON FUNCTION "public"."log_platform_settings_change"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."log_platform_settings_change"() TO "service_role";



GRANT ALL ON FUNCTION "public"."lottery_turn_open"("p_entrant_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."lottery_turn_open"("p_entrant_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."lottery_turn_open"("p_entrant_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."name_initials"("p_name" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."name_initials"("p_name" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."name_initials"("p_name" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."organizations_set_code"() TO "anon";
GRANT ALL ON FUNCTION "public"."organizations_set_code"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."organizations_set_code"() TO "service_role";



GRANT ALL ON FUNCTION "public"."prevent_last_platform_admin"() TO "anon";
GRANT ALL ON FUNCTION "public"."prevent_last_platform_admin"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."prevent_last_platform_admin"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."provision_advisory_group"("p_organization_id" "uuid", "p_group_name" "text", "p_group_slug" "text", "p_group_type" "text", "p_relationship_slug" "text", "p_active" boolean, "p_admin_email" "text", "p_admin_name" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."provision_advisory_group"("p_organization_id" "uuid", "p_group_name" "text", "p_group_slug" "text", "p_group_type" "text", "p_relationship_slug" "text", "p_active" boolean, "p_admin_email" "text", "p_admin_name" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."provision_advisory_group"("p_organization_id" "uuid", "p_group_name" "text", "p_group_slug" "text", "p_group_type" "text", "p_relationship_slug" "text", "p_active" boolean, "p_admin_email" "text", "p_admin_name" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."provision_chapter"("p_parent_org_id" "uuid", "p_org_name" "text", "p_org_slug" "text", "p_university_id" "uuid", "p_group_name" "text", "p_group_slug" "text", "p_term_name" "text", "p_term_starts" "date", "p_term_ends" "date", "p_admin_email" "text", "p_admin_name" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."provision_chapter"("p_parent_org_id" "uuid", "p_org_name" "text", "p_org_slug" "text", "p_university_id" "uuid", "p_group_name" "text", "p_group_slug" "text", "p_term_name" "text", "p_term_starts" "date", "p_term_ends" "date", "p_admin_email" "text", "p_admin_name" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."provision_chapter"("p_parent_org_id" "uuid", "p_org_name" "text", "p_org_slug" "text", "p_university_id" "uuid", "p_group_name" "text", "p_group_slug" "text", "p_term_name" "text", "p_term_starts" "date", "p_term_ends" "date", "p_admin_email" "text", "p_admin_name" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."save_person_address"("p_person_id" "uuid", "p_kind" "text", "p_street_address" "text", "p_street_address_2" "text", "p_city" "text", "p_state" "text", "p_zip_code" "text", "p_country" "text", "p_moved" boolean, "p_today" "date") TO "anon";
GRANT ALL ON FUNCTION "public"."save_person_address"("p_person_id" "uuid", "p_kind" "text", "p_street_address" "text", "p_street_address_2" "text", "p_city" "text", "p_state" "text", "p_zip_code" "text", "p_country" "text", "p_moved" boolean, "p_today" "date") TO "authenticated";
GRANT ALL ON FUNCTION "public"."save_person_address"("p_person_id" "uuid", "p_kind" "text", "p_street_address" "text", "p_street_address_2" "text", "p_city" "text", "p_state" "text", "p_zip_code" "text", "p_country" "text", "p_moved" boolean, "p_today" "date") TO "service_role";



REVOKE ALL ON FUNCTION "public"."set_reimbursement_allocations"("p_reimbursement_id" "uuid", "p_allocations" "jsonb") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."set_reimbursement_allocations"("p_reimbursement_id" "uuid", "p_allocations" "jsonb") TO "anon";
GRANT ALL ON FUNCTION "public"."set_reimbursement_allocations"("p_reimbursement_id" "uuid", "p_allocations" "jsonb") TO "authenticated";
GRANT ALL ON FUNCTION "public"."set_reimbursement_allocations"("p_reimbursement_id" "uuid", "p_allocations" "jsonb") TO "service_role";



GRANT ALL ON FUNCTION "public"."stamp_first_lottery_turn"() TO "anon";
GRANT ALL ON FUNCTION "public"."stamp_first_lottery_turn"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."stamp_first_lottery_turn"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_documents_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_documents_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_documents_updated_at"() TO "service_role";



GRANT ALL ON FUNCTION "public"."validate_comment_parent_resource"() TO "anon";
GRANT ALL ON FUNCTION "public"."validate_comment_parent_resource"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."validate_comment_parent_resource"() TO "service_role";



GRANT ALL ON TABLE "public"."budget_line_items" TO "anon";
GRANT ALL ON TABLE "public"."budget_line_items" TO "authenticated";
GRANT ALL ON TABLE "public"."budget_line_items" TO "service_role";



GRANT ALL ON TABLE "public"."budget_proposals" TO "anon";
GRANT ALL ON TABLE "public"."budget_proposals" TO "authenticated";
GRANT ALL ON TABLE "public"."budget_proposals" TO "service_role";



GRANT ALL ON TABLE "public"."budgets" TO "anon";
GRANT ALL ON TABLE "public"."budgets" TO "authenticated";
GRANT ALL ON TABLE "public"."budgets" TO "service_role";



GRANT ALL ON TABLE "public"."claim_tokens" TO "anon";
GRANT ALL ON TABLE "public"."claim_tokens" TO "authenticated";
GRANT ALL ON TABLE "public"."claim_tokens" TO "service_role";



GRANT ALL ON TABLE "public"."comment_requirement_links" TO "anon";
GRANT ALL ON TABLE "public"."comment_requirement_links" TO "authenticated";
GRANT ALL ON TABLE "public"."comment_requirement_links" TO "service_role";



GRANT ALL ON TABLE "public"."comments" TO "anon";
GRANT ALL ON TABLE "public"."comments" TO "authenticated";
GRANT ALL ON TABLE "public"."comments" TO "service_role";



GRANT ALL ON TABLE "public"."data_change_log" TO "anon";
GRANT ALL ON TABLE "public"."data_change_log" TO "authenticated";
GRANT ALL ON TABLE "public"."data_change_log" TO "service_role";



GRANT ALL ON TABLE "public"."document_packages" TO "anon";
GRANT ALL ON TABLE "public"."document_packages" TO "authenticated";
GRANT ALL ON TABLE "public"."document_packages" TO "service_role";



GRANT ALL ON TABLE "public"."document_signatures" TO "anon";
GRANT ALL ON TABLE "public"."document_signatures" TO "authenticated";
GRANT ALL ON TABLE "public"."document_signatures" TO "service_role";



GRANT ALL ON TABLE "public"."documents" TO "anon";
GRANT ALL ON TABLE "public"."documents" TO "authenticated";
GRANT ALL ON TABLE "public"."documents" TO "service_role";



GRANT ALL ON TABLE "public"."event_categories" TO "anon";
GRANT ALL ON TABLE "public"."event_categories" TO "authenticated";
GRANT ALL ON TABLE "public"."event_categories" TO "service_role";



GRANT ALL ON TABLE "public"."event_prospect_attendance" TO "anon";
GRANT ALL ON TABLE "public"."event_prospect_attendance" TO "authenticated";
GRANT ALL ON TABLE "public"."event_prospect_attendance" TO "service_role";



GRANT ALL ON TABLE "public"."events" TO "anon";
GRANT ALL ON TABLE "public"."events" TO "authenticated";
GRANT ALL ON TABLE "public"."events" TO "service_role";



GRANT ALL ON TABLE "public"."facilities" TO "anon";
GRANT ALL ON TABLE "public"."facilities" TO "authenticated";
GRANT ALL ON TABLE "public"."facilities" TO "service_role";



GRANT ALL ON TABLE "public"."group_memberships" TO "anon";
GRANT ALL ON TABLE "public"."group_memberships" TO "authenticated";
GRANT ALL ON TABLE "public"."group_memberships" TO "service_role";



GRANT ALL ON TABLE "public"."group_relationships" TO "anon";
GRANT ALL ON TABLE "public"."group_relationships" TO "authenticated";
GRANT ALL ON TABLE "public"."group_relationships" TO "service_role";



GRANT ALL ON TABLE "public"."groups" TO "anon";
GRANT ALL ON TABLE "public"."groups" TO "authenticated";
GRANT ALL ON TABLE "public"."groups" TO "service_role";



GRANT ALL ON TABLE "public"."housing_lotteries" TO "anon";
GRANT ALL ON TABLE "public"."housing_lotteries" TO "authenticated";
GRANT ALL ON TABLE "public"."housing_lotteries" TO "service_role";



GRANT ALL ON TABLE "public"."housing_lottery_entrants" TO "anon";
GRANT ALL ON TABLE "public"."housing_lottery_entrants" TO "authenticated";
GRANT ALL ON TABLE "public"."housing_lottery_entrants" TO "service_role";



GRANT ALL ON TABLE "public"."housing_lottery_picks" TO "anon";
GRANT ALL ON TABLE "public"."housing_lottery_picks" TO "authenticated";
GRANT ALL ON TABLE "public"."housing_lottery_picks" TO "service_role";



GRANT ALL ON TABLE "public"."housing_point_adjustments" TO "anon";
GRANT ALL ON TABLE "public"."housing_point_adjustments" TO "authenticated";
GRANT ALL ON TABLE "public"."housing_point_adjustments" TO "service_role";



GRANT ALL ON TABLE "public"."issues" TO "anon";
GRANT ALL ON TABLE "public"."issues" TO "authenticated";
GRANT ALL ON TABLE "public"."issues" TO "service_role";



GRANT ALL ON TABLE "public"."national_org_templates" TO "anon";
GRANT ALL ON TABLE "public"."national_org_templates" TO "authenticated";
GRANT ALL ON TABLE "public"."national_org_templates" TO "service_role";



GRANT ALL ON TABLE "public"."notification_preferences" TO "anon";
GRANT ALL ON TABLE "public"."notification_preferences" TO "authenticated";
GRANT ALL ON TABLE "public"."notification_preferences" TO "service_role";



GRANT ALL ON TABLE "public"."notifications" TO "anon";
GRANT ALL ON TABLE "public"."notifications" TO "authenticated";
GRANT ALL ON TABLE "public"."notifications" TO "service_role";



GRANT ALL ON TABLE "public"."org_relationship_types" TO "anon";
GRANT ALL ON TABLE "public"."org_relationship_types" TO "authenticated";
GRANT ALL ON TABLE "public"."org_relationship_types" TO "service_role";



GRANT ALL ON TABLE "public"."organization_admins" TO "anon";
GRANT ALL ON TABLE "public"."organization_admins" TO "authenticated";
GRANT ALL ON TABLE "public"."organization_admins" TO "service_role";



GRANT ALL ON TABLE "public"."organizations" TO "anon";
GRANT ALL ON TABLE "public"."organizations" TO "authenticated";
GRANT ALL ON TABLE "public"."organizations" TO "service_role";



GRANT ALL ON TABLE "public"."parent_organizations" TO "anon";
GRANT ALL ON TABLE "public"."parent_organizations" TO "authenticated";
GRANT ALL ON TABLE "public"."parent_organizations" TO "service_role";



GRANT ALL ON TABLE "public"."person_addresses" TO "anon";
GRANT ALL ON TABLE "public"."person_addresses" TO "authenticated";
GRANT ALL ON TABLE "public"."person_addresses" TO "service_role";



GRANT ALL ON TABLE "public"."person_sensitive_details" TO "anon";
GRANT ALL ON TABLE "public"."person_sensitive_details" TO "authenticated";
GRANT ALL ON TABLE "public"."person_sensitive_details" TO "service_role";



GRANT ALL ON TABLE "public"."persons" TO "anon";
GRANT ALL ON TABLE "public"."persons" TO "authenticated";
GRANT ALL ON TABLE "public"."persons" TO "service_role";



GRANT ALL ON TABLE "public"."platform_admins" TO "anon";
GRANT ALL ON TABLE "public"."platform_admins" TO "authenticated";
GRANT ALL ON TABLE "public"."platform_admins" TO "service_role";



GRANT ALL ON TABLE "public"."platform_settings" TO "anon";
GRANT ALL ON TABLE "public"."platform_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."platform_settings" TO "service_role";



GRANT ALL ON TABLE "public"."poll_options" TO "anon";
GRANT ALL ON TABLE "public"."poll_options" TO "authenticated";
GRANT ALL ON TABLE "public"."poll_options" TO "service_role";



GRANT ALL ON TABLE "public"."poll_participants" TO "anon";
GRANT ALL ON TABLE "public"."poll_participants" TO "authenticated";
GRANT ALL ON TABLE "public"."poll_participants" TO "service_role";



GRANT ALL ON TABLE "public"."polls" TO "anon";
GRANT ALL ON TABLE "public"."polls" TO "authenticated";
GRANT ALL ON TABLE "public"."polls" TO "service_role";



GRANT ALL ON TABLE "public"."position_assignments" TO "anon";
GRANT ALL ON TABLE "public"."position_assignments" TO "authenticated";
GRANT ALL ON TABLE "public"."position_assignments" TO "service_role";



GRANT ALL ON TABLE "public"."positions" TO "anon";
GRANT ALL ON TABLE "public"."positions" TO "authenticated";
GRANT ALL ON TABLE "public"."positions" TO "service_role";



GRANT ALL ON TABLE "public"."profile_change_requests" TO "anon";
GRANT ALL ON TABLE "public"."profile_change_requests" TO "authenticated";
GRANT ALL ON TABLE "public"."profile_change_requests" TO "service_role";



GRANT ALL ON TABLE "public"."prospect_feedback" TO "anon";
GRANT ALL ON TABLE "public"."prospect_feedback" TO "authenticated";
GRANT ALL ON TABLE "public"."prospect_feedback" TO "service_role";



GRANT ALL ON TABLE "public"."prospects" TO "anon";
GRANT ALL ON TABLE "public"."prospects" TO "authenticated";
GRANT ALL ON TABLE "public"."prospects" TO "service_role";



GRANT ALL ON TABLE "public"."reimbursement_line_allocations" TO "anon";
GRANT ALL ON TABLE "public"."reimbursement_line_allocations" TO "authenticated";
GRANT ALL ON TABLE "public"."reimbursement_line_allocations" TO "service_role";



GRANT ALL ON TABLE "public"."reimbursements" TO "anon";
GRANT ALL ON TABLE "public"."reimbursements" TO "authenticated";
GRANT ALL ON TABLE "public"."reimbursements" TO "service_role";



GRANT ALL ON TABLE "public"."requirement_assignments" TO "anon";
GRANT ALL ON TABLE "public"."requirement_assignments" TO "authenticated";
GRANT ALL ON TABLE "public"."requirement_assignments" TO "service_role";



GRANT ALL ON TABLE "public"."requirement_progress_entries" TO "anon";
GRANT ALL ON TABLE "public"."requirement_progress_entries" TO "authenticated";
GRANT ALL ON TABLE "public"."requirement_progress_entries" TO "service_role";



GRANT ALL ON TABLE "public"."requirements" TO "anon";
GRANT ALL ON TABLE "public"."requirements" TO "authenticated";
GRANT ALL ON TABLE "public"."requirements" TO "service_role";



GRANT ALL ON TABLE "public"."role_types" TO "anon";
GRANT ALL ON TABLE "public"."role_types" TO "authenticated";
GRANT ALL ON TABLE "public"."role_types" TO "service_role";



GRANT ALL ON TABLE "public"."room_assignments" TO "anon";
GRANT ALL ON TABLE "public"."room_assignments" TO "authenticated";
GRANT ALL ON TABLE "public"."room_assignments" TO "service_role";



GRANT ALL ON TABLE "public"."rooms" TO "anon";
GRANT ALL ON TABLE "public"."rooms" TO "authenticated";
GRANT ALL ON TABLE "public"."rooms" TO "service_role";



GRANT ALL ON TABLE "public"."status_definitions" TO "anon";
GRANT ALL ON TABLE "public"."status_definitions" TO "authenticated";
GRANT ALL ON TABLE "public"."status_definitions" TO "service_role";



GRANT ALL ON TABLE "public"."subgroup_members" TO "anon";
GRANT ALL ON TABLE "public"."subgroup_members" TO "authenticated";
GRANT ALL ON TABLE "public"."subgroup_members" TO "service_role";



GRANT ALL ON TABLE "public"."subgroups" TO "anon";
GRANT ALL ON TABLE "public"."subgroups" TO "authenticated";
GRANT ALL ON TABLE "public"."subgroups" TO "service_role";



GRANT ALL ON TABLE "public"."system_position_roles" TO "anon";
GRANT ALL ON TABLE "public"."system_position_roles" TO "authenticated";
GRANT ALL ON TABLE "public"."system_position_roles" TO "service_role";



GRANT ALL ON TABLE "public"."term_definitions" TO "anon";
GRANT ALL ON TABLE "public"."term_definitions" TO "authenticated";
GRANT ALL ON TABLE "public"."term_definitions" TO "service_role";



GRANT ALL ON TABLE "public"."terms" TO "anon";
GRANT ALL ON TABLE "public"."terms" TO "authenticated";
GRANT ALL ON TABLE "public"."terms" TO "service_role";



GRANT ALL ON TABLE "public"."universities" TO "anon";
GRANT ALL ON TABLE "public"."universities" TO "authenticated";
GRANT ALL ON TABLE "public"."universities" TO "service_role";



GRANT ALL ON TABLE "public"."votes" TO "anon";
GRANT ALL ON TABLE "public"."votes" TO "authenticated";
GRANT ALL ON TABLE "public"."votes" TO "service_role";



ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "service_role";







