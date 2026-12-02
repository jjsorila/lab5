import { normalizeProductName } from '../supplierClientService.js';

// Only short single-purpose requests use this path. Broader questions retain
// the supplier agent's normal model-driven tool selection.
export async function answerFocusedQuestion(input, { supplierNames, supplierClient, chooseTool, signal, onTool }) {
  const query = input.trim().replace(/[?!.]+$/, '');
  const catalog = /^(?:please )?(?:list|show)(?: me)? (?:all |the )?(?:games|supplies|products) (?:from|at) (.+)$/i.exec(query);
  if (catalog) {
    const name = supplierNames.find(n => n.toLowerCase() === catalog[1].toLowerCase());
    if (!name) return null;
    const tool = 'list_supplier_inventories';
    if (!await chooseTool(tool)) return null;
    const data = await supplierClient.listSupplierInventories(undefined, signal);
    await onTool?.({ name: tool, result: data });
    const row = data.suppliers.find(s => s.supplier === name);
    const reply = !row?.reachable ? 'I couldn’t check ' + name + '’s catalog.' : row.products.length
      ? name + ' lists ' + new Intl.ListFormat('en').format(row.products.map(p => p.name)) + '.'
      : name + ' has an empty catalog.';
    return { reply, toolsUsed: [tool] };
  }
  const patterns = [
    ['stock', /^(?:which supplier|who) (?:has|carries) the most (?:stock (?:of|for) |copies of )(.+)$/i],
    ['price', /^(?:which supplier|who) (?:has|offers) the (?:lowest|best) (?:wholesale )?price (?:on|for) (.+)$/i],
    ['delivery', /^(?:which supplier|who) can deliver (.+?) (?:the )?(?:fastest|soonest)$/i],
    ['availability', /^(?:does any supplier (?:carry|stock)|do any suppliers (?:carry|stock)) (.+)$/i]
  ];
  for (const [intent, pattern] of patterns) {
    const match = pattern.exec(query);
    if (!match || /\b(?:and|or|if|under|except|with|from|that)\b/i.test(match[1])) continue;
    const title = match[1].trim();
    if (/^(it|that|this|that game|this game|them)$/i.test(title)) return null;
    const tool = 'get_supplier_product_stock';
    if (!await chooseTool(tool)) return null;
    const data = await supplierClient.getSupplierProductStock(title, signal);
    await onTool?.({ name: tool, result: data });
    const rows = data.suppliers.filter(s => s.found);
    let reply;
    if (!data.complete) reply = 'I couldn’t check every supplier for ' + title + '.';
    else if (data.suppliers.some(s => s.ambiguous) || rows.some(s => ![s.name,s.sku].some(v => normalizeProductName(v) === normalizeProductName(title)))) reply = 'Which exact game title or SKU should I check?';
    else if (!rows.length) reply = 'None of the suppliers list ' + title + '.';
    else {
      const item = rows[0].name;
      const available = rows.filter(s => s.stock > 0);
      const names = entries => new Intl.ListFormat('en').format(entries.map(s => s.supplier));
      if (!available.length && intent !== 'price') reply = item + ' is out of stock at every supplier that lists it.';
      else if (intent === 'availability') reply = names(available) + (available.length === 1 ? ' has ' : ' have ') + item + ' in stock.';
      else {
        const field = {stock:'stock',price:'wholesalePrice',delivery:'leadTimeDays'}[intent];
        const eligible = intent === 'price' ? rows : available;
        const best = Math[intent === 'stock' ? 'max' : 'min'](...eligible.map(s => s[field]));
        const winners = eligible.filter(s => s[field] === best);
        const who = names(winners);
        if (intent === 'stock') reply = who + (winners.length === 1 ? ' leads with ' : ' tie at ') + best + (best === 1 ? ' copy' : ' copies') + ' of ' + item + (winners.length > 1 ? ' each.' : '.');
        if (intent === 'delivery') reply = who + (winners.length === 1 ? ' has' : ' share') + ' the shortest lead time for ' + item + ' (' + best + (best === 1 ? ' day).' : ' days).');
        if (intent === 'price') reply = who + (winners.length === 1 ? ' quotes ' : ' quote ') + 'the lowest price for ' + item + ' at $' + best.toFixed(2) + ' per copy.' + (winners.some(s => !s.stock) ? ' Out of stock at ' + names(winners.filter(s => !s.stock)) + '.' : '');
      }
    }
    return { reply, toolsUsed: [tool] };
  }
  return null;
}
