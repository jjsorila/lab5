# Feature specification - Supplier purchase orders

## User scenarios and testing

### US1 - Place a purchase order (P1)
A store operator asks to order a game from the supplier with the most stock. Given supplier counts of 40, 75 and 25 for GTA 6, when the operator orders one copy, the portal confirms one pending order from Vanguard Wholesale, including its order number.

### US2 - Get trustworthy results (P1)
An operator can ask which supplier has the most stock without buying anything. When an explicit order has an unknown game, insufficient units or an unavailable catalog, explain the obstacle and create zero orders.

### US3 - Retry an interrupted submission (P1)
When a submission might already have succeeded, repeating it with the same request identity returns the original order. Two concurrent submissions with the same identity produce one record. Reusing the identity for different order details reports a conflict.

## Requirements

- FR-001. Accept an explicit purchase command for one catalog title or SKU and a positive whole quantity. Default to one copy.
- FR-002. Compare current stock across all configured suppliers before selecting a highest-stock supplier that can fill the order. Break a stock tie alphabetically by supplier name and create one order.
- FR-003. Create an internal pending purchase order. Report its stored identity, supplier, product, quantity and status after persistence succeeds.
- FR-004. Keep informational requests read-only. Stop when selection cannot be verified.
- FR-005. Reuse the request identity for the same normalized game title and quantity in the same tab, including after confirmation, intervening messages and page reloads. Show the original order number on replay. Enforce uniqueness for concurrent and sequential backend submissions.
- FR-006. Creating the order leaves on-hand stock unchanged. Receiving and sending orders to suppliers are outside this feature.

## Success criteria

The diagram example produces one pending order. Each US2 failure produces zero writes. Sequential and concurrent identical submissions produce one order per key, and a conflicting submission leaves the original intact.

## Assumptions

The portal operates locally with three configured supplier catalogs. Each newly completed purchase intent has its own request identity.
