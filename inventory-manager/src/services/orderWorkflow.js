import { selectTool } from './selectTool.js';
import { createOrderAgent } from './orderAgentService.js';

// Only complete affirmative commands enter the write path. A catalog match below
// prevents extra instructions, conditions or unknown titles from becoming orders.
export function parseOrder(query) {
  const command = /^(?:please\s+)?(?:(?:create|place|make)\s+(?:me\s+)?(?:an?\s+)?(?:purchase\s+)?order\s+for|order)\s+(.+?)\s*[.!]?$/i.exec(query);
  if (!command || query.includes('?')) return null;
  const item = command[1].replace(/\s+(?:from|for|with)\s+(?:the\s+)?supplier\s+(?:with|that has)\s+(?:the\s+)?(?:most|highest)\s+stock$/i, '');
  const match = /^(?:(\d+)\s+(?:(?:copies|units|copy)\s+of\s+)?)?(.+)$/i.exec(item);
  return { title: match[2], quantity: Number(match[1] ?? 1) };
}

export function createOrderWorkflow({ ollamaService, supplierAgent, env = process.env, fetchImpl = fetch }) {
  const orderAgent = createOrderAgent({ ollamaService, env, fetchImpl });
  return { orderAgent, async run(input, request, { key, onStatus, onTool, signal }) {
    const toolsUsed = [], routesUsed = [];
    const result = reply => ({ reply, toolsUsed, routesUsed });
    const record = async name => { toolsUsed.push(name); await onTool?.({ name }); };
    const status = async (agent, model) => onStatus({ state: 'active', agent, model, label: agent + ' - ' + model });
    if (!key || !Number.isSafeInteger(request.quantity) || request.quantity < 1) return result('A request key and a positive whole quantity are required.');
    if (!await selectTool(ollamaService, env.ROUTER_MODEL, 'delegate_to_supplier_agent', 'Find the highest-stock supplier before placing this requested order: ' + input, signal, true)) return result('I could not route the order to a supplier lookup.');
    routesUsed.push('delegate_to_supplier_agent');
    await status(supplierAgent.name, supplierAgent.model);
    const { winner, reason } = await supplierAgent.findOrderSupplier(request, { record, signal });
    if (!winner) return result(reason);
    routesUsed.push('delegate_to_order_agent');
    await status(orderAgent.name, orderAgent.model);
    return result(await orderAgent.submit(request, winner, { key, record, signal }));
  } };
}
