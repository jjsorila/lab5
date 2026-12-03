# Lab 5 implementation specification

A portal user can create an internal purchase order for a single catalog game from the supplier with the most available units. The diagram's example orders one copy. Explicit quantities use positive whole numbers. Receiving and supplier fulfillment are separate operations.

| Acceptance case | Expected outcome |
| --- | --- |
| Create an order for GTA6 for the supplier with the most stock | Thinking router delegates to Supplier, then Order. The portal displays the stored order number, quantity, supplier and PENDING status. |
| Ask which supplier has the most stock, or ask how to order | Existing read-only routes handle the question. No order is created. |
| Unknown title, insufficient units or unavailable supplier | Explain the obstacle and stop before placing an order. |
| Two suppliers tie for the most stock and can fill the order | Automatically place one order with the alphabetically first supplier. |
| Retry the same request, including concurrent submissions | Portal reuses its UUID. PostgreSQL enforces uniqueness. First creation returns 201, replay returns 200 with the same order. Conflicting reuse returns 409. |
| Place a purchase order | Inventory-BE alone writes the orders table. Inventory stock stays unchanged. |

Router uses qwen3:4b with thinking enabled. Supplier uses qwen2.5:3b and live supplier catalogs. Order uses llama3.2:3b and a single backend API tool. Models select actions. Application code verifies the request, ranks stock and supplies the write arguments.

## Run and verify

Start PostgreSQL and Ollama, then run `npm start` from the project root. Startup creates the orders table through Sequelize. The configured models must be available locally.

Try **Create an order for GTA6 for the supplier with the most stock** or **Order 2 copies of Elden Ring**. Both use the highest-stock supplier. An explicit order command is required. Repeating a purchase for the same normalized title and quantity in the same tab reuses its key, including after confirmation and page refresh. A different quantity has its own key.

Run `npm run test:coverage` for automated checks. Run `node --env-file=.env scripts/verify-lab5.js` for the live acceptance test with Ollama, the three fixture catalogs served over HTTP, and a temporary PostgreSQL schema that is removed afterward. It checks the streamed confirmation, persisted order, duplicate key, conflicting payload and concurrent submissions.

The router bounds thinking for explicit orders. If the thinking budget ends before a tool call, an exact order command may still start a read-only supplier lookup. Supplier verification and the Order Agent's tool call are required before submission.

The GitHub Spec Kit feature contains the [specification](specs/001-supplier-purchase-orders/spec.md), [implementation plan](specs/001-supplier-purchase-orders/plan.md) and [task checklist](specs/001-supplier-purchase-orders/tasks.md).
