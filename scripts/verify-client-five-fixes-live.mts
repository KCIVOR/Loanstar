import nextEnv from "@next/env";
import { spawnSync } from "node:child_process";
import { loadDocRenderConfig } from "../src/lib/documents/render/engine-config";

// Read-only database/template inspection and external PDF renders. Credentials
// stay in the local environment and are never written to the test log.
nextEnv.loadEnvConfig(process.cwd());
if (process.env.NEXT_PUBLIC_SUPABASE_URL !== "https://ddsvqjaknuniekygpbdr.supabase.co") {
  throw new Error("This verification command requires the Loanstar staging environment");
}
if (!process.env.SUPABASE_SERVICE_ROLE_KEY) throw new Error("Staging service credentials required");
const config = await loadDocRenderConfig();
if (!config.connection.url) throw new Error("Configured staging Gotenberg connection required");
const result = spawnSync(process.execPath, [
  "--import", "tsx", "--test", "src/lib/**/__tests__/*.mts",
], {
  stdio: "inherit",
  env: {
    ...process.env,
    GOTENBERG_URL: config.connection.url,
    GOTENBERG_BASIC_AUTH_USER: config.connection.user,
    GOTENBERG_BASIC_AUTH_PASS: config.connection.pass,
  },
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
