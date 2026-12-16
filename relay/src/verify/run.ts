// CLI: VERIFY_BASE_URL=https://<DOMAIN> [VERIFY_AUTH_BASE_URL=...] [VERIFY_TOKEN=...] npm run verify:deployment
import { formatResults, runDeploymentChecks } from "./checks.js";

const baseUrl = process.env.VERIFY_BASE_URL;
if (!baseUrl) {
  console.error("VERIFY_BASE_URL is required, e.g. https://display.example.org");
  process.exit(2);
}
const results = await runDeploymentChecks({
  baseUrl,
  authBaseUrl: process.env.VERIFY_AUTH_BASE_URL || undefined,
  token: process.env.VERIFY_TOKEN || undefined,
});
console.log(formatResults(results));
process.exit(results.some((r) => r.status === "fail") ? 1 : 0);
