BEGIN;
CREATE SCHEMA IF NOT EXISTS apex_store;
REVOKE ALL ON SCHEMA apex_store FROM PUBLIC;
CREATE TABLE IF NOT EXISTS apex_store.workspace (id integer PRIMARY KEY CHECK(id=1),payload jsonb,revision bigint NOT NULL DEFAULT 0);
INSERT INTO apex_store.workspace(id) VALUES (1) ON CONFLICT DO NOTHING;
COMMIT;
