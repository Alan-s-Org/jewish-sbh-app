-- Données de développement (base locale seulement) : pnpm --filter @sbh/api db:seed:local
-- Connexion : POST /auth/dev { "name": "Rav" } retrouve le compte dev:rav ci-dessous.
-- Les dates sont relatives au moment du seed. Le Lot E remplace les pages par le vrai contenu.
DELETE FROM call_responses; DELETE FROM calls; DELETE FROM event_responses; DELETE FROM events;
DELETE FROM relays; DELETE FROM sessions; DELETE FROM users WHERE apple_sub LIKE 'dev:%'; DELETE FROM pages;

INSERT INTO users (id, apple_sub, name, phone, lang, role, resident, directory_consent, created_at, updated_at) VALUES
  ('0193a000-0000-7000-8000-000000000001', 'dev:rav', 'Rav', '+590 690 00 00 01', 'fr', 'rav', 1, 1, (unixepoch() * 1000), (unixepoch() * 1000)),
  ('0193a000-0000-7000-8000-000000000002', 'dev:admin1', 'Admin Léa', '+590 690 00 00 02', 'fr', 'admin', 1, 1, (unixepoch() * 1000), (unixepoch() * 1000)),
  ('0193a000-0000-7000-8000-000000000003', 'dev:admin2', 'Admin Yossi', '+590 690 00 00 03', 'fr', 'admin', 1, 1, (unixepoch() * 1000), (unixepoch() * 1000)),
  ('0193a000-0000-7000-8000-000000000004', 'dev:mendel', 'Mendel', '+590 690 00 00 04', 'fr', 'member', 0, 0, (unixepoch() * 1000), (unixepoch() * 1000)),
  ('0193a000-0000-7000-8000-000000000005', 'dev:david', 'David', '+590 690 00 00 05', 'fr', 'member', 1, 1, (unixepoch() * 1000), (unixepoch() * 1000)),
  ('0193a000-0000-7000-8000-000000000006', 'dev:sarah', 'Sarah', '+590 690 00 00 06', 'en', 'member', 1, 1, (unixepoch() * 1000), (unixepoch() * 1000)),
  ('0193a000-0000-7000-8000-000000000007', 'dev:levi', 'Levi', '+590 690 00 00 07', 'fr', 'member', 0, 0, (unixepoch() * 1000), (unixepoch() * 1000)),
  ('0193a000-0000-7000-8000-000000000008', 'dev:rachel', 'Rachel', '+590 690 00 00 08', 'fr', 'member', 1, 1, (unixepoch() * 1000), (unixepoch() * 1000)),
  ('0193a000-0000-7000-8000-000000000009', 'dev:yaakov', 'Yaakov', '+590 690 00 00 09', 'fr', 'member', 1, 1, (unixepoch() * 1000), (unixepoch() * 1000)),
  ('0193a000-0000-7000-8000-000000000010', 'dev:hanna', 'Hanna', '+590 690 00 00 10', 'en', 'member', 0, 0, (unixepoch() * 1000), (unixepoch() * 1000)),
  ('0193a000-0000-7000-8000-000000000011', 'dev:eli', 'Eli', '+590 690 00 00 11', 'fr', 'member', 1, 1, (unixepoch() * 1000), (unixepoch() * 1000)),
  ('0193a000-0000-7000-8000-000000000012', 'dev:miriam', 'Miriam', '+590 690 00 00 12', 'fr', 'member', 0, 0, (unixepoch() * 1000), (unixepoch() * 1000)),
  ('0193a000-0000-7000-8000-000000000013', 'dev:nathan', 'Nathan', '+590 690 00 00 13', 'fr', 'member', 1, 1, (unixepoch() * 1000), (unixepoch() * 1000));

-- Mendel : relais pendant 30 jours. Levi : séjour en cours (« J'arrive à St Barth »).
INSERT INTO relays (id, user_id, starts_at, ends_at, created_by, created_at) VALUES ('0193a000-0000-7000-8000-000000000101', '0193a000-0000-7000-8000-000000000004', (unixepoch() * 1000) - 86400000, (unixepoch() * 1000) + 30 * 86400000, '0193a000-0000-7000-8000-000000000001', (unixepoch() * 1000));
UPDATE users SET arrival_at = (unixepoch() * 1000) - 2 * 86400000, departure_at = (unixepoch() * 1000) + 7 * 86400000 WHERE id = '0193a000-0000-7000-8000-000000000007';

-- Un appel ouvert (7 réponses) et un appel confirmé.
INSERT INTO calls (id, prayer, starts_at, place, note, kaddish, audience, status, confirmed_at, created_by, created_at, updated_at) VALUES
  ('0193a000-0000-7000-8000-000000000201', 'mincha_maariv', (unixepoch() * 1000) + 3 * 3600000, 'Synagogue, Gustavia', 'Kaddish pour un yahrzeit', 1, 'on_island', 'open', NULL, '0193a000-0000-7000-8000-000000000001', (unixepoch() * 1000), (unixepoch() * 1000)),
  ('0193a000-0000-7000-8000-000000000202', 'shacharit', (unixepoch() * 1000) + 20 * 3600000, 'Synagogue, Gustavia', '', 0, 'on_island', 'confirmed', (unixepoch() * 1000), '0193a000-0000-7000-8000-000000000004', (unixepoch() * 1000), (unixepoch() * 1000));
INSERT INTO call_responses (call_id, user_id, answer, responded_at) VALUES
  ('0193a000-0000-7000-8000-000000000201', '0193a000-0000-7000-8000-000000000001', 'yes', (unixepoch() * 1000)),
  ('0193a000-0000-7000-8000-000000000201', '0193a000-0000-7000-8000-000000000002', 'yes', (unixepoch() * 1000)),
  ('0193a000-0000-7000-8000-000000000201', '0193a000-0000-7000-8000-000000000003', 'yes', (unixepoch() * 1000)),
  ('0193a000-0000-7000-8000-000000000201', '0193a000-0000-7000-8000-000000000004', 'yes', (unixepoch() * 1000)),
  ('0193a000-0000-7000-8000-000000000201', '0193a000-0000-7000-8000-000000000005', 'yes', (unixepoch() * 1000)),
  ('0193a000-0000-7000-8000-000000000201', '0193a000-0000-7000-8000-000000000006', 'yes', (unixepoch() * 1000)),
  ('0193a000-0000-7000-8000-000000000201', '0193a000-0000-7000-8000-000000000007', 'yes', (unixepoch() * 1000)),
  ('0193a000-0000-7000-8000-000000000201', '0193a000-0000-7000-8000-000000000008', 'no', (unixepoch() * 1000)),
  ('0193a000-0000-7000-8000-000000000202', '0193a000-0000-7000-8000-000000000001', 'yes', (unixepoch() * 1000)),
  ('0193a000-0000-7000-8000-000000000202', '0193a000-0000-7000-8000-000000000002', 'yes', (unixepoch() * 1000)),
  ('0193a000-0000-7000-8000-000000000202', '0193a000-0000-7000-8000-000000000003', 'yes', (unixepoch() * 1000)),
  ('0193a000-0000-7000-8000-000000000202', '0193a000-0000-7000-8000-000000000004', 'yes', (unixepoch() * 1000)),
  ('0193a000-0000-7000-8000-000000000202', '0193a000-0000-7000-8000-000000000005', 'yes', (unixepoch() * 1000)),
  ('0193a000-0000-7000-8000-000000000202', '0193a000-0000-7000-8000-000000000006', 'yes', (unixepoch() * 1000)),
  ('0193a000-0000-7000-8000-000000000202', '0193a000-0000-7000-8000-000000000007', 'yes', (unixepoch() * 1000)),
  ('0193a000-0000-7000-8000-000000000202', '0193a000-0000-7000-8000-000000000008', 'yes', (unixepoch() * 1000)),
  ('0193a000-0000-7000-8000-000000000202', '0193a000-0000-7000-8000-000000000009', 'yes', (unixepoch() * 1000)),
  ('0193a000-0000-7000-8000-000000000202', '0193a000-0000-7000-8000-000000000010', 'yes', (unixepoch() * 1000));

INSERT INTO events (id, title_fr, title_en, body_fr, body_en, starts_at, ends_at, place, created_by, created_at, updated_at) VALUES
  ('0193a000-0000-7000-8000-000000000301', 'Dîner de Shabbat', 'Shabbat dinner', 'Dîner communautaire après l''office.', 'Community dinner after services.', (unixepoch() * 1000) + 4 * 86400000, NULL, 'Centre communautaire', '0193a000-0000-7000-8000-000000000001', (unixepoch() * 1000), (unixepoch() * 1000)),
  ('0193a000-0000-7000-8000-000000000302', 'Cours du mardi', 'Tuesday class', 'Paracha de la semaine.', 'Weekly Torah portion.', (unixepoch() * 1000) + 2 * 86400000, NULL, 'Synagogue, Gustavia', '0193a000-0000-7000-8000-000000000002', (unixepoch() * 1000), (unixepoch() * 1000));
INSERT INTO event_responses (event_id, user_id, answer, responded_at) VALUES
  ('0193a000-0000-7000-8000-000000000301', '0193a000-0000-7000-8000-000000000004', 'yes', (unixepoch() * 1000)),
  ('0193a000-0000-7000-8000-000000000301', '0193a000-0000-7000-8000-000000000005', 'yes', (unixepoch() * 1000)),
  ('0193a000-0000-7000-8000-000000000301', '0193a000-0000-7000-8000-000000000006', 'maybe', (unixepoch() * 1000)),
  ('0193a000-0000-7000-8000-000000000301', '0193a000-0000-7000-8000-000000000007', 'no', (unixepoch() * 1000)),
  ('0193a000-0000-7000-8000-000000000301', '0193a000-0000-7000-8000-000000000008', 'yes', (unixepoch() * 1000));

INSERT INTO pages (slug, kind, position, title_fr, title_en, body_fr, body_en, review_status, updated_at) VALUES
  ('contact', 'info', 1, 'Contact', 'Contact', 'Téléphone et WhatsApp : +590 690 71 21 37', 'Phone and WhatsApp: +590 690 71 21 37', 'to_review', (unixepoch() * 1000)),
  ('horaires', 'info', 2, 'Horaires des offices', 'Service times', 'À compléter par l''équipe.', 'To be filled in by the team.', 'to_review', (unixepoch() * 1000)),
  ('dons', 'info', 3, 'Faire un don', 'Donate', '[Faire un don sur le site](https://www.jewishsbh.com)', '[Donate on the website](https://www.jewishsbh.com)', 'to_review', (unixepoch() * 1000));
