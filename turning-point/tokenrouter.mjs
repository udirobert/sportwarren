export async function chat(key, payload) {
  const response = await fetch('https://api.tokenrouter.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify(payload),
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`TokenRouter HTTP ${response.status}`);
  const result = await response.json();
  const choice = result.choices?.[0];
  if (!choice?.message || choice.finish_reason === 'length') throw new Error('No complete message');
  return { ...choice.message, usage: result.usage };
}
