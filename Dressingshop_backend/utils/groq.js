const GROQ_BASE = "https://api.groq.com/openai/v1";
const REQUEST_TIMEOUT_MS = 45000;
const MODEL_CACHE_MS = 30 * 60 * 1000;

// Preference order. Groq retires models regularly, so the list is filtered against
// the models the key can actually use (see availableModels) before each call.
const DEFAULT_TEXT_MODELS = ["openai/gpt-oss-120b", "qwen/qwen3.8-27b", "openai/gpt-oss-20b", "llama-3.3-70b-versatile"];
const DEFAULT_VISION_MODELS = [
  "qwen/qwen3.8-27b",
  "meta-llama/llama-4-scout-17b-16e-instruct",
  "meta-llama/llama-4-maverick-17b-128e-instruct",
];

let modelCache = { at: 0, ids: null };

export class GroqError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.status = status;
  }
}

/** GROQ_API_KEY is the documented name; API_KEY is accepted for older .env files. */
export const getGroqApiKey = () => (process.env.GROQ_API_KEY || process.env.API_KEY || "").trim();

export const isGroqConfigured = () => getGroqApiKey().length > 0;

const modelList = (envValue, defaults) => {
  const configured = String(envValue || "")
    .split(",")
    .map((model) => model.trim())
    .filter(Boolean);
  return [...new Set([...configured, ...defaults])];
};

export const textModels = () => modelList(process.env.GROQ_MODEL, DEFAULT_TEXT_MODELS);
export const visionModels = () => modelList(process.env.GROQ_VISION_MODEL, DEFAULT_VISION_MODELS);

/** Model ids the key can use right now (cached); null when the list cannot be fetched. */
const availableModels = async (apiKey) => {
  if (modelCache.ids && Date.now() - modelCache.at < MODEL_CACHE_MS) return modelCache.ids;
  try {
    const response = await fetch(`${GROQ_BASE}/models`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return null;
    const payload = await response.json();
    const ids = new Set((payload?.data || []).map((model) => model.id));
    modelCache = { at: Date.now(), ids };
    return ids;
  } catch {
    return null;
  }
};

const isJsonModeRejected = (message) => /response_format|json/i.test(message);

// Reasoning models spend tokens thinking before they answer; keep that short.
const modelOptions = (model, maxTokens) =>
  model.startsWith("openai/gpt-oss")
    ? { max_tokens: maxTokens + 1024, reasoning_effort: "low" }
    : { max_tokens: maxTokens };

const callOnce = async (apiKey, body) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${GROQ_BASE}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const payload = await response.json().catch(() => null);
    return { ok: response.ok, status: response.status, payload };
  } catch (error) {
    const message = error?.name === "AbortError" ? "AI service timed out" : "AI service is unreachable";
    return { ok: false, status: 504, payload: { error: { message } } };
  } finally {
    clearTimeout(timer);
  }
};

/**
 * Calls Groq chat completions, walking the (available) model list until one answers.
 * When json=true it asks for a JSON object and, if a model rejects JSON mode,
 * retries that model without it (the caller still parses the JSON out of the text).
 */
export const groqChat = async ({ messages, models, json = false, maxTokens = 400, temperature = 0.4 }) => {
  const apiKey = getGroqApiKey();
  if (!apiKey) throw new GroqError("AI service is not configured on the server.", 503);

  let lastError = new GroqError("AI service is unavailable.");
  const available = await availableModels(apiKey);
  const candidates = available ? models.filter((model) => available.has(model)) : models;
  if (!candidates.length) throw new GroqError("None of the configured AI models are available on this Groq key.", 503);

  for (const model of candidates) {
    const attempts = json ? [true, false] : [false];

    for (const useJsonMode of attempts) {
      const { ok, status, payload } = await callOnce(apiKey, {
        model,
        messages,
        temperature,
        ...modelOptions(model, maxTokens),
        ...(useJsonMode ? { response_format: { type: "json_object" } } : {}),
      });

      if (ok) {
        const content = payload?.choices?.[0]?.message?.content;
        if (typeof content === "string" && content.trim()) return { content: content.trim(), model };
        lastError = new GroqError("AI service returned an empty answer.");
        break;
      }

      const message = payload?.error?.message || payload?.message || `AI request failed (${status})`;
      lastError = new GroqError(message, status === 401 || status === 403 ? 503 : 502);

      if (status === 401 || status === 403) throw new GroqError("AI service key was rejected by Groq.", 503);
      if (status === 429) throw new GroqError("AI service is busy right now. Please try again in a minute.", 429);
      // JSON mode rejected: retry this model without it. Anything else: move to the next model.
      if (!(useJsonMode && isJsonModeRejected(message))) break;
    }
  }

  throw lastError;
};

/** Pulls the first JSON object out of a model answer (handles ```json fences and stray prose). */
export const parseJsonObject = (text) => {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start === -1 || end <= start) return null;
    try {
      return JSON.parse(text.slice(start, end + 1));
    } catch {
      return null;
    }
  }
};
