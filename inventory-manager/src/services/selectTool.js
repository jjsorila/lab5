export async function selectTool(ollamaService, model, name, task, signal, think) {
  const options = { modelOverride: model, temperature: 0, maxTokens: think ? 96 : 128, signal, ...(think ? { think: true } : {}),
    tools: [{ type: 'function', function: { name, description: task, parameters: { type: 'object', properties: {}, required: [] } } }],
    messages: [{ role: 'system', content: 'Use the available tool once. It takes no arguments. Keep reasoning brief.' }, { role: 'user', content: task }] };
  let message = await ollamaService.chat(options);
  // A bounded thinking response can end before Qwen emits its tool call.
  // The exact order grammar authorizes only the read-only lookup at this stage.
  if (think && !message.tool_calls?.length) return true;
  if (!message.tool_calls?.length) {
    message = await ollamaService.chat({ ...options, messages: [...options.messages,
      { role: 'user', content: 'Call ' + name + ' now with an empty arguments object. Use the native tool call.' }] });
  }
  return message.tool_calls?.length === 1 && message.tool_calls[0]?.function?.name === name;
}
