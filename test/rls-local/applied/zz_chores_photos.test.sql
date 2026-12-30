-- 20261228000003_chore_photos.sql: a chore that requires a photo.
-- (The bucket itself is in 20261228000004, which this database cannot load.)
\set chapter '''6a000000-0000-0000-0000-000000000001'''
\set p2 '''bb000000-0000-0000-0000-000000000002'''
\set p3 '''bb000000-0000-0000-0000-000000000003'''

BEGIN;
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT save_chore_settings(:chapter, 'fines', true, 60, 'off', '{}');
SELECT save_chore(:chapter, NULL, 'Kitchen', '{}', true, true, 1000, 500, 10, 5, true) AS kitchen \gset
SELECT save_chore(:chapter, NULL, 'Halls', '{}', false, true, 1000, 500, 10, 5, true) AS halls \gset
SELECT add_chore_turn(:'kitchen', ARRAY[:p2, :p3]::uuid[], NULL, now() + interval '1 day', now() + interval '2 days') AS s1 \gset
SELECT add_chore_turn(:'halls', ARRAY[:p2]::uuid[], NULL, now() + interval '1 day', NULL) AS s2 \gset
SELECT id AS k2 FROM chore_turns WHERE slot_id = :'s1' AND person_id = :p2 \gset
SELECT id AS k3 FROM chore_turns WHERE slot_id = :'s1' AND person_id = :p3 \gset
SELECT id AS h2 FROM chore_turns WHERE slot_id = :'s2' \gset
SELECT '6a000000-0000-0000-0000-000000000001/turn/' || :'k2' || '/a.jpg' AS path2 \gset
SELECT '6a000000-0000-0000-0000-000000000001/turn/' || :'k3' || '/a.jpg' AS path3 \gset
SELECT '6a000000-0000-0000-0000-000000000001/turn/' || :'h2' || '/a.jpg' AS pathh \gset

-- ── who may add a photo ──
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(chore_photo_can_add(:'path2'), 'the person whose turn it is can add its photo');
SELECT t.ok(NOT chore_photo_can_add(:'path3'), 'but not one for someone else''s turn');
SELECT t.ok(NOT chore_photo_can_add(:'pathh'), 'nor for a chore that does not ask for a photo');
SELECT t.ok(NOT chore_photo_can_add('6a000000-0000-0000-0000-000000000002/turn/' || :'k2' || '/a.jpg') AND NOT chore_photo_can_add('x/y') AND NOT chore_photo_can_add(:'k2' || '.jpg'), 'nor anywhere outside the turn''s own folder');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(NOT chore_photo_can_add(:'path2'), 'a house manager cannot add a photo for someone');

-- ── marking done needs the photo ──
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows(format($$SELECT mark_chore_done(%L, NULL, NULL)$$, :'k2')) < 0, 'a photo chore cannot be marked done without a photo');
SELECT t.ok(t.rows(format($$SELECT mark_chore_done(%L, NULL, %L)$$, :'k2', :'path3')) < 0, 'nor with a photo from another turn''s folder');
SELECT t.ok(mark_chore_done(:'k2', NULL, :'path2') = 'waiting', 'with its own photo it is marked done');
SELECT t.ok((SELECT photo_path = :'path2' AND photo_taken_at IS NOT NULL FROM chore_turns WHERE id = :'k2'), 'the photo and its time are kept');
SELECT t.ok(NOT chore_photo_can_add(:'path2'), 'once marked, no further photo can be added');
SELECT mark_chore_done(:'h2', NULL, :'pathh');
SELECT t.ok((SELECT status = 'waiting' AND photo_path IS NULL FROM chore_turns WHERE id = :'h2'), 'a chore that asks for no photo keeps none');

-- ── who may see it ──
SELECT t.ok(chore_photo_can_see(:'path2'), 'the person who took it can see it');
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(NOT chore_photo_can_see(:'path2'), 'another member cannot, even one sharing the chore');
SELECT t.login('aa000000-0000-0000-0000-000000000004');
SELECT t.ok(NOT chore_photo_can_see(:'path2'), 'nor someone in another group');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(chore_photo_can_see(:'path2'), 'the house manager can');

-- ── undo, and sent back ──
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT undo_chore_done(:'k2');
SELECT t.ok((SELECT photo_path IS NULL FROM chore_turns WHERE id = :'k2') AND chore_photo_can_add(:'path2'), 'undo lets go of the photo, and a new one can be taken');
SELECT mark_chore_done(:'k2', NULL, :'path2');
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT send_chore_back(:'k2', 'Stove not wiped.', now() + interval '1 day');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT t.ok(t.rows(format($$SELECT mark_chore_done(%L, NULL, NULL)$$, :'k2')) < 0, 'a chore sent back needs a new photo too');

-- ── a picked-up chore ──
RESET ROLE;
UPDATE chore_turns SET due_at = now() - interval '1 hour' WHERE id = :'k3';
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT mark_chore_missed(:'k3');
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT claim_chore(:chapter, :'k3') AS c2 \gset
SELECT '6a000000-0000-0000-0000-000000000001/pickup/' || :'c2' || '/a.jpg' AS pathc \gset
SELECT t.ok(chore_photo_can_add(:'pathc') AND NOT chore_photo_can_add(:'path3'), 'whoever took a missed chore adds the photo under their claim, not under the missed turn');
SELECT t.ok(t.rows(format($$SELECT mark_pickup_done(%L, NULL, NULL)$$, :'c2')) < 0, 'a picked-up photo chore also needs its photo');
SELECT mark_pickup_done(:'c2', NULL, :'pathc');
SELECT t.ok((SELECT status = 'waiting' AND photo_path = :'pathc' FROM chore_pickups WHERE id = :'c2'), 'and is marked done with it');
SELECT t.login('aa000000-0000-0000-0000-000000000003');
SELECT t.ok(NOT chore_photo_can_see(:'pathc'), 'the person who missed the chore cannot see the pick-up photo');
ROLLBACK;

SELECT t.ok(NOT has_function_privilege('authenticated', 'chore_photo_is_fresh(text)', 'execute') AND NOT has_function_privilege('anon', 'chore_photo_can_add(text)', 'execute') AND NOT has_function_privilege('anon', 'chore_photo_can_see(text)', 'execute') AND NOT has_function_privilege('anon', 'mark_chore_done(uuid, text, text)', 'execute') AND NOT has_function_privilege('anon', 'mark_pickup_done(uuid, text, text)', 'execute'), 'the public key cannot call the photo functions');
