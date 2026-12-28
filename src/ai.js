// A small client for cloud AI services (any OpenAI-compatible one, or Claude) and local models, with throttling and backoff.
import { PROVIDERS, providerOf, isClaude, keyHeaders, badKey, shapes } from './providers.js';

export class ChatAI {
  constructor(env = process.env) {
    // AI_BASE_URL switches provider. Its key is separate, so an NVIDIA key is never sent anywhere else.
    const other = (env.AI_BASE_URL || '').trim();
    this.base = (other || env.NVIDIA_BASE_URL || 'https://integrate.api.nvidia.com/v1').replace(/\/+$/, '');
    this.key = ((other ? env.AI_API_KEY : env.NVIDIA_API_KEY) || '').trim();
    this.model = (other ? env.AI_MODEL : env.NVIDIA_MODEL || 'nvidia/nemotron-3.5-lightning-30b-a3b') || '';
    this.inventor = (other ? env.AI_INVENTOR_MODEL : env.NVIDIA_INVENTOR_MODEL) || this.model;
    const host = new URL(this.base).hostname;
    this.local = !!other && ['localhost', '127.0.0.1', '[::1]'].includes(host);
    this.name = this.local ? 'Local AI' : other ? providerOf(this.base)?.name || host : 'NVIDIA';
    this.who = this.local ? this.name : `Cloud API (${this.name})`;
    this.claude = isClaude(this.base); this.shapes = shapes({ url: this.base, local: this.local, nvidia: this.name === 'NVIDIA' });
    // A model on this computer has no call limit; its own speed sets the pace.
    this.rpm = this.local ? Infinity : Math.max(1, +env.AI_REQUESTS_PER_MINUTE || 25);
    this.concurrency = Math.min(this.local ? 2 : 64, Math.max(1, +env.AI_CONCURRENCY || 8));
    this.pace = this.rpm;   // drops when the provider throttles, and creeps back up as calls succeed
    this.enabled = this.hasKey;
    this.active = 0; this.sent = []; this.pauseUntil = 0; this.backoff = 0;
    this.shape = new Map();   // which settings each model accepts
    this.room = new Map();    // extra length for models that think before they answer
    this.stats = { calls: 0, ok: 0, failed: 0, tokens: 0, ms: 0, reasons: {} };
    this.error = this.hasKey ? '' : this.model ? this.local ? 'No local model yet' : 'No Cloud API key yet' : `No model chosen for the ${this.who}`;
  }
  get hasKey() { return !!this.model && (this.local || !!this.key); }
  get ready() { return this.enabled && this.hasKey; }
  get free() {
    const now = Date.now();
    this.sent = this.sent.filter(t => now - t < 60000);
    return this.ready && now >= this.pauseUntil && this.active < this.concurrency && this.sent.length < this.pace
      && !(this.backoff && this.active)   // after a refusal, one call at a time until one succeeds
      && (this.local || this.sent.filter(t => now - t < 10000).length < Math.max(8, this.rpm / 4));   // spread calls out; bursts get throttled
  }
  can() { return this.free; }
  get slow() { return this.local; }      // conversations are expensive
  get compact() { return this.local; }   // plans are written as briefly as possible
  get cooling() { return Date.now() < this.pauseUntil; }
  status() {
    return { ready: this.ready, hasKey: this.hasKey, name: this.local ? this.name : 'Cloud API', service: this.name, local: this.local, model: this.model, inventor: this.inventor, rpm: this.local ? 0 : this.rpm, lastMinute: this.sent.length, active: this.active, error: this.error, cooling: Math.max(0, Math.ceil((this.pauseUntil - Date.now()) / 1000)), ...this.stats, avgMs: this.stats.ok ? Math.round(this.stats.ms / this.stats.ok) : 0 };
  }
  async json(system, user, { maxTokens = 400, temperature = 0.8, inventor = false } = {}) {
    const model = inventor ? this.inventor : this.model, t0 = Date.now();
    let refused = 0;
    this.active++; this.stats.calls++;
    try {
      let res = await this.post(model, system, user, maxTokens, temperature), said = '';
      while (res.status === 400 && !badKey(400, said = await res.clone().text()) && (this.shape.get(model) || 0) < this.shapes.length - 1) { this.shape.set(model, (this.shape.get(model) || 0) + 1); res = await this.post(model, system, user, maxTokens, temperature); }
      if (!res.ok) {
        refused = res.status;
        const body = (await res.text()).slice(0, 160);
        if (badKey(res.status, body)) { this.enabled = false; throw new Error(`The ${this.who} rejected the key. Check it in the AI settings.`); }
        if (res.status === 404 || res.status === 410) { this.enabled = false; throw new Error(`Model ${model} is not available from the ${this.who}. Choose another in the AI settings.`); }
        if (res.status === 429 || res.status >= 500) {
          // Several calls refused together count once, or one burst would stack into a very long wait.
          if (!this.cooling) this.pace = Math.max(Math.min(4, this.rpm), this.pace * 0.7);
          if (!this.cooling) this.backoff = Math.min(60000, (this.backoff || 2500) * 2);
          this.pauseUntil = Date.now() + (Math.min(120, +res.headers.get('retry-after') || 0) * 1000 || this.backoff);
          throw new Error(res.status === 429 ? `${this.who} rate limit reached; slowing down` : `${this.who} server error ${res.status}; retrying soon`);
        }
        throw new Error(`${this.who} error ${res.status}: ${body}`);
      }
      const data = await res.json(), text = this.claude ? (data.content || []).filter(c => c.type === 'text').map(c => c.text).join('') : data.choices?.[0]?.message?.content || '';
      this.stats.tokens += data.usage?.total_tokens || (data.usage?.input_tokens || 0) + (data.usage?.output_tokens || 0);
      const out = extractJSON(text);
      // It spent its whole length thinking. It gets more from now on.
      if (!out && ['length', 'max_tokens'].includes(this.claude ? data.stop_reason : data.choices?.[0]?.finish_reason)) this.room.set(model, Math.min(16000, (this.room.get(model) || 0) * 2 || 4000));
      if (!out) throw Object.assign(new Error('The model replied without usable JSON'), { unusable: true });
      this.stats.ok++; this.stats.ms += Date.now() - t0; this.backoff = 0; this.pace = Math.min(this.rpm, this.pace + 0.25); this.error = '';
      return out;
    } catch (e) {
      this.stats.failed++; e.counted = true;
      const why = refused ? `http ${refused}` : e.name === 'TimeoutError' ? 'timeout' : e.message === 'fetch failed' ? 'unreachable' : e.unusable ? 'unusable reply' : 'other';
      this.stats.reasons[why] = (this.stats.reasons[why] || 0) + 1;
      this.pauseUntil = Math.max(this.pauseUntil, Date.now() + 1500);
      this.error = e.name === 'TimeoutError' ? `${this.who} took too long to answer` : e.message === 'fetch failed' ? `Cannot reach the ${this.who}` : e.message;
      if (e.message === 'fetch failed') this.pauseUntil = Date.now() + 10000;
      throw e;
    } finally { this.active--; }
  }
  post(model, system, user, max_tokens, temperature) {
    this.sent.push(Date.now());
    const ask = { role: 'user', content: user }, how = this.shapes[this.shape.get(model) || 0](max_tokens + (this.room.get(model) || 0), temperature);
    const body = this.claude ? { model, system, messages: [ask], ...how } : { model, messages: [{ role: 'system', content: system }, ask], stream: false, ...how };
    return fetch(`${this.base}/${this.claude ? 'messages' : 'chat/completions'}`, { method: 'POST', headers: { 'content-type': 'application/json', ...keyHeaders(this.base, this.key) }, body: JSON.stringify(body), signal: AbortSignal.timeout(this.local ? 120000 : 45000) });
  }
}

// Two AIs sharing the work: a model on this computer plans villagers' days, while the cloud model
// invents, judges and voices conversations, and plans too when it has room. Either can carry on alone.
export class TeamAI {
  constructor(cloud, helper) { this.cloud = cloud; this.helper = helper; }
  get both() { return [this.cloud, this.helper]; }
  get hasKey() { return this.both.some(a => a.hasKey); }
  get ready() { return this.both.some(a => a.ready); }
  get enabled() { return this.both.some(a => a.enabled); }
  set enabled(on) { for (const a of this.both) a.enabled = on && a.hasKey; }
  get active() { return this.cloud.active + this.helper.active; }
  get free() { return this.can('plan'); }
  get cooling() { return this.both.every(a => a.cooling || !a.ready); }
  get error() { return this.cloud.error || this.helper.error; }
  set error(e) { for (const a of this.both) a.error = e; }
  get model() { return `${this.cloud.model} + ${this.helper.model}`; }
  // Refused several times running, or told to wait a long while: the local model covers every kind of thinking until the cloud recovers.
  get alone() { return !this.cloud.ready || this.cloud.backoff >= 20000 || this.cloud.pauseUntil - Date.now() > 20000; }
  get slow() { return this.alone; }
  get compact() { return true; }
  can(kind) { return this.cloud.free || (this.helper.free && (kind === 'plan' || this.alone)); }
  json(system, user, opts = {}) {
    const { cloud, helper } = this;
    const local = helper.free && (opts.kind === 'plan' || (this.alone && !cloud.free));
    return (local || !cloud.ready ? helper : cloud).json(system, user, opts);
  }
  status() {
    const c = this.cloud.status(), h = this.helper.status(), sum = k => c[k] + h[k], live = [c, h].filter(a => a.ready);
    return { ...c, name: 'Cloud API + local', helper: h.model, cloudModel: c.model, ready: this.ready, hasKey: this.hasKey, rpm: 0, error: this.error,
      cooling: this.cooling && live.length ? Math.min(...live.map(a => a.cooling)) : 0,
      ...Object.fromEntries(['lastMinute', 'active', 'calls', 'ok', 'failed', 'tokens', 'ms'].map(k => [k, sum(k)])), avgMs: sum('ok') ? Math.round(sum('ms') / sum('ok')) : 0,
      share: { cloud: c.ok, local: h.ok } };
  }
}

const LOOPBACK = ['localhost', '127.0.0.1', '[::1]'];
const text = s => String(s ?? '').trim();
const tidy = url => text(url).replace(/\/+$/, '');
const here = url => LOOPBACK.includes(new URL(url).hostname);
const refuse = message => { throw Object.assign(new Error(message), { status: 400 }); };
function address(url, what) {
  let u; try { u = new URL(tidy(url)); } catch { refuse(`${what} needs a full address, such as https://example.com/v1`); }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password || u.search || u.hash) refuse(`${what} needs a plain http or https address`);
  return tidy(u.href);
}
const modelName = (s, what) => { const m = text(s); if (m.length > 200 || /[\x00-\x1f]/.test(m)) refuse(`${what} is not a usable model name`); return m; };
const apiKey = s => { const k = text(s); if (k && !/^[\x21-\x7e]{1,1000}$/.test(k)) refuse('That key has spaces or characters a key cannot contain'); return k; };

// Which AIs are on, their models and their keys. .env gives the starting values and the web UI can change them
// while the island runs. Each key belongs to one address, so it is never sent to another service.
export class AISettings {
  constructor(env = process.env, saved = {}) {
    const other = tidy(env.AI_BASE_URL), mine = !!other && here(other);
    this.env = env; this.other = other; this.mine = mine;
    this.nvidia = tidy(env.NVIDIA_BASE_URL) || 'https://integrate.api.nvidia.com/v1';
    const far = other && !mine;
    this.values = {
      cloudOn: !mine, cloudUrl: far ? other : this.nvidia,
      cloudModel: text(far ? env.AI_MODEL : env.NVIDIA_MODEL || 'nvidia/nemotron-3.5-lightning-30b-a3b'),
      inventor: text(far ? env.AI_INVENTOR_MODEL : env.NVIDIA_INVENTOR_MODEL),
      localOn: mine || !!text(env.LOCAL_AI_MODEL), localUrl: mine ? other : tidy(env.LOCAL_AI_URL) || 'http://localhost:11434/v1',
      localModel: text(mine ? env.AI_MODEL : env.LOCAL_AI_MODEL),
    };
    for (const k in this.values) if (typeof saved.values?.[k] === typeof this.values[k]) this.values[k] = saved.values[k];
    this.keys = { ...saved.keys };
    this.build();
  }
  keyFor(url) { return this.keys[url] || text(url === this.nvidia ? this.env.NVIDIA_API_KEY : url === this.other ? this.env.AI_API_KEY : ''); }
  // Checks what was typed and returns what to keep, without changing anything yet.
  check(b) {
    const v = { ...this.values }, keys = { ...this.keys };
    for (const k of ['cloudOn', 'localOn']) if (typeof b[k] === 'boolean') v[k] = b[k];
    if (v.cloudOn) {
      v.cloudUrl = this.cloudAddress(b.cloudUrl ?? v.cloudUrl);
      v.cloudModel = modelName(b.cloudModel ?? v.cloudModel, 'The cloud model') || refuse('Choose a cloud model, or switch Cloud off');
      v.inventor = modelName(b.inventor ?? v.inventor, 'The inventing model');
      const key = apiKey(b.cloudKey);
      if (key) keys[v.cloudUrl] = key;
      if (!key && !this.keyFor(v.cloudUrl)) refuse(`Paste a key for ${new URL(v.cloudUrl).hostname}, or switch Cloud off`);
    }
    if (v.localOn) {
      v.localUrl = this.localAddress(b.localUrl ?? v.localUrl);
      v.localModel = modelName(b.localModel ?? v.localModel, 'The local model') || refuse('Choose a local model, or switch Local off');
    }
    return { values: v, keys };
  }
  cloudAddress(url) {
    const u = address(url, 'The cloud service');
    return u !== this.nvidia && here(u) ? refuse('That address is on this computer, so it belongs under Local') : u;
  }
  localAddress(url) { const u = address(url, 'The local AI'); return here(u) ? u : refuse('The local AI must be on this computer (localhost)'); }
  apply({ values, keys }) { this.values = values; this.keys = keys; this.build(); }
  build() {
    const { env, values: v } = this, limits = { AI_REQUESTS_PER_MINUTE: env.AI_REQUESTS_PER_MINUTE, AI_CONCURRENCY: env.AI_CONCURRENCY }, key = this.keyFor(v.cloudUrl);
    const make = (old, vars) => {
      const a = new ChatAI({ ...limits, ...vars });
      // Same service as before: keep the tally, and don't forget calls that count towards its limit.
      if (old?.base === a.base) { a.stats = old.stats; a.sent = old.sent; if (old.key === a.key) Object.assign(a, { pace: old.pace, backoff: old.backoff, pauseUntil: old.pauseUntil }); }
      return a;
    };
    this.cloud = make(this.cloud, v.cloudUrl === this.nvidia
      ? { NVIDIA_BASE_URL: v.cloudUrl, NVIDIA_API_KEY: key, NVIDIA_MODEL: v.cloudModel, NVIDIA_INVENTOR_MODEL: v.inventor }
      : { AI_BASE_URL: v.cloudUrl, AI_API_KEY: key, AI_MODEL: v.cloudModel, AI_INVENTOR_MODEL: v.inventor });
    const same = this.mine && v.localUrl === this.other;   // extras in .env for an all-local setup
    this.helper = make(this.helper, { AI_BASE_URL: v.localUrl, AI_MODEL: v.localModel, AI_API_KEY: same ? env.AI_API_KEY : '', AI_INVENTOR_MODEL: same && v.localModel === text(env.AI_MODEL) ? env.AI_INVENTOR_MODEL : '' });
    if (v.cloudOn && v.localOn) this.ai = new TeamAI(this.cloud, this.helper);
    else if (v.cloudOn || v.localOn) this.ai = v.cloudOn ? this.cloud : this.helper;
    else { this.ai = new ChatAI({}); this.ai.error = 'Local and Cloud AI are both switched off'; }
  }
  status() { return { ...this.ai.status(), off: !this.values.cloudOn && !this.values.localOn }; }
  // What the web UI may see: whether there is a key, never the key.
  shown() { return { ...this.values, nvidia: this.nvidia, providers: PROVIDERS.map(p => p.id === 'nvidia' ? { ...p, url: this.nvidia } : p), keyed: [...new Set([this.nvidia, ...PROVIDERS.map(p => p.url), this.other, this.values.cloudUrl, ...Object.keys(this.keys)])].filter(u => u && this.keyFor(u)) }; }
  // The models a service offers. A key typed but not saved yet can be tried too.
  async models({ kind, url, key }) {
    const local = kind === 'local', base = local ? this.localAddress(url) : this.cloudAddress(url);
    const k = local ? (this.mine && base === this.other ? text(this.env.AI_API_KEY) : '') : apiKey(key) || this.keyFor(base);
    let res;
    try { res = await fetch(`${base}/models${isClaude(base) ? '?limit=1000' : ''}`, { headers: keyHeaders(base, k), signal: AbortSignal.timeout(10000) }); }
    catch (e) { refuse(e.name === 'TimeoutError' ? 'It took too long to answer' : local ? 'Nothing is answering there. Is Ollama running?' : 'Could not reach that service'); }
    if (badKey(res.status, res.ok ? '' : await res.clone().text()) || (!k && !local && !res.ok)) refuse(k ? 'The key was rejected' : 'This service needs a key before it lists its models');
    const list = res.ok ? (await res.json().catch(() => null))?.data : null;
    if (!Array.isArray(list)) refuse('This service did not give a list of models');
    return [...new Set(list.map(m => m?.id).filter(id => typeof id === 'string' && !/embed|rerank|whisper|tts|transcri|speech|audio|realtime|moderation|dall-e|image|imagen|video|sora|veo-|lyria/i.test(id)))].sort();
  }
}

export function extractJSON(text) {
  const s = String(text).replace(/<think>[\s\S]*?<\/think>/g, '');
  for (let i = s.indexOf('{'); i >= 0; i = s.indexOf('{', i + 1)) {
    let depth = 0, str = false, open = [], whole = null;   // `whole`: everything up to the last finished entry, closed off
    for (let j = i; j < s.length; j++) {
      const c = s[j];
      if (str) { if (c === '\\') j++; else if (c === '"') str = false; continue; }
      if (c === '"') str = true;
      else if (c === '[') open.push(']');
      else if (c === ']') open.pop();
      else if (c === ',' && open.length) whole = [j, [...open].reverse().join('')];
      else if (c === '{') { depth++; open.push('}'); }
      else if (c === '}' && (open.pop(), --depth === 0)) {
        try { return JSON.parse(s.slice(i, j + 1).replace(/,\s*([}\]])/g, '$1')); } catch { whole = null; break; }
      }
    }
    // Cut off part-way: keep what was finished.
    if (depth > 0 && whole) try { return JSON.parse(s.slice(i, whole[0]) + whole[1]); } catch { /* look further on */ }
  }
  return null;
}
