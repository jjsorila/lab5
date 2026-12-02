# Project Constitution

These principles govern current and future labs. Each lab's plan defines its features, patterns, and implementation details. Future plans may explicitly extend the architecture while preserving existing behavior or documenting necessary changes.

## 1. Build on a consistent foundation

Use the established Node.js ESM, Express, React/Vite, PostgreSQL/Sequelize, and Ollama foundation. Keep database access, external services, orchestration, prompts, and presentation separate. Add infrastructure only when the lab requires it.

## 2. Keep agents focused and reusable

Give each agent a clear responsibility. Where needed, routers delegate and planners coordinate dependent steps; independent work may run in parallel. Extend through common agent interfaces and registries, service factories, dependency injection, repositories, and reusable execution guardrails. Avoid unrelated rewrites.

## 3. Ground facts in evidence

Use verified tool results and retrieved documents for factual claims. History may resolve references, but must not supply current facts. Code computes calculations, filters, and rankings. Preserve the correct product, supplier, field, value, policy conditions, and requested scope. Distinguish missing, zero, ambiguous, and unavailable results; preserve ties and partial-data warnings.

Use direct formatting where sufficient. When a model writes from evidence, check factual associations and use a readable verified-data fallback when checks fail. Do not claim guaranteed zero hallucinations.

## 4. Communicate naturally

Be concise, direct, and helpful. Give models freedom over wording and useful structure while preserving factual boundaries. Answer what was asked, clarify genuine ambiguity, and explain limitations honestly. Keep evidence references internal by default unless requested. Avoid robotic templates, unnecessary source announcements, unrelated catalog dumps, and repeated explanations.

## 5. Execute reliably

Validate inputs, plans, tool names, and arguments. Bound history, execution, requests, and retries; respect cancellation and safe file access. Skip unnecessary work and isolate service failures. Preserve verified partial results without presenting them as complete or claiming an unsupported overall winner.

## 6. Keep configuration portable

Use one root `.env`, documented by `.env.example`. Keep models, service endpoints, and database settings configurable. Respect user-approved configuration and tracking choices. Preserve portable startup, environment reload behavior, and idempotent seeding that does not overwrite existing data. Detailed defaults belong in lab plans.

## 7. Represent capabilities honestly

Backend-driven health and status events must reflect actual agents and work, including parallel or ordered stages. Do not claim an action occurred without successful execution. Current labs are read-only; future action capabilities must be explicitly defined in their plans. Estimates are not guarantees.

## 8. Verify meaningful behavior

Use backend Vitest tests with at least 90% coverage for statements, branches, functions, and lines; show summary metrics without uncovered-line listings. Test factual correctness, workflows, failures, and regressions. Frontend coverage is separate; basic UI checks suffice unless the task requires more. Record actual results, preserve unrelated user work, and close verification processes. Publishing or pushing changes requires a corresponding request.

## Reference plans

- [Lab 1](<Lab 1 PLAN.md>): tool use and the inventory foundation.
- [Lab 2](<Lab 2 PLAN.md>): routing and supplier integration.
- [Lab 3](<Lab 3 PLAN.md>): grounded FAQ retrieval and customer support.
- [Lab 4](<Lab 4 PLAN.md>): dependent planning and reports.
