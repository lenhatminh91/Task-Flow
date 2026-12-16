// Loads .env if present (built into Node 21.7+), then exposes settings.
try {
  process.loadEnvFile();
} catch {
  /* no .env file: defaults below are used */
}

export const config = {
  port: Number(process.env.PORT) || 3000,
  jwtSecret: process.env.JWT_SECRET || 'dev-only-secret-change-me',
  dbFile: process.env.DB_FILE || 'taskflow.db',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
};
