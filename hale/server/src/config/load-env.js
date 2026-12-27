// Loads variables from server/.env into process.env (local development only).
// Uses Node's built-in loader, so no "dotenv" package is needed.
// On Render the variables come from the dashboard, so a missing file is fine.
try {
  process.loadEnvFile();
} catch {
  // No .env file: rely on the real environment.
}
