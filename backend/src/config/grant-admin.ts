// Makes an existing account a platform admin: npm run admin:grant -- you@example.com
// Add --revoke to take it away.

import "dotenv/config";

import { setUserRole } from "../repositories/user.repository.js";
import { closeDatabase } from "./database.js";

const email = process.argv
  .slice(2)
  .find((arg) => !arg.startsWith("--"))
  ?.toLowerCase();
const role = process.argv.includes("--revoke") ? "USER" : "ADMIN";

if (!email) {
  console.error("Usage: npm run admin:grant -- you@example.com [--revoke]");
  process.exit(1);
}

const changed = await setUserRole(email, role);
console.log(changed ? `${email} is now ${role}` : `No account uses ${email}`);
await closeDatabase();
process.exit(changed ? 0 : 1);
