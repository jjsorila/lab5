import { answerFocusedQuestion } from './focusedQuestion.js';
import { selectTool } from '../selectTool.js';
import { normalizeProductName } from '../supplierClientService.js';
import { createGuardrailsService } from '../guardrails.js';
import { buildSupplierSystemPrompt, buildSupplierPhrasingPrompt } from './prompt.js';
import { formatSupplierReply, formatNamedSupplierReply } from './formatReply.js';
import { createAgentRunnerService } from '../agentRunner.js';
import { requestedSupplierProduct, scopeSupplierResults } from './queryScope.js';
import { renderSupplierPhrasing } from './phrasing.js';
export function createSupplierAgentService({ agentRunner, ollamaService, tools, supplierClient, supplierNames = [], model, env = process.env, guardrails = createGuardrailsService() }) {
  return {
    id: 'supplier_agent', name: 'Supplier Agent',
    async findOrderSupplier(request, { record, signal }) {
      if (!await selectTool(ollamaService, this.model, 'compare_supplier_stocks', 'Compare current supplier stock for ' + request.title, signal)) return { reason: 'I could not verify supplier stock.' };
      await record('compare_supplier_stocks');
      const data = await supplierClient.compareSupplierStocks(request.title, 'stock', signal);
      if (!data.complete) return { reason: 'A supplier is unavailable. I could not verify who has the most stock.' };
      if (data.suppliers.every(row => !row.found && !row.ambiguous)) {
        return { reason: `None of our suppliers list ${request.title}, so I couldn’t place the order.` };
      }
      const exact = row => [row.name, row.sku].some(value => value && normalizeProductName(value) === normalizeProductName(request.title));
      const matches = data.suppliers.filter(row => row.found && exact(row)).sort((a,b) => b.stock - a.stock || a.supplier.localeCompare(b.supplier, 'en'));
      if (!matches.length || new Set(matches.map(row => row.sku)).size > 1) return { reason: 'Please give the exact catalog title or SKU for one game.' };
      const winner = matches[0];
      if (winner.stock < request.quantity) return { reason: 'No supplier has enough stock for this order.' };

      return { winner };
    },
    getReportOffers(signal) { return supplierClient.listSupplierInventories(undefined, signal); },
    get model() { return model || env.SUPPLIER_MODEL; },
    async handleQuery(query, history, { onStatus = () => {}, onTool, signal } = {}) {
      const input = guardrails.validateInput(query);
      const cleanHistory = guardrails.sanitizeHistory(history);
      const currentModel = model || env.SUPPLIER_MODEL;
      if (!currentModel) throw new Error('Set SUPPLIER_MODEL in the root .env.');
      const temperature = Number(env.SUPPLIER_TEMPERATURE || 0.05);
      if (!Number.isFinite(temperature) || temperature < 0 || temperature > 0.1) throw new Error('SUPPLIER_TEMPERATURE must be between 0 and 0.1.');
      await onStatus({ state: 'active', agent: this.name, model: currentModel, label: `${this.name} - ${currentModel}` });
      const focused = await answerFocusedQuestion(input, { supplierNames, supplierClient, signal, onTool,
        chooseTool: name => selectTool(ollamaService, currentModel, name, input, signal)
      });
      if (focused) return focused;
      const unsupported = /\b(bins?|aisles?|shelf locations?|warehouse locations?|tracking(?:\s+(?:numbers?|ids?|codes?))?|polic\w*|refund\w*|returns?)\b/i.test(input);
      const boundary = 'Supplier data includes availability, stock, wholesale prices, and lead times. Warehouse bin locations, live tracking numbers, and store policies are not provided.';
      if (unsupported && !/\b(stock|availab\w*|price\w*|cost\w*|lead[ -]?time\w*|delivery|inventor\w*|catalog\w*|compar\w*)\b/i.test(input)) return { reply: boundary, toolsUsed: [] };
      const executed = [];
      const productName = requestedSupplierProduct(input);
      const scoped = (results) => scopeSupplierResults(results, productName, input);
      const runner = agentRunner || createAgentRunnerService({ ollamaService: {
        chat: (options) => {
          if (!options.messages.some((message) => message.role === 'tool')) return ollamaService.chat({ ...options, temperature });
          // The second pass generates language only. It never retypes or changes the factual body.
          return ollamaService.chat({ ...options, temperature, tools: undefined, messages: [
            { role: 'system', content: buildSupplierPhrasingPrompt() },
            { role: 'user', content: JSON.stringify({ question: input, verifiedFacts: formatSupplierReply(scoped(executed)) }) }
          ] });
        }
      } });
      const result = await runner.run({
        model: currentModel, systemPrompt: buildSupplierSystemPrompt(supplierNames), query: input, history: cleanHistory, tools, signal,
        requiredToolCalls: productName ? [{ function: { name: 'get_supplier_product_stock', arguments: { productName } } }] : [],
        shortCircuit: (results) => {
          const selected = scoped(results);
          return selected.some(({ result }) => result.complete === false || result.found === false) ? formatSupplierReply(selected) : null;
        },
        onTool: async (event) => { executed.push(event); await onTool?.(event); }
      });
      const selected = scoped(executed);
      const facts = formatSupplierReply(selected);
      const entities = [...supplierNames, productName, ...selected.flatMap(({ result }) => [result.productName, ...result.suppliers.flatMap((supplier) => [supplier.supplier, ...(supplier.products || []).map((item) => item.name)])])].filter(Boolean);
      const productNames = [productName, ...selected.flatMap(({ result }) => [result.productName, ...result.suppliers.flatMap((supplier) => [supplier.name, ...(supplier.products || []).map((item) => item.name)])])].filter(Boolean);
      const reply = productName && selected.length ? formatNamedSupplierReply(selected) : facts ? renderSupplierPhrasing(result.reply, facts, entities, productNames) : result.reply;
      return { ...result, reply: unsupported ? `${reply}\n\n${boundary}` : reply };
    }
  };
}
