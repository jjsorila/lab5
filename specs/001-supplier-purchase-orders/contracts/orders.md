# Purchase order HTTP contract

POST /orders with a UUID v4 Idempotency-Key header and JSON body containing sku, product, supplier and quantity.

| Outcome | HTTP result |
| --- | --- |
| First valid submission | 201 and persisted order |
| Same key and same details | 200 and original order |
| Same key with different details | 409 |
| Invalid key or payload | 400 |
