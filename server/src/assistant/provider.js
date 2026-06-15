// Provider-agnostic call into a free LLM. Default is Google Gemini (genuinely free
// tier via Google AI Studio — no credit card). Can be pointed at any OpenAI-compatible
// endpoint (Groq, OpenRouter, OpenAI, …) by setting ASSISTANT_PROVIDER=openai plus
// ASSISTANT_BASE_URL / ASSISTANT_MODEL. The API key lives ONLY here (server env) and
// never reaches the browser.
//
// Env:
//   ASSISTANT_API_KEY      the key (also accepts GEMINI_API_KEY / GROQ_API_KEY)
//   ASSISTANT_PROVIDER     'gemini' (default) | 'openai'
//   ASSISTANT_MODEL        override the default model
//   ASSISTANT_BASE_URL     OpenAI-compatible base URL (default Groq)
//   ASSISTANT_TIMEOUT_MS   request timeout (default 30000)
//   ASSISTANT_MAX_TOKENS   output cap (default 500)

const PROVIDER = (process.env.ASSISTANT_PROVIDER || 'gemini').toLowerCase();
const API_KEY = (process.env.ASSISTANT_API_KEY || process.env.GEMINI_API_KEY || process.env.GROQ_API_KEY || '').trim();
const BASE_URL = (process.env.ASSISTANT_BASE_URL || 'https://api.groq.com/openai/v1').replace(/\/+$/, '');
const TIMEOUT_MS = Number(process.env.ASSISTANT_TIMEOUT_MS) || 30000;
const MAX_OUTPUT_TOKENS = Number(process.env.ASSISTANT_MAX_TOKENS) || 500;
const MODEL = (process.env.ASSISTANT_MODEL || '').trim() || (PROVIDER === 'gemini' ? 'gemini-2.0-flash' : 'llama-3.3-70b-versatile');

export function isAssistantConfigured() {
  return Boolean(API_KEY);
}

export class AssistantError extends Error {
  constructor(message, code) {
    super(message);
    this.name = 'AssistantError';
    this.code = code;
  }
}

/**
 * @param {{ system: string, messages: {role:'user'|'assistant', content:string}[] }} args
 * @returns {Promise<string>} assistant reply text
 */
export async function callAssistant({ system, messages }) {
  if (!API_KEY) throw new AssistantError('Assistant not configured', 'NOT_CONFIGURED');
  if (typeof fetch !== 'function') throw new AssistantError('fetch unavailable (need Node 18+)', 'NO_FETCH');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return PROVIDER === 'gemini'
      ? await callGemini({ system, messages, signal: controller.signal })
      : await callOpenAICompatible({ system, messages, signal: controller.signal });
  } catch (err) {
    if (err && err.name === 'AbortError') throw new AssistantError('Assistant timed out', 'TIMEOUT');
    if (err instanceof AssistantError) throw err;
    throw new AssistantError(err?.message || 'Assistant request failed', 'PROVIDER_ERROR');
  } finally {
    clearTimeout(timer);
  }
}

async function callGemini({ system, messages, signal }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent`;
  const body = {
    system_instruction: { parts: [{ text: system }] },
    contents: messages.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    })),
    generationConfig: { temperature: 0.3, topP: 0.9, maxOutputTokens: MAX_OUTPUT_TOKENS },
  };
  const res = await fetch(url, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': API_KEY },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new AssistantError(`Gemini ${res.status}: ${await safeErr(res)}`, 'PROVIDER_ERROR');
  const data = await res.json();
  const parts = data?.candidates?.[0]?.content?.parts;
  return Array.isArray(parts) ? parts.map((p) => p?.text || '').join('').trim() : '';
}

async function callOpenAICompatible({ system, messages, signal }) {
  const res = await fetch(`${BASE_URL}/chat/completions`, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${API_KEY}` },
    body: JSON.stringify({
      model: MODEL,
      temperature: 0.3,
      max_tokens: MAX_OUTPUT_TOKENS,
      messages: [{ role: 'system', content: system }, ...messages],
    }),
  });
  if (!res.ok) throw new AssistantError(`Provider ${res.status}: ${await safeErr(res)}`, 'PROVIDER_ERROR');
  const data = await res.json();
  return (data?.choices?.[0]?.message?.content || '').trim();
}

async function safeErr(res) {
  try {
    return (await res.text()).slice(0, 200);
  } catch {
    return res.statusText || 'error';
  }
}
