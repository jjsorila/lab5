import { createSupplierAgentService } from '../../src/services/supplierAgent/supplierAgentService.js';
import { expect, it, vi } from 'vitest';
import { createOrderWorkflow, parseOrder } from '../../src/services/orderWorkflow.js';

it.each(['How do I order GTA6?', 'Which supplier has the most GTA6?', 'Do not order GTA6', 'Can you report on orders?', 'Order GTA6?'])('keeps %s read-only', input => {
  expect(parseOrder(input)).toBeNull();
});
it('preserves the requested quantity and game', () => {
  expect(parseOrder('Please order 2 copies of Elden Ring from the supplier with the highest stock.')).toEqual({ title: 'Elden Ring', quantity: 2 });
});
function fixture({ complete = true, stocks = [4, 8], rejectTool, httpStatus = 201 } = {}) {
  const rows = stocks.map((stock, i) => ({ stock, sku: 'GAME-GTA6', name: 'GTA 6', supplier: 'supplier' + i, found: true }));
  const compareSupplierStocks = vi.fn(async () => ({ complete, suppliers: rows }));
  const chat = vi.fn(async ({ tools }) => ({ tool_calls: tools[0].function.name === rejectTool ? [{ function: { name: 'unknown_tool' } }] : [{ function: { name: tools[0].function.name } }] }));
  const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ id: 3, product: 'GTA 6', supplier: 'supplier1', quantity: 2, status: 'PENDING' }), { status: httpStatus }));
  const env = { ROUTER_MODEL: 'qwen3:4b', SUPPLIER_MODEL: 'qwen2.5:3b', INVENTORY_BE_URL: 'http://backend' };
  const workflow = createOrderWorkflow({ ollamaService: { chat }, supplierAgent: createSupplierAgentService({ ollamaService: { chat }, supplierClient: { compareSupplierStocks }, env }), fetchImpl, env });
  const run = (title = 'GTA6', quantity = 2, key = crypto.randomUUID()) => workflow.run('Order ' + title, { title, quantity }, { key, onStatus: vi.fn() });
  return { run, fetchImpl, chat, compareSupplierStocks };
}
it('delegates in order and submits only the verified winner', async () => {
  const { run, fetchImpl, chat } = fixture();
  const key = crypto.randomUUID();
  const result = await run('GTA6', 2, key);
  expect(result.routesUsed).toEqual(['delegate_to_supplier_agent', 'delegate_to_order_agent']);
  expect(chat.mock.calls.map(([args]) => args.modelOverride)).toEqual(['qwen3:4b','qwen2.5:3b','llama3.2:3b']);
  expect(chat.mock.calls[0][0].think).toBe(true);
  const [, options] = fetchImpl.mock.calls[0];
  expect(options.headers['Idempotency-Key']).toBe(key);
  expect(JSON.parse(options.body)).toEqual({ product: 'GTA 6', sku: 'GAME-GTA6', supplier: 'supplier1', quantity: 2 });
  expect(result.reply).toContain('#3 is PENDING');
});
it.each([
  [{ complete: false }], [{ stocks: [0,1] }], [{ rejectTool: 'delegate_to_supplier_agent' }],
  [{ rejectTool: 'compare_supplier_stocks' }], [{ rejectTool: 'create_purchase_order' }]
])('stops without a write when verification fails %j', async options => {
  const { run, fetchImpl } = fixture(options);
  await run();
  expect(fetchImpl).not.toHaveBeenCalled();
});
it('orders from the alphabetically first tied leader regardless of catalog order', async () => {
  const { run, compareSupplierStocks, fetchImpl } = fixture({ stocks: [4,4] });
  const data = await compareSupplierStocks();
  compareSupplierStocks.mockResolvedValue({ ...data, suppliers: [...data.suppliers].reverse() });
  await run();
  expect(fetchImpl).toHaveBeenCalledTimes(1);
  expect(JSON.parse(fetchImpl.mock.calls[0][1].body).supplier).toBe('supplier0');
});
it('rejects an unknown game, missing key or zero quantity', async () => {
  const { run, fetchImpl } = fixture();
  await run('Unknown'); await run('GTA6', 0); await run('GTA6', 1, '');
  expect(fetchImpl).not.toHaveBeenCalled();
});
it.each([409,503])('does not confirm HTTP %i', async httpStatus => {
  await expect(fixture({ httpStatus }).run()).rejects.toThrow();
});
