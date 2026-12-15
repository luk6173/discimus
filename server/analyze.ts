import type { Draft } from "../shared/types";
import { subjectOrDefault, type SubjectConfig } from "../shared/subjects";
import { getSetting } from "./db";

const BASE = (process.env.DEEPSEEK_BASE_URL ?? "https://api.deepseek.com").replace(/\/+$/, "");
const MODEL = process.env.DEEPSEEK_MODEL ?? "deepseek-flash";

const JSON_SHAPE = `Antworte ausschliesslich mit einem JSON-Objekt dieser Form:
{"title": string, "vocab": [{"en": string, "de": string, "example": string?}], "grammar": [{"rule": string, "examples": string[]}], "texts": [{"title": string?, "text": string}], "exercises": [{"prompt": string, "answer": string}]}`;

const COMMON = `Aufgabe: Lies alle Seiten sorgfältig und erstelle strukturierten Lernstoff als JSON.
Nur Inhalte verwenden, die auf den Seiten sichtbar sind. Nichts erfinden, nichts aus anderen Büchern ergänzen. Ist etwas unleserlich, lass es weg statt zu raten.`;

/** Prompt je Fachart. Das Lehrmittel (`book`) ist nur ein Hinweis, keine Logik. */
export function systemPrompt(cfg: SubjectConfig, book: string): string {
  const ctx = `Sekundarstufe I, 7. Klasse, Kanton Bern, Lehrplan 21, deutschsprachige Lernende`;
  const src = book ? `aus dem Lehrmittel "${book}" ` : "";
  if (cfg.kind === "foreign") {
    return `Du analysierst fotografierte Seiten ${src}für das Fach ${cfg.label} (${ctx}, Lernstufe A1/A2).
${COMMON}

Regeln:
- vocab: Wörter und Wendungen mit der Form in der Fremdsprache (en) und der deutschen Übersetzung (de). Steht die Übersetzung nicht auf der Seite, liefere eine kurze, kindgerechte deutsche Übersetzung.${cfg.lang === "en" ? ' Verben im Infinitiv mit "to ".' : ""} Einen Beispielsatz (example) NUR angeben, wenn er genau so auf den Seiten steht und das Wort enthält; sonst weglassen. Keine eigenen Beispielsätze erfinden.
- grammar: Grammatikregeln, die auf der Seite erklärt werden, kurz auf Deutsch zusammengefasst (rule). examples nur mit Sätzen, die auf der Seite stehen (sonst leere Liste).
- texts: Lese- oder Hörtexte in Originalwortlaut (text) mit optionalem Titel.
- exercises: Übungsaufgaben als Lückensätze oder Fragen. prompt enthält die Aufgabe (Lücken als "___"), answer die Lösung. Nur wenn die Lösung eindeutig ableitbar ist.
- title: kurzer Titel der Lerneinheit.

${JSON_SHAPE}`;
  }
  if (cfg.kind === "german") {
    return `Du analysierst fotografierte Seiten ${src}für das Fach Deutsch (${ctx}).
${COMMON}

Regeln:
- Schweizer Rechtschreibung: Texte und Wörter genau so übernehmen wie im Buch (kein ß, immer "ss"). Gross-/Kleinschreibung, Umlaute und Satzzeichen exakt erhalten.
- vocab: Fachbegriffe und Merkwörter, die gelernt werden sollen (z. B. "Nomen", "Akkusativ", "Wortfamilie", "Präteritum", "wörtliche Rede" oder Wörter aus Rechtschreib-Wortlisten). en = der Begriff oder das Wort genau wie im Buch; de = kurze, kindgerechte Erklärung (höchstens 12 Wörter; steht im Buch eine Erklärung, kürze sie; bei Rechtschreibwörtern der Hinweis, z. B. "Dehnungs-h"); example = ein Beispielsatz NUR wenn er genau so im Buch steht, sonst weglassen.
- grammar: Merkwissen und Regeln (Kästen wie "Merke", "Wissen"), kurz in einfachen Worten zusammengefasst (rule); examples nur mit Sätzen, die auf der Seite stehen (sonst leere Liste).
- texts: Lese- und Diktattexte im exakten Wortlaut (text) mit optionalem Titel. Keine Aufgabenstellungen als Text aufnehmen.
- exercises: Übungsaufgaben mit eindeutiger Lösung als Lückensätze (Lücke als "___") oder Fragen. prompt enthält die Aufgabe, answer die Lösung.
- title: kurzer Titel der Lerneinheit, z. B. "Die vier Fälle".

${JSON_SHAPE}`;
  }
  return `Du analysierst fotografierte Seiten ${src}für das Fach ${cfg.label} (${ctx}). Typische Themen des Fachs: ${cfg.focus}.
${COMMON}

Regeln:
- Schweizer Rechtschreibung (kein ß, immer "ss").
- vocab: Fachbegriffe, Namen, Formeln und Merkwörter, die gelernt werden sollen. en = der Begriff (oder die Formel) genau wie im Buch; de = kurze, kindgerechte Erklärung (höchstens 15 Wörter; steht im Buch eine Erklärung oder Definition, kürze sie; bei Formeln ein Satz, wann man sie braucht); example = ein Beispiel NUR wenn es genau so im Buch steht (bei Mathematik gern eine Beispielrechnung aus dem Buch), sonst weglassen.
- grammar: Merkwissen, Regeln, Zusammenfassungen und Kästen ("Merke", "Wichtig"), kurz in einfachen Worten (rule); examples nur aus dem Buch (sonst leere Liste).
- texts: Informationstexte, Quellen und Lesetexte im exakten Wortlaut (text) mit optionalem Titel. Keine Aufgabenstellungen als Text aufnehmen.
- exercises: Aufgaben mit eindeutiger Lösung (Rechenaufgaben, Lückensätze mit "___", Fragen mit kurzer Antwort). prompt enthält die Aufgabe, answer die Lösung. Nur wenn die Lösung eindeutig ist.
- title: kurzer Titel der Lerneinheit.

${JSON_SHAPE}`;
}

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export function normalizeDraft(raw: any): Draft {
  const vocab = (Array.isArray(raw?.vocab) ? raw.vocab : [])
    .map((v: any) => ({ en: str(v?.en), de: str(v?.de), example: str(v?.example) || undefined }))
    .filter((v: { en: string; de: string }) => v.en && v.de);
  const grammar = (Array.isArray(raw?.grammar) ? raw.grammar : [])
    .map((g: any) => ({
      rule: str(g?.rule),
      examples: (Array.isArray(g?.examples) ? g.examples : []).map(str).filter(Boolean),
    }))
    .filter((g: { rule: string }) => g.rule);
  const texts = (Array.isArray(raw?.texts) ? raw.texts : [])
    .map((t: any) => ({ title: str(t?.title) || undefined, text: str(t?.text) }))
    .filter((t: { text: string }) => t.text);
  const exercises = (Array.isArray(raw?.exercises) ? raw.exercises : [])
    .map((e: any) => ({ prompt: str(e?.prompt), answer: str(e?.answer) }))
    .filter((e: { prompt: string; answer: string }) => e.prompt && e.answer);
  return { title: str(raw?.title) || "Neue Lerneinheit", vocab, grammar, texts, exercises };
}

function parseJson(content: string): unknown {
  const cleaned = content.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  return JSON.parse(cleaned);
}

/** Einfacher Text-Aufruf mit JSON-Antwort (ohne Bilder, ohne Denkphase). */
export async function chatJson(system: string, user: string, maxTokens = 8000): Promise<unknown> {
  const key = process.env.DEEPSEEK_API_KEY;
  if (!key) throw new Error("DEEPSEEK_API_KEY fehlt");
  const res = await fetch(`${BASE}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: MODEL,
      temperature: 0.4,
      thinking: { type: "disabled" },
      max_tokens: maxTokens,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
    signal: AbortSignal.timeout(180_000),
  });
  if (!res.ok) throw new Error(`DeepSeek ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const json: any = await res.json();
  const text: string = json?.choices?.[0]?.message?.content ?? "";
  if (!text) throw new Error(`Leere Antwort vom Modell (Grund: ${json?.choices?.[0]?.finish_reason ?? "unbekannt"})`);
  return parseJson(text);
}

export async function analyzeImages(images: { mime: string; data: Buffer }[], subject = "english"): Promise<Draft> {
  const key = process.env.DEEPSEEK_API_KEY;
  if (!key) throw new Error("DEEPSEEK_API_KEY fehlt");

  const content: unknown[] = [
    { type: "text", text: `Analysiere diese ${images.length} Buchseite(n) und erstelle den Lernstoff.` },
    ...images.map((img) => ({
      type: "image_url",
      image_url: { url: `data:${img.mime};base64,${img.data.toString("base64")}`, detail: "high" },
    })),
  ];

  const res = await fetch(`${BASE}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: MODEL,
      temperature: 0.2,
      // Das Modell denkt sonst vor der Antwort; bei dichten Seiten frisst das max_tokens und content bleibt leer.
      thinking: { type: process.env.DEEPSEEK_THINKING === "1" ? "enabled" : "disabled" },
      max_tokens: 16000,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt(subjectOrDefault(subject), getSetting(`book_${subject}`) ?? subjectOrDefault(subject).defaultBook) },
        { role: "user", content },
      ],
    }),
    signal: AbortSignal.timeout(180_000),
  });

  if (!res.ok) {
    const body = (await res.text()).slice(0, 300);
    throw new Error(`DeepSeek ${res.status}: ${body}`);
  }
  const json: any = await res.json();
  const text: string = json?.choices?.[0]?.message?.content ?? "";
  if (!text) {
    const reason = json?.choices?.[0]?.finish_reason ?? "unbekannt";
    const refusal = json?.choices?.[0]?.message?.refusal;
    console.error("DeepSeek leere Antwort:", JSON.stringify({ reason, usage: json?.usage, refusal }).slice(0, 400));
    throw new Error(`Leere Antwort vom Modell (Grund: ${reason}${refusal ? `, ${String(refusal).slice(0, 120)}` : ""}). Bitte nochmal versuchen oder weniger Seiten auf einmal senden.`);
  }
  return normalizeDraft(parseJson(text));
}
