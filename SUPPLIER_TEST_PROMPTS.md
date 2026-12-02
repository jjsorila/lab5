# Supplier Agent browser checks

All six prompts passed in headless Chrome with the bundled catalogs. Each visible reply matched the catalog facts, and the chat response identified the Supplier Agent as the only delegated specialist. The order count stayed unchanged. Times are rounded from clicking Send to the completed reply and include routing and model execution.

| # | Prompt | Verified response | Response time |
|---|---|---|---|
| 1 | Which supplier has the most copies of GTA 6? | Vanguard Wholesale leads with 75 copies of GTA 6. | 22 s |
| 2 | Who offers the lowest wholesale price for Elden Ring? | Nexus Distribution quotes the lowest price for Elden Ring at $37.99 per copy. | 26 s |
| 3 | Which supplier can deliver GTA 6 fastest? | Vanguard Wholesale and Nexus Distribution share the shortest lead time for GTA 6 (1 day). | 26 s |
| 4 | Does any supplier carry Minecraft? | None of the suppliers list Minecraft. | 27 s |
| 5 | List all supplies from Apex Supply | Apex Supply lists GTA 6, Elden Ring, Hogwarts Legacy, Rainbow Six, and Call of Duty. | 23 s |
| 6 | Which supplier offers the lowest price for Rainbow Six? | Nexus Distribution quotes the lowest price for Rainbow Six at $17.50 per copy. Out of stock at Nexus Distribution. | 31 s |

Repeat the browser run with PostgreSQL and Ollama running using `node --env-file=.env scripts/verify-lab5-browser.js --suppliers`.
