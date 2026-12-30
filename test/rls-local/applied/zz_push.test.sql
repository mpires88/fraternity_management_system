-- Phase 27.3: phone notifications.
-- Fixture: bb…01 admin, bb…02 member, both in the chapter.
BEGIN;
INSERT INTO platform_settings (id, product_name) VALUES (true, 'Chapter Portal') ON CONFLICT DO NOTHING;
SELECT t.ok((SELECT push_enabled FROM platform_settings) IS FALSE, 'phone notifications are off for the site to start');

SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT save_push_subscription('https://fcm.googleapis.com/fcm/send/phone-a', 'key-a', 'auth-a', 'Pixel');
SELECT t.ok(t.rows('SELECT 1 FROM push_subscriptions') = 1, 'a person turns it on for a device and sees that device');
SELECT save_push_subscription('https://fcm.googleapis.com/fcm/send/phone-a', 'key-a2', 'auth-a2', 'Pixel');
SELECT t.ok(t.rows('SELECT 1 FROM push_subscriptions WHERE p256dh = ''key-a2''') = 1, 'turning it on again replaces the row, it does not add one');
SELECT t.ok(t.rows('INSERT INTO push_subscriptions (person_id, endpoint, p256dh, auth) VALUES (''bb000000-0000-0000-0000-000000000002'', ''https://x.example/1'', ''k'', ''a'') RETURNING 1') = -1, 'rows cannot be written directly');
SELECT t.ok(t.rows('UPDATE push_subscriptions SET person_id = ''bb000000-0000-0000-0000-000000000001'' RETURNING 1') = -1, 'or pointed at someone else');
SELECT t.ok(t.rows('SELECT save_push_subscription(''http://plain.example/x'', ''k'', ''a'')') = -1, 'an address that is not https is refused');
SELECT t.ok(t.rows('UPDATE platform_settings SET push_enabled = true RETURNING 1') <= 0, 'a member cannot turn the site switch on');

-- The admin sees none of it, and cannot remove the member's device.
SELECT t.login('aa000000-0000-0000-0000-000000000001');
SELECT t.ok(t.rows('SELECT 1 FROM push_subscriptions') = 0, 'an admin does not see other people''s devices');
SELECT t.ok(delete_push_subscription('https://fcm.googleapis.com/fcm/send/phone-a') IS FALSE, 'and cannot turn one off');
-- The same browser, a different person: the device moves to them.
SELECT save_push_subscription('https://fcm.googleapis.com/fcm/send/phone-a', 'key-b', 'auth-b');
RESET ROLE;
SELECT t.ok((SELECT person_id FROM push_subscriptions WHERE endpoint LIKE '%phone-a') = 'bb000000-0000-0000-0000-000000000001', 'a device belongs to whoever turned it on last');
SELECT t.ok((SELECT count(*) FROM push_subscriptions) = 1, 'so the first person no longer gets notifications there');

-- Ten devices at most.
SELECT t.login('aa000000-0000-0000-0000-000000000002');
SELECT save_push_subscription('https://fcm.googleapis.com/fcm/send/d' || n, 'k', 'a') FROM generate_series(1, 12) n;
SELECT t.ok(t.rows('SELECT 1 FROM push_subscriptions') = 10, 'a person keeps their ten newest devices');
SELECT t.ok(delete_push_subscription((SELECT endpoint FROM push_subscriptions LIMIT 1)), 'a person turns it off on a device');
SELECT t.ok(t.rows('SELECT 1 FROM push_subscriptions') = 9, 'and that device is gone');
RESET ROLE;

SELECT t.platform_admin('aa000000-0000-0000-0000-000000000009');
SELECT t.login('aa000000-0000-0000-0000-000000000009');
SELECT t.ok(t.rows('UPDATE platform_settings SET push_enabled = true RETURNING 1') = 1, 'a platform admin turns the site switch on');
SELECT t.ok(t.rows('SELECT 1 FROM push_subscriptions') = 0, 'and still sees nobody''s devices');
RESET ROLE;
ROLLBACK;
