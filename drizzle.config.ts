import { defineConfig } from "drizzle-kit";
import * as dotenv from "dotenv";

dotenv.config({ path: ".env.local" });

export default defineConfig({
  dialect: "postgresql",
  schema: ["./src/db/schema.ts", "./src/modules/documentos/infrastructure/schema.ts"],
  out: "./drizzle/migrations",
  dbCredentials: {
    url: process.env.DATABASE_MIGRATION_URL!,
  },
});

