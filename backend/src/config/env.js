import dotenv from "dotenv";

dotenv.config({ quiet: true });

const nodeEnv = process.env.NODE_ENV ?? "development";
const jwtSecret = process.env.JWT_SECRET;

if (!jwtSecret) {
  throw new Error(
    "JWT_SECRET is required. Copy backend/.env.example to backend/.env and set a long random value.",
  );
}

const parsedTokenDays = Number(process.env.AUTH_TOKEN_TTL_DAYS);

export const env = {
  nodeEnv,
  isProduction: nodeEnv === "production",
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017/khelo-league",
  corsOrigin: process.env.CORS_ORIGIN ?? "http://localhost:3000",
  jwtSecret,
  authTokenTtlDays:
    Number.isFinite(parsedTokenDays) && parsedTokenDays > 0 ? parsedTokenDays : 7,
  authCookieName: process.env.AUTH_COOKIE_NAME ?? "kl_token",
};
