# Verify Lab 5

With dependencies installed and PostgreSQL and Ollama running, use the root .env settings. Run npm start and submit **Create an order for GTA6 for supplier with most stock**. With the bundled catalogs, expect one pending order from Vanguard Wholesale.

For a repeatable check without leaving a purchase order in the application database, run node --env-file=.env scripts/verify-lab5.js. It starts fixture HTTP services, uses the installed models and checks replay, conflicts and concurrent requests in a temporary database schema. Run npm run test:coverage for failure paths and existing agent regressions.
