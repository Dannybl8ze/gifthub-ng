-- Supabase only. Run once in the SQL Editor, after db/schema.sql.
-- Creates the limited role the website signs in as. It can read, add and update rows,
-- but cannot delete them or change the tables. It has no password until you run the line
-- printed by scripts/supabase-credentials.mjs, so it can't be used before then.

CREATE ROLE gifthub_app WITH LOGIN;

GRANT USAGE ON SCHEMA shop TO gifthub_app;
GRANT SELECT, INSERT, UPDATE ON shop.orders TO gifthub_app;
GRANT SELECT, INSERT, UPDATE ON shop.support_messages TO gifthub_app;

-- Row level security lets only this role see rows, so customer details stay private even if
-- the "shop" schema is ever switched on in Supabase's Data API.
ALTER TABLE shop.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE shop.support_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY website ON shop.orders TO gifthub_app USING (true) WITH CHECK (true);
CREATE POLICY website ON shop.support_messages TO gifthub_app USING (true) WITH CHECK (true);
