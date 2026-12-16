/**
 * Zugang zum KI-Modell. Funktioniert mit jedem Anbieter, der die „OpenAI-kompatible“ Schnittstelle
 * (`POST {LLM_BASE_URL}/chat/completions`) anbietet. Für die Foto-Analyse braucht das Modell Bildverständnis (Vision).
 *
 * Einstellungen (Umgebungsvariablen; die alten DEEPSEEK_*-Namen gelten weiter als Ersatz):
 *   LLM_API_KEY        Schlüssel (bei lokalen Servern ohne Schlüssel leer lassen)
 *   LLM_BASE_URL       z. B. https://api.deepseek.com (ohne /chat/completions)
 *   LLM_MODEL          Modell für Text (Aufgaben erzeugen)
 *   LLM_VISION_MODEL   Modell für Fotos (Standard: LLM_MODEL)
 *   LLM_JSON_MODE      "off" = `response_format` nicht senden (für Anbieter ohne JSON-Modus)
 *   LLM_THINKING       "1" = Denkphase erlauben (nur DeepSeek; sonst wird der Parameter gar nicht gesendet)
 */
const env = (...names: string[]) => names.map((n) => process.env[n]).find((v) => v !== undefined && v !== "");

export function llmConfig() {
  const base = (env("LLM_BASE_URL", "DEEPSEEK_BASE_URL") ?? "https://api.deepseek.com").replace(/\/+$/, "");
  const model = env("LLM_MODEL", "DEEPSEEK_MODEL") ?? "deepseek-flash";
  return {
    base,
    key: env("LLM_API_KEY", "DEEPSEEK_API_KEY") ?? "",
    model,
    visionModel: env("LLM_VISION_MODEL") ?? model,
    jsonMode: env("LLM_JSON_MODE") !== "off",
    deepseek: /(^|\.)deepseek\.com/.test(new URL(base).hostname),
    thinking: env("LLM_THINKING", "DEEPSEEK_THINKING") === "1",
    local: ["localhost", "127.0.0.1", "host.docker.internal"].includes(new URL(base).hostname),
  };
}

type Message = { role: "system" | "user"; content: string | unknown[] };

/** Ein Aufruf; liefert den Text der Antwort. Fehlermeldungen sind für Menschen lesbar. */
export async function complete(messages: Message[], o: { vision?: boolean; temperature: number; maxTokens: number }): Promise<string> {
  const c = llmConfig();
  if (!c.key && !c.local) throw new Error("LLM_API_KEY fehlt (siehe .env.example)");
  const body: Record<string, unknown> = {
    model: o.vision ? c.visionModel : c.model,
    max_tokens: o.maxTokens,
    messages,
  };
  // Anthropic lehnt `temperature` bei neueren Modellen ab (HTTP 400, "temperature is deprecated for this model").
  if (!/(^|\.)anthropic\.com$/.test(new URL(c.base).hostname)) body.temperature = o.temperature;
  if (c.jsonMode) body.response_format = { type: "json_object" };
  // DeepSeek denkt sonst vor der Antwort; bei dichten Seiten frisst das max_tokens und der Inhalt bleibt leer.
  // Andere Anbieter kennen den Parameter nicht und lehnen ihn teils ab.
  if (c.deepseek) body.thinking = { type: c.thinking ? "enabled" : "disabled" };

  const res = await fetch(`${c.base}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(c.key ? { Authorization: `Bearer ${c.key}` } : {}) },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(180_000),
  });
  if (!res.ok) throw new Error(`KI-Anbieter ${new URL(c.base).hostname} ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const json: any = await res.json();
  const choice = json?.choices?.[0];
  const text: string = choice?.message?.content ?? "";
  if (!text) {
    const reason = choice?.finish_reason ?? "unbekannt";
    const refusal = choice?.message?.refusal;
    console.error("KI: leere Antwort", JSON.stringify({ reason, usage: json?.usage, refusal }).slice(0, 400));
    throw new Error(`Leere Antwort vom Modell (Grund: ${reason}${refusal ? `, ${String(refusal).slice(0, 120)}` : ""}). Bitte nochmal versuchen oder weniger Seiten auf einmal senden.`);
  }
  return text;
}
