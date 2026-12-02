# Design decisions

Use an exact catalog match for a purchase because a partial title can identify the wrong game. Compare stock in code after retrieving live catalogs. A missing supplier response prevents a verified overall ranking.

Keep the write behind the existing inventory API. A database uniqueness constraint covers overlapping requests from separate manager processes. A portal-only double-click guard covers only one browser.

Bound thinking on the explicit purchase path. If the router emits no tool call, an explicit purchase command may start the read-only lookup. Supplier verification and the purchase tool still gate the write.
