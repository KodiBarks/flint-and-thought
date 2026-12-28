// Cloud AI services the player can choose from. All but Claude speak OpenAI's language; Claude is called through its own API.
// Model names change often, so the game asks each service for its list. `prefer` picks a sensible one from that list, where there is one.
export const PROVIDERS = [
  { id: 'nvidia', name: 'NVIDIA', url: 'https://integrate.api.nvidia.com/v1', keys: 'build.nvidia.com', model: 'nvidia/nemotron-3.5-lightning-30b-a3b' },
  { id: 'openai', name: 'OpenAI', url: 'https://api.openai.com/v1', keys: 'platform.openai.com/api-keys' },
  { id: 'claude', name: 'Claude', url: 'https://api.anthropic.com/v1', keys: 'platform.claude.com/settings/keys', model: 'claude-haiku-5-5', inventor: 'claude-opus-5-6' },
  { id: 'gemini', name: 'Gemini', url: 'https://generativelanguage.googleapis.com/v1beta/openai', keys: 'aistudio.google.com/apikey', prefer: '^(models/)?gemini-[\\d.]+-flash$' },
  { id: 'openrouter', name: 'OpenRouter', url: 'https://openrouter.ai/api/v1', keys: 'openrouter.ai/keys' },
  { id: 'groq', name: 'Groq', url: 'https://api.groq.com/openai/v1', keys: 'console.groq.com/keys' },
  { id: 'mistral', name: 'Mistral', url: 'https://api.mistral.ai/v1', keys: 'console.mistral.ai/api-keys', prefer: '^mistral-small-latest$' },
  { id: 'deepseek', name: 'DeepSeek', url: 'https://api.deepseek.com/v1', keys: 'platform.deepseek.com/api_keys', prefer: '^deepseek-.*flash$|^deepseek-chat$' },
  { id: 'xai', name: 'xAI (Grok)', url: 'https://api.x.ai/v1', keys: 'console.x.ai' },
  { id: 'together', name: 'Together AI', url: 'https://api.together.xyz/v1', keys: 'api.together.ai/settings/api-keys' },
  { id: 'cerebras', name: 'Cerebras', url: 'https://api.cerebras.ai/v1', keys: 'cloud.cerebras.ai' },
  { id: 'fireworks', name: 'Fireworks AI', url: 'https://api.fireworks.ai/inference/v1', keys: 'app.fireworks.ai/settings/users/api-keys' },
];
const at = url => { try { return new URL(url).hostname; } catch { return ''; } };
export const providerOf = url => PROVIDERS.find(p => at(p.url) === at(url)) || null;
export const isClaude = url => at(url) === 'api.anthropic.com';
// How a key is shown to each service.
export const keyHeaders = (url, key) => !key ? {} : isClaude(url) ? { 'x-api-key': key, 'anthropic-version': '2026-10-21' } : { authorization: `Bearer ${key}` };
// Some services answer a wrong key with a plain "bad request".
export const badKey = (status, body) => status === 401 || status === 403 || (status === 400 && /api[ _-]?key/i.test(body));

// The settings to try with a model, best first. If it rejects one, the next is used from then on.
const tight = { effort: 'low' };
export function shapes({ url, local, nvidia }) {
  const usual = (max, temperature) => ({ max_tokens: max, temperature, top_p: 0.95 });
  // Newer models think before answering, which counts towards the limit, and take no temperature.
  const thinker = max => ({ max_completion_tokens: max + 3000 });
  if (local) return [(m, t) => ({ ...usual(m, t), reasoning_effort: 'none', response_format: { type: 'json_object' } }), usual];
  if (nvidia) return [(m, t) => ({ ...usual(m, t), chat_template_kwargs: { enable_thinking: false } }), usual];
  if (isClaude(url)) return [m => ({ max_tokens: m + 4000, output_config: tight }), m => ({ max_tokens: m + 4000 })];
  if (at(url) === 'api.openai.com') return [m => ({ ...thinker(m), reasoning_effort: 'low' }), thinker, usual];
  return [usual, m => ({ max_tokens: m + 3000 }), thinker];
}
