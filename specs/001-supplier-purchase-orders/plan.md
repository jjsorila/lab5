# Implementation plan - Supplier purchase orders

## Summary
The portal gives each submission a UUID. The router recognizes an explicit purchase command, delegates a read-only stock comparison, then delegates submission of the verified order. The database makes the final duplicate decision.

## Technical context
React/Vite portal, Node.js manager, Ollama, three supplier HTTP catalogs, Express inventory backend and PostgreSQL through Sequelize. Qwen3:4b thinks during routing, Qwen2.5:3b selects the supplier lookup, and Llama3.2:3b selects the purchase tool.

## Constitution check
Code ranks real catalog rows and builds the write payload. Only Inventory-BE persists an order. Health and status events identify the active agents. Verify the existing backend coverage threshold and run the live acceptance check in an isolated schema.

## Project structure
- Portal submission and retry identity live in inventory-fe/src/App.jsx.
- Routing and sequential delegation live in inventory-manager/src/services/routerAgent/ and orderWorkflow.js under services.
- Supplier selection lives in supplierAgent/supplierAgentService.js. Order submission lives in orderAgentService.js.
- Inventory-BE exposes the contract in src/app.js and enforces uniqueness through src/models/Order.js.

## Verification
Run the commands in quickstart.md. Match the outcomes to US1 through US3 in spec.md.
