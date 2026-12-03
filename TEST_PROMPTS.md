# Lab 5 test prompts and verified responses

All 10 prompts passed in a headless Chrome rehearsal using the portal and bundled supplier catalogs. Each prompt was entered in the composer and submitted with Send. The visible reply and order count were checked after each submission. Seven prompts created one pending order each. The other three stopped after the supplier lookup and created no order. The order numbers below came from the temporary test database and may differ in the portal.

| # | Prompt | Verified response | Browser time |
|---|---|---|---|
| 1 | Create an Order for GTA6 for supplier with most stock | Order #1 is PENDING: 1 × GTA 6 from Vanguard Wholesale. | 42 s |
| 2 | Please order 2 copies of Elden Ring | Order #2 is PENDING: 2 × Elden Ring from Apex Supply. | 23 s |
| 3 | Place a purchase order for 3 units of Call of Duty from the supplier with the highest stock | Order #3 is PENDING: 3 × Call of Duty from Nexus Distribution. | 28 s |
| 4 | Order Rainbow Six | Order #4 is PENDING: 1 × Rainbow Six from Apex Supply. | 25 s |
| 5 | Order 100 copies of Hogwarts Legacy | No supplier has enough stock for this order. | 20 s |
| 6 | Order Minecraft | None of our suppliers list Minecraft, so I couldn’t place the order. | 14 s |
| 7 | Please place an order for GAME-COD | Order #5 is PENDING: 1 × Call of Duty from Nexus Distribution. | 30 s |
| 8 | Order 30 copies of Hogwarts Legacy | Order #6 is PENDING: 30 × Hogwarts Legacy from Vanguard Wholesale. | 24 s |
| 9 | Order 61 copies of Elden Ring | No supplier has enough stock for this order. | 19 s |
| 10 | Make me a purchase order for 4 copies of GTA 6 | Order #7 is PENDING: 4 × GTA 6 from Vanguard Wholesale. | 27 s |

With PostgreSQL and Ollama running, execute `node --env-file=.env scripts/verify-lab5.js` from the project root to repeat the checks. The [verification script](scripts/verify-lab5.js) checks each reply, agent route, tool call and database outcome, then removes its temporary schema.

Browser times are rounded from clicking Send until the reply finished rendering. Row 6 was timed in a separate browser check after the missing-game reply changed. These measurements describe the recorded runs and may vary during recording. To repeat the browser rehearsal with local Chrome, run `node --env-file=.env scripts/verify-lab5-browser.js`.

## Duplicate submission check

In a separate Chrome run, sending **Order GTA6** twice returned order #1 both times. The second reply read “Order #1 already exists for 1 × GTA 6. No duplicate was created.” Changing the quantity to two created order #2. After refreshing the tab, **Please place an order for GTA 6** returned order #1 again. The four submissions produced two rows.

Repeat this check with `node --env-file=.env scripts/verify-lab5-browser.js --duplicate`.
