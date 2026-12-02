import { createSupplierAgentService } from '../inventory-manager/src/services/supplierAgent/supplierAgentService.js';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import express from 'express';
import { createDatabase } from '../inventory-be/src/config/database.js';
import { defineOrder } from '../inventory-be/src/models/Order.js';
import { createApp } from '../inventory-be/src/app.js';
import { createApp as manager } from '../inventory-manager/src/app.js';
import { createSupplierClientService } from '../inventory-manager/src/services/supplierClientService.js';
import { createRouterAgentService } from '../inventory-manager/src/services/routerAgent/routerAgentService.js';
import { createOrderWorkflow } from '../inventory-manager/src/services/orderWorkflow.js';
import { createOllamaService } from '../inventory-manager/src/services/ollamaService.js';

const db = createDatabase();
const schema = 'lab5_verify_' + crypto.randomUUID().replaceAll('-', '');
const servers = [];
async function serve(app) {
  const server = app.listen(0, '127.0.0.1');
  servers.push(server);
  await once(server, 'listening');
  return 'http://127.0.0.1:' + server.address().port;
}
let created = false;
try {
  await db.createSchema(schema);
  created = true;
  const Order = defineOrder(db).schema(schema);
  await Order.sync();
  const url = await serve(createApp({ Order }));
  const suppliers = [];
  for (const [id,name] of [['apex-supply','Apex Supply'],['vanguard-wholesale','Vanguard Wholesale'],['nexus-distribution','Nexus Distribution']]) {
    const catalog = JSON.parse(await readFile(new URL('../suppliers/' + id + '.json', import.meta.url)));
    suppliers.push({ id, name, url: await serve(express().get('/products', (_, res) => res.json(catalog.products))) });
  }
  const ollamaService = createOllamaService();
  const orderWorkflow = createOrderWorkflow({ ollamaService, supplierAgent: createSupplierAgentService({ ollamaService, supplierClient: createSupplierClientService({ suppliers }) }), env: { ...process.env, INVENTORY_BE_URL: url } });
  const agent = createRouterAgentService({ ollamaService, orderWorkflow, agentRegistry: {} });
  const portal = await serve(manager({ agent }));
  const cases = [
    ['Create an Order for GTA6 for supplier with most stock', 'GTA 6', 1, 'Vanguard Wholesale'],
    ['Please order 2 copies of Elden Ring', 'Elden Ring', 2, 'Apex Supply'],
    ['Place a purchase order for 3 units of Call of Duty from the supplier with the highest stock', 'Call of Duty', 3, 'Nexus Distribution'],
    ['Order Rainbow Six', 'Rainbow Six', 1, 'Apex Supply'],
    ['Order 100 copies of Hogwarts Legacy', /enough stock/i],
    ['Order Minecraft', /None of our suppliers list Minecraft, so I couldn’t place the order\./],
    ['Please place an order for GAME-COD', 'Call of Duty', 1, 'Nexus Distribution'],
    ['Order 30 copies of Hogwarts Legacy', 'Hogwarts Legacy', 30, 'Vanguard Wholesale'],
    ['Order 61 copies of Elden Ring', /enough stock/i],
    ['Make me a purchase order for 4 copies of GTA 6', 'GTA 6', 4, 'Vanguard Wholesale']
  ];
  let order, key;
  for (const [query, expected, quantity, supplier] of cases) {
    const requestKey = crypto.randomUUID();
    const before = await Order.count();
    const response = await fetch(portal + '/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query, idempotency_key: requestKey }) });
    const stream = await response.text();
    const done = stream.match(/event: done\ndata: (.+)/);
    assert.ok(done, query + ' failed: ' + stream);
    const result = JSON.parse(done[1]);
    console.log(query + ' -> ' + result.reply);
    const saved = await Order.findOne({ where: { idempotencyKey: requestKey } });
    if (quantity) {
      assert.deepEqual(result.routesUsed, ['delegate_to_supplier_agent', 'delegate_to_order_agent']);
      assert.deepEqual(result.toolsUsed, ['compare_supplier_stocks', 'create_purchase_order']);
      assert.equal(saved?.status, 'PENDING');
      assert.equal(saved.product, expected);
      assert.equal(saved.supplier, supplier);
      assert.equal(saved.quantity, quantity);
      assert.equal(result.reply, 'Order #' + saved.id + ' is PENDING: ' + quantity + ' \u00d7 ' + expected + ' from ' + supplier + '.');
      assert.equal(await Order.count(), before + 1);
      order = saved; key = requestKey;
    } else {
      assert.deepEqual(result.routesUsed, ['delegate_to_supplier_agent']);
      assert.deepEqual(result.toolsUsed, ['compare_supplier_stocks']);
      assert.match(result.reply, expected);
      assert.equal(saved, null);
      assert.equal(await Order.count(), before);
    }
  }
  const beforeReplay = await Order.count();
  const body = { sku: order.sku, product: order.product, supplier: order.supplier, quantity: order.quantity };
  const post = (key, payload) => fetch(url + '/orders', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key }, body: JSON.stringify(payload) });
  assert.equal((await post(key, body)).status, 200);
  assert.equal((await post(key, { ...body, quantity: 2 })).status, 409);
  const concurrent = crypto.randomUUID();
  const results = await Promise.all([post(concurrent, body), post(concurrent, body)]);
  assert.deepEqual(results.map(r => r.status).sort(), [200,201]);
  assert.equal(await Order.count(), beforeReplay + 1);
  console.log('Live workflow, replay, conflict and concurrent creation passed.');
} finally {
  await Promise.all(servers.map(server => new Promise(resolve => server.close(resolve))));
  if (created) await db.dropSchema(schema);
  await db.close();
}

