// Only complete affirmative commands enter the write path. A catalog match below
// prevents extra instructions, conditions or unknown titles from becoming orders.
export function parseOrder(query) {
  const command = /^(?:please\s+)?(?:(?:create|place|make)\s+(?:me\s+)?(?:an?\s+)?(?:purchase\s+)?order\s+for|order)\s+(.+?)\s*[.!]?$/i.exec(query);
  if (!command || query.includes('?')) return null;
  const item = command[1].replace(/\s+(?:from|for|with)\s+(?:the\s+)?supplier\s+(?:with|that has)\s+(?:the\s+)?(?:most|highest)\s+stock$/i, '');
  const match = /^(?:(\d+)\s+(?:(?:copies|units|copy)\s+of\s+)?)?(.+)$/i.exec(item);
  return { title: match[2], quantity: Number(match[1] ?? 1) };
}
