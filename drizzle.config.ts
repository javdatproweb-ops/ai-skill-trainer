import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

config({ path: ".env" });

const migrationUrl =
  process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;

if (!migrationUrl) {
  throw new Error(
    "Укажите DATABASE_URL_UNPOOLED или DATABASE_URL в .env для выполнения миграций Neon"
  );
}

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: migrationUrl,
  },
});
