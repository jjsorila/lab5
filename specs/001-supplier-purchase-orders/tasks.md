# Tasks - Supplier purchase orders

This checklist traces the existing Lab 5 implementation to the feature specification.

## Foundation
- [x] T001 Configure the three agent models in .env.example and enable router thinking in inventory-manager/src/services/routerAgent/routerAgentService.js.
- [x] T002 Enforce the fields and constraints in data-model.md for Order.idempotencyKey, Order.sku, Order.product, Order.supplier, Order.quantity and Order.status in inventory-be/src/models/Order.js.

## US1 - Place an order
- [x] T003 [US1] Sequence lookup and purchase in inventory-manager/src/services/orderWorkflow.js and select the highest-stock exact match in inventory-manager/src/services/supplierAgent/supplierAgentService.js.
- [x] T004 [US1] Submit the verified payload through inventory-manager/src/services/orderAgentService.js and return the persisted order through inventory-be/src/app.js.

## US2 - Handle uncertainty
- [x] T005 [US2] Exercise informational prompts, failed lookups, insufficient units and tied leaders in inventory-manager/tests/services/orderWorkflow.test.js.

## US3 - Retry safely
- [x] T006 [US3] Generate and reuse the interrupted request key in inventory-fe/src/App.jsx.
- [x] T007 [US3] Verify same-key replay, payload conflict and concurrent submissions in scripts/verify-lab5.js.

## Dependencies
T002 enables T004. T003 and T004 establish the successful path for T005 and T007. T006 carries request identity from the portal across that path.
