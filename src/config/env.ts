import { config } from "dotenv";

config();

export const env = {
  PORT: Number(process.env.PORT ?? 3000),
  JWT_SECRET: process.env.JWT_SECRET ?? "dev-secret",
  DATABASE_URL: process.env.DATABASE_URL ?? "file:./dev.db"
};
