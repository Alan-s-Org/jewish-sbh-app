import { applyD1Migrations } from "cloudflare:test";
import { env } from "cloudflare:workers";

// Chaque fichier de test a sa propre base D1 isolée : on y applique les migrations.
await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
