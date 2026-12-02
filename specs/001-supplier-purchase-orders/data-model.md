# Data model

Order.id identifies the persisted purchase. Order.idempotencyKey is a required unique UUID v4. Order.sku, Order.product and Order.supplier are required strings of up to 255 characters. Order.quantity is an integer from 1 through 2147483647. Order.status starts as PENDING. Creation does not update the product table.
