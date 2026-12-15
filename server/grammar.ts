import { db } from "./db";
import { chatJson } from "./analyze";
import type { Draft } from "../shared/types";
import { subjectOrDefault, type SubjectConfig } from "../shared/subjects";
import { getSetting } from "./db";

const SYSTEM_EN = `Du erstellst Grammatik-Übungen für Englisch aus dem Lernstoff einer Buch-Einheit ("Open World 1", 7. Klasse, Schweiz, Niveau A1/A2, deutschsprachige Lernende).

Vorgehen:
1. Erkenne, welche Grammatikthemen im Lernstoff tatsächlich vorkommen (Grammatikregeln, Beispielsätze, Texte, Übungen). Typische Themen: Steigerungsformen der Adjektive (Komparativ/Superlativ), Present Simple, Present Continuous, Past Simple (regelmässig/unregelmässig), going to / will, Plural, Artikel a/an/the, Possessivbegleiter und 's, Fragebildung und Verneinung, Modalverben, Präpositionen, Zählbares/Unzählbares (some/any/much/many).
2. Nimm nur Themen, die im Lernstoff erkennbar sind. Erfinde keine Themen, die nicht vorkommen. Ist keine Grammatik erkennbar, antworte {"topics": []}.
3. Erstelle pro Thema 5 bis 8 Aufgaben, höchstens 5 Themen. Mische die Typen: etwa 60% "gap" (Lücke ausfüllen/Form bilden), 40% "choice" (Auswahl).

Regeln für die Aufgaben:
- Kurze, alltagsnahe Sätze für Jugendliche; nutze nach Möglichkeit Wörter und Themen der Einheit.
- Genau eine richtige Lösung und genau EINE Lücke "___" pro Satz. "answer" enthält nur das, was in die Lücke gehört; Wörter, die schon im Satz stehen, nie wiederholen (falsch: "I ___ from Bern" → "I'm"; richtig: "am" oder den Satz anders bauen, z. B. "___ from Bern." → "I'm / I am").
- gap: "hint" enthält die Grundform in Klammern, z. B. "(tall)" oder "(go)", sonst leer. "answer" enthält alle akzeptierten Schreibweisen, getrennt durch " / " (z. B. "is not / isn't").
- choice: "options" mit 3 bis 4 Möglichkeiten, die richtige davon exakt gleich wie "answer". Die falschen sollen typische Fehler sein (z. B. "more tall", "taller than").
- "explanation": ein kurzer deutscher Satz, der die Regel nennt (z. B. "Kurze Adjektive steigert man mit -er: tall → taller.").

Antworte ausschliesslich mit JSON:
{"topics": [{"topic": string (deutscher Name des Themas), "items": [{"type": "gap"|"choice", "prompt": string, "hint": string, "options": string[], "answer": string, "explanation": string}]}]}`;

const SYSTEM_DE = `Du erstellst Übungsaufgaben für Deutsch aus dem Lernstoff einer Buch-Einheit ("Deutsch Sieben", Lehrmittelverlag Zürich, 7. Klasse, Schweiz, Lehrplan 21).

Vorgehen:
1. Erkenne, welche Themen im Lernstoff tatsächlich vorkommen (Merkwissen, Beispielsätze, Texte, Übungen, Begriffe). Typische Themen: Fälle (Nominativ, Akkusativ, Dativ, Genitiv; Fragen wer/was, wen/was, wem, wessen), Wortarten (Nomen, Verben, Adjektive, Pronomen, Artikel, Präpositionen, Konjunktionen), Zeiten (Präsens, Präteritum, Perfekt, Plusquamperfekt, Futur), Satzglieder (Subjekt, Prädikat, Objekte, adverbiale Bestimmungen), Satzarten, Haupt- und Nebensatz, wörtliche Rede und Satzzeichen, Komma, Rechtschreibung (das/dass, Gross-/Kleinschreibung, Dehnung, Schärfung/Doppelkonsonant, ie, s-Laute, ä/e, äu/eu), Wortbildung (Wortfamilien, Zusammensetzungen, Vor- und Nachsilben), Textverständnis.
2. Nimm nur Themen, die im Lernstoff erkennbar sind. Erfinde keine Themen. Ist nichts erkennbar, antworte {"topics": []}.
3. Pro Thema 5 bis 8 Aufgaben, höchstens 5 Themen. Mische die Typen: etwa 50% "gap", 30% "choice", 20% "question" (Fragen zum Text nur, wenn ein Text vorhanden ist). Zusätzlich pro passendem Thema 1 bis 2 Aufgaben vom Typ "classify" (Einfärben), vor allem bei Fällen, Wortarten und Satzgliedern.

Regeln:
- Schweizer Rechtschreibung: kein ß, immer "ss" ("Strasse", "heissen"). Gross-/Kleinschreibung und Umlaute korrekt.
- Kurze, alltagsnahe Sätze für Jugendliche; nutze nach Möglichkeit Wörter und Themen der Einheit.
- gap/choice: genau EINE Lücke "___" pro Satz, genau eine richtige Lösung. gap: "hint" nennt, was gesucht ist, z. B. "(Dativ)", "(Präteritum von gehen)", "(das oder dass)", sonst leer. "answer" nennt nur das, was in die Lücke gehört, mehrere akzeptierte Schreibweisen getrennt durch " / ". choice: "options" mit 3 bis 4 Möglichkeiten, die richtige davon exakt gleich wie "answer"; falsche Möglichkeiten sind typische Fehler.
- question: Frage zu einem Textausschnitt. "hint" enthält den Textausschnitt (1 bis 3 Sätze, wörtlich aus dem Text der Einheit), "prompt" die Frage (ohne "___"), "options" 3 bis 4 Antworten, die richtige davon exakt gleich wie "answer".
- classify (Einfärben): ein kurzer Satz (4 bis 12 Wörter) wird in Teile zerlegt, die der Lernende einer Kategorie zuordnet. "prompt" ist die Anweisung (z. B. "Färbe die Fälle ein." oder "Markiere die Wortarten."), "options" enthält 2 bis 4 Kategorien (z. B. ["Nominativ","Akkusativ","Dativ","Genitiv"] oder ["Nomen","Verb","Adjektiv"]), "answer" bleibt leer, stattdessen steht in "segments" die Zerlegung in Reihenfolge: [{"t": "Der Hund", "l": "Nominativ"}, {"t": "gibt", "l": null}, ...]. "t" ist ein Wort oder eine Wortgruppe (bei Fällen ganze Nominalgruppen wie "dem kleinen Kind"), "l" die richtige Kategorie oder null für Teile, nach denen nicht gefragt wird. Es müssen mindestens 2 Teile eine Kategorie haben. Alle Teile zusammen ergeben genau den Satz.
- "explanation": ein kurzer Satz mit der Regel oder der Begründung (z. B. "Nach «wegen» steht der Genitiv: wegen des Regens.").

Antworte ausschliesslich mit JSON:
{"topics": [{"topic": string (Name des Themas), "items": [{"type": "gap"|"choice"|"question"|"classify", "prompt": string, "hint": string, "options": string[], "answer": string, "explanation": string}]}]}`;

/** Sachfächer (Mathematik, Natur und Technik, RZG, …): Begriffe, Aussagen, Reihenfolgen, Rechen- und Wissensfragen. */
const systemSach = (label: string, focus: string, book: string) => `Du erstellst Übungsaufgaben für das Fach ${label} aus dem Lernstoff einer Buch-Einheit${book ? ` (Lehrmittel "${book}")` : ""} (7. Klasse, Schweiz, Lehrplan 21). Typische Themen des Fachs: ${focus}.

Vorgehen:
1. Erkenne, welche Themen im Lernstoff tatsächlich vorkommen (Begriffe, Merkwissen, Texte, Übungen). Nimm nur Themen, die erkennbar sind. Erfinde keine Themen und keine Fakten, die nicht im Lernstoff oder allgemein gesichertes Schulwissen dazu sind. Ist nichts erkennbar, antworte {"topics": []}.
2. Pro Thema 5 bis 8 Aufgaben, höchstens 5 Themen. Mische die Typen, damit es abwechslungsreich und anschaulich wird:
   - "choice" mit Aussagen zum Beurteilen: options genau ["Richtig", "Falsch"], prompt ist eine Aussage (ohne "___"), answer "Richtig" oder "Falsch". Etwa je die Hälfte richtig und falsch.
   - "choice" mit 3 bis 4 Antworten (Fragen zum Verständnis oder Zuordnen eines Begriffs), die richtige davon exakt gleich wie "answer"; die falschen sind typische Verwechslungen.
   - "gap": ein Satz oder eine Rechnung mit genau einer Lücke "___" und eindeutiger Lösung (Zahl, Begriff, Wort). "hint" nennt Einheit oder Form, z. B. "(in cm²)". "answer" enthält alle akzeptierten Schreibweisen, getrennt durch " / ". Bei Rechnungen nur die Zahl, ohne Einheit.
   - "order": Reihenfolge herstellen (Zeitstrahl, Schritte eines Vorgangs, Rechenschritte, Grössen ordnen). "prompt" sagt, was geordnet wird, "options" enthält 3 bis 6 Einträge in der RICHTIGEN Reihenfolge, "answer" ist leer. Nur wenn die Reihenfolge eindeutig ist.
   - "question": Frage zu einem Textausschnitt, nur wenn ein Text vorhanden ist. "hint" enthält den Ausschnitt (1 bis 3 Sätze, wörtlich aus dem Text), "prompt" die Frage, "options" 3 bis 4 Antworten, die richtige exakt gleich wie "answer".
3. Etwa 30% Richtig/Falsch, 25% Auswahl, 25% Lücken, 10% Reihenfolgen, 10% Textfragen (wo sinnvoll).

Regeln:
- Schweizer Rechtschreibung (kein ß, immer "ss"). Kurze, klare Sätze für Jugendliche, nutze Begriffe und Beispiele der Einheit.
- Genau eine richtige Lösung. Rechne bei Zahlenaufgaben nach.
- "explanation": ein kurzer Satz mit Regel oder Begründung (bei Rechnungen der Rechenweg).

Antworte ausschliesslich mit JSON:
{"topics": [{"topic": string (Name des Themas), "items": [{"type": "gap"|"choice"|"question"|"order", "prompt": string, "hint": string, "options": string[], "answer": string, "explanation": string}]}]}`;

/** Prompt je Fach: Deutsch und Englisch haben eigene Fassungen, andere Fremdsprachen leiten sich von Englisch ab. */
function systemFor(cfg: SubjectConfig, book: string): string {
  if (cfg.kind === "german") return SYSTEM_DE;
  if (cfg.kind === "knowledge") return systemSach(cfg.label, cfg.focus, book);
  if (cfg.lang === "en") return SYSTEM_EN;
  return SYSTEM_EN
    .replace("für Englisch", `für ${cfg.langName}`)
    .replace(/\("Open World 1", /, book ? `("${book}", ` : "(")
    .replace(/Typische Themen: .*\n/, `Typische Themen: ${cfg.focus}.\n`)
    .replace("Regeln für die Aufgaben:", `Regeln für die Aufgaben:\n- Die Aufgaben stehen in der Fremdsprache ${cfg.langName}; die Beispiele unten sind englisch und dienen nur als Muster. Erklärungen schreibst du auf Deutsch.`);
}

type RawItem = {
  segments?: unknown; type?: string; prompt?: string; hint?: string; options?: unknown; answer?: string; explanation?: string };
const s = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export type GrammarStatus = "pending" | "generating" | "ready" | "none" | "error";

export function setGrammarStatus(unitId: number, status: GrammarStatus, error = "") {
  db.prepare(`UPDATE units SET grammar_status = ?, grammar_error = ? WHERE id = ?`).run(status, error, unitId);
}

function buildInput(unitId: number): string | null {
  const u = db.prepare(`SELECT title, grammar, texts, exercises FROM units WHERE id = ?`).get(unitId) as
    | { title: string; grammar: string; texts: string; exercises: string }
    | undefined;
  if (!u) return null;
  const vocab = (db.prepare(`SELECT en FROM cards WHERE unit_id = ? ORDER BY id LIMIT 120`).all(unitId) as { en: string }[]).map((c) => c.en);
  const texts = (JSON.parse(u.texts) as { text: string }[]).map((t) => t.text).join("\n\n").slice(0, 4000);
  return JSON.stringify({
    einheit: u.title,
    grammatikregeln: JSON.parse(u.grammar),
    uebungen_aus_dem_buch: (JSON.parse(u.exercises) as unknown[]).slice(0, 25),
    texte: texts,
    wortschatz: vocab,
  });
}

export function normalize(raw: any): { topic: string; type: "gap" | "choice" | "question" | "order" | "classify"; prompt: string; hint: string; options: string[]; answer: string; explanation: string }[] {
  const out: ReturnType<typeof normalize> = [];
  for (const t of Array.isArray(raw?.topics) ? raw.topics : []) {
    const topic = s(t?.topic);
    if (!topic) continue;
    for (const it of (Array.isArray(t?.items) ? t.items : []) as RawItem[]) {
      const prompt = s(it.prompt);
      let answer = s(it.answer);
      const type = it.type === "choice" ? "choice" : it.type === "question" ? "question" : it.type === "order" ? "order" : it.type === "classify" ? "classify" : "gap";
      if (type === "classify") {
        // Einfärben: Zerlegung in Teile mit Kategorie; Satz = alle Teile zusammen
        const labels = Array.from(new Set((Array.isArray(it.options) ? it.options : []).map(s).filter(Boolean)));
        const segs = (Array.isArray(it.segments) ? it.segments : [])
          .map((x: any) => ({ t: s(x?.t), l: x?.l == null || x.l === "" ? null : s(x.l) }))
          .filter((x) => x.t);
        const ok =
          labels.length >= 2 && labels.length <= 5 && segs.length >= 3 && segs.length <= 16 &&
          segs.every((x) => x.t.length <= 40 && (x.l === null || labels.includes(x.l))) &&
          segs.filter((x) => x.l).length >= 2;
        if (!prompt || !ok) continue;
        out.push({ topic, type, prompt, hint: "", options: labels, answer: JSON.stringify(segs), explanation: s(it.explanation) });
        continue;
      }
      if (type === "order") {
        // Reihenfolge: options stehen in der richtigen Reihenfolge; der Client mischt sie
        const opts = (Array.isArray(it.options) ? it.options : []).map(s).filter(Boolean);
        if (!prompt || opts.length < 3 || opts.length > 6 || new Set(opts).size !== opts.length) continue;
        out.push({ topic, type, prompt, hint: "", options: opts, answer: opts.join(" | "), explanation: s(it.explanation) });
        continue;
      }
      if (!prompt || !answer) continue;
      if (type === "question") {
        if (!s(it.hint) || prompt.includes("___")) continue; // Frage braucht einen Textausschnitt und keine Lücke
      } else if (type === "gap" ? prompt.split("___").length !== 2 : prompt.split("___").length > 2) {
        continue; // Lücken-Aufgabe: genau eine Lücke; Auswahl: höchstens eine (Aussagen und Fragen haben keine)
      }
      if (answer.includes("...")) continue;
      let options: string[] = [];
      if (type === "choice" || type === "question") {
        options = Array.from(new Set((Array.isArray(it.options) ? it.options : []).map(s).filter(Boolean)));
        if (!options.includes(answer) && !(options.length === 2 && options.includes("Richtig"))) options.push(answer);
        const tf = options.length === 2 && options.includes("Richtig") && options.includes("Falsch"); // Richtig/Falsch
        if (options.length < 3 && !tf) continue;
      }
      if ((type === "choice" || type === "question") && !options.includes(answer)) continue;
      out.push({ topic, type, prompt, hint: s(it.hint), options, answer, explanation: s(it.explanation) });
    }
  }
  return out;
}

/** Eingabe nur aus ergänzten Inhalten (vorhandene Aufgaben und Fortschritt bleiben erhalten). */
function buildAppendInput(unitId: number, only: Draft): string | null {
  const u = db.prepare(`SELECT title FROM units WHERE id = ?`).get(unitId) as { title: string } | undefined;
  if (!u) return null;
  const topics = (db.prepare(`SELECT DISTINCT topic FROM grammar_items WHERE unit_id = ?`).all(unitId) as { topic: string }[]).map((t) => t.topic);
  return JSON.stringify({
    einheit: u.title,
    hinweis: "Dies sind NEU ergänzte Seiten der Einheit. Wenn ein Thema schon vorhanden ist, verwende exakt denselben Themennamen.",
    bestehende_themen: topics,
    grammatikregeln: only.grammar,
    uebungen_aus_dem_buch: only.exercises.slice(0, 25),
    texte: only.texts.map((t) => t.text).join("\n\n").slice(0, 4000),
    wortschatz: only.vocab.map((v) => v.en).slice(0, 120),
  });
}

export async function generateGrammar(unitId: number, only?: Draft) {
  const input = only ? buildAppendInput(unitId, only) : buildInput(unitId);
  if (!input) return;
  const subject = (db.prepare(`SELECT subject FROM units WHERE id = ?`).get(unitId) as { subject: string } | undefined)?.subject;
  const cfg = subjectOrDefault(subject ?? "english");
  const SYSTEM = systemFor(cfg, getSetting(`book_${cfg.id}`) ?? cfg.defaultBook);
  setGrammarStatus(unitId, "generating");
  try {
    const items = normalize(await chatJson(SYSTEM, input, 9000));
    db.exec("BEGIN");
    try {
      if (!only) db.prepare(`DELETE FROM grammar_items WHERE unit_id = ?`).run(unitId);
      const ins = db.prepare(`INSERT INTO grammar_items (unit_id, topic, type, prompt, hint, options, answer, explanation) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
      for (const i of items) ins.run(unitId, i.topic, i.type, i.prompt, i.hint, JSON.stringify(i.options), i.answer, i.explanation);
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
    const total = (db.prepare(`SELECT COUNT(*) AS n FROM grammar_items WHERE unit_id = ?`).get(unitId) as { n: number }).n;
    setGrammarStatus(unitId, total ? "ready" : "none");
  } catch (e) {
    console.error("Grammatik-Erzeugung fehlgeschlagen:", (e as Error).message);
    setGrammarStatus(unitId, "error", (e as Error).message.slice(0, 200));
  }
}

// Einheiten nacheinander verarbeiten
let chain: Promise<unknown> = Promise.resolve();
export function queueGrammar(unitId: number, only?: Draft) {
  setGrammarStatus(unitId, "pending");
  chain = chain.then(() => generateGrammar(unitId, only)).catch(() => {});
}

/** Beim Start: unterbrochene und neue (noch nie verarbeitete) Einheiten nachholen. */
export function resumeGrammar() {
  db.exec(`UPDATE units SET grammar_status = 'pending' WHERE grammar_status = 'generating'`);
  const rows = db.prepare(`SELECT id FROM units WHERE grammar_status = 'pending' ORDER BY id`).all() as { id: number }[];
  for (const r of rows) queueGrammar(r.id);
}
