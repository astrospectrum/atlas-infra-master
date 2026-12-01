-- Runtime grants of atlas_infra_app in database atlas_infra, run by the migrate Job as
-- atlas_infra_owner after the kysely migrations and the seed (deploy/k8s/migrate). Whole tables
-- only, never column lists; the default privileges cover tables a later migration creates.
-- Idempotent.
GRANT USAGE ON SCHEMA public TO atlas_infra_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO atlas_infra_app;
GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public TO atlas_infra_app;
ALTER DEFAULT PRIVILEGES FOR ROLE atlas_infra_owner IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO atlas_infra_app;
ALTER DEFAULT PRIVILEGES FOR ROLE atlas_infra_owner IN SCHEMA public
  GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO atlas_infra_app;
-- Kysely's own bookkeeping belongs to the migrations only.
REVOKE ALL ON TABLE public.kysely_migration, public.kysely_migration_lock FROM atlas_infra_app;
