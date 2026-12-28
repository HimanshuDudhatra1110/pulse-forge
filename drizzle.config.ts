import { defineConfig } from "drizzle-kit";

// Used by `npm run db:generate`. Migrations are applied by src/config/migrate.ts.
export default defineConfig({
  dialect: "mysql",
  schema: "./src/models/*.model.ts",
  out: "./drizzle",
});
