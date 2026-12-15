export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

import type { Lang } from "../shared/subjects";

// Ein einziges Audio-Element: iOS schaltet es nach dem ersten Tipp dauerhaft frei.
let player: HTMLAudioElement | null = null;

// Leere WAV-Datei: zum „Entsperren“ des Audio-Elements beim ersten Tipp (iOS blockiert sonst automatisches Abspielen)
const SILENT = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=";
let unlocked = false;
export function unlockAudio() {
  if (unlocked) return;
  unlocked = true;
  player ??= new Audio();
  player.src = SILENT;
  player.play().catch(() => (unlocked = false)); // nicht pausieren: könnte ein echtes speak() im selben Tipp abbrechen
}

const BROWSER_LANG = { en: "en-GB", de: "de-CH", fr: "fr-CH", it: "it-CH" } as const;
function browserVoice(text: string, lang: Lang = "en") {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = BROWSER_LANG[lang];
  u.rate = 0.9;
  const all = window.speechSynthesis.getVoices();
  const voice = all.find((v) => v.lang.replace("_", "-") === u.lang) ?? all.find((v) => v.lang.startsWith(lang));
  if (voice) u.voice = voice;
  window.speechSynthesis.speak(u);
}

export const voiceCfg: { voices: Record<string, string>; slow: boolean } = { voices: {}, slow: false };
export type SpeakOpts = { voice?: string; slow?: boolean; speed?: number; lang?: Lang };

function ttsUrl(text: string, o?: SpeakOpts) {
  const lang = o?.lang ?? "en";
  const voice = o?.voice ?? voiceCfg.voices[lang];
  const speed = o?.speed ?? (o?.slow ?? voiceCfg.slow ? 1 : 0);
  return `/api/tts?text=${encodeURIComponent(text)}${voice ? `&voice=${encodeURIComponent(voice)}&speed=${speed}` : `&lang=${lang}&speed=${speed}`}`;
}

export function speak(raw: string, keepTo = false, override?: SpeakOpts) {
  const lang = override?.lang ?? "en";
  const text = keepTo || lang !== "en" ? raw : raw.replace(/^to\s+/i, "");
  player ??= new Audio();
  player.pause();
  player.onended = null;
  player.src = ttsUrl(text, override);
  player.onerror = () => browserVoice(text, lang);
  player.play().catch((e) => {
    if (e?.name !== "AbortError" && e?.name !== "NotAllowedError") browserVoice(text, lang);
  });
}

/** Spielt Text ab und meldet das Ende (true) oder den Abbruch durch einen neuen Aufruf (false). Für das Diktat. */
let playToken = 0;
export function stopSpeaking() {
  playToken++;
  player?.pause();
}
export function speakAsync(text: string, o?: SpeakOpts): Promise<boolean> {
  const token = ++playToken;
  player ??= new Audio();
  player.pause();
  return new Promise((resolve) => {
    const p = player!;
    const finish = (ok: boolean) => {
      p.onended = null;
      p.onerror = null;
      resolve(ok && token === playToken);
    };
    p.onended = () => finish(true);
    p.onerror = () => finish(false);
    p.src = ttsUrl(text, o);
    p.play().catch(() => finish(false));
  });
}
export const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[’']/g, "'")
    .replace(/[^a-z0-9' ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Akzeptiert Alternativen ("a / b", "a; b") und optionales "to " bei Verben. */
export function matches(input: string, expected: string): boolean {
  const got = norm(input);
  if (!got) return false;
  return expected
    .split(/[\/;]/)
    .map(norm)
    .filter(Boolean)
    .some((alt) => alt === got || alt.replace(/^to /, "") === got.replace(/^to /, ""));
}

export const modeLabel: Record<string, string> = {
  flash: "Karteikarten",
  quiz: "Multiple Choice",
  type: "Tippen",
  listen: "Hören",
  cloze: "Lückentext",
  grammar: "Grammatik",
  memory: "Memory",
  dictation: "Diktat",
  truefalse: "Richtig oder falsch",
  match: "Zuordnen",
  classify: "Einfärben",
  scramble: "Buchstabensalat",
  guess: "Wörter-Raten",
  trainer: "Rechentrainer",
  order: "Reihenfolge",
};

export const fmtDate = (s: string) => {
  const d = new Date(s.replace(" ", "T") + "Z");
  return d.toLocaleDateString("de-CH", { day: "2-digit", month: "2-digit", year: "numeric" });
};

// ---- Fristen (Datum als YYYY-MM-DD in lokaler Zeit) ----
const p2 = (n: number) => String(n).padStart(2, "0");
export const isoDate = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const inDays = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return isoDate(d);
};
/** Nächster Montag nach heute (ist heute Montag, dann in 7 Tagen). */
export const nextMonday = () => inDays(((8 - new Date().getDay()) % 7) || 7);
export const daysUntil = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  const now = new Date();
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
};
const WD = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
export const fmtDue = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${WD[new Date(y, m - 1, d).getDay()]} ${p2(d)}.${p2(m)}.${y}`;
};
export function dueInfo(iso: string): { tone: "over" | "soon" | "ok"; text: string } {
  const n = daysUntil(iso);
  if (n < 0) return { tone: "over", text: n === -1 ? "Frist gestern abgelaufen" : `Frist seit ${-n} Tagen abgelaufen` };
  if (n === 0) return { tone: "soon", text: "Frist heute" };
  if (n === 1) return { tone: "soon", text: "Frist morgen" };
  return { tone: n <= 2 ? "soon" : "ok", text: `Frist in ${n} Tagen` };
}

export const addToIso = (iso: string, n: number) => {
  const [y, m, d] = iso.split("-").map(Number);
  return isoDate(new Date(y, m - 1, d + n));
};
/** Nächster Montag nach einem Basisdatum. */
export const mondayAfter = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  const wd = new Date(y, m - 1, d).getDay();
  return addToIso(iso, ((8 - wd) % 7) || 7);
};
export const isUpcoming = (start: string | null) => !!start && daysUntil(start) > 0;
export function startInfo(iso: string): string {
  const n = daysUntil(iso);
  if (n <= 0) return "läuft";
  return n === 1 ? "Start morgen" : `Start in ${n} Tagen`;
}

// ---- Wochen-Gruppierung der Einheiten ----
const dayDiff = (a: string, b: string) => {
  const [ay, am, ad] = a.split("-").map(Number);
  const [by, bm, bd] = b.split("-").map(Number);
  return Math.round((Date.UTC(ay, am - 1, ad) - Date.UTC(by, bm - 1, bd)) / 86400000);
};
/** Montag der Woche, in der das Datum liegt. */
export const weekStart = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return addToIso(iso, -((new Date(y, m - 1, d).getDay() + 6) % 7));
};
/** ISO-Kalenderwoche. */
export const isoWeek = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  return Math.ceil(((t.getTime() - Date.UTC(t.getUTCFullYear(), 0, 1)) / 86400000 + 1) / 7);
};
const dm = (iso: string) => {
  const [, m, d] = iso.split("-");
  return `${d}.${m}.`;
};

type Schedulable = { id: number; startDate: string | null; dueDate: string | null };

/**
 * Reihenfolge: zuerst ungeplante Einheiten (ohne Frist und ohne künftigen Start), dann überfällige,
 * dann je eine Gruppe pro Woche (oder pro zwei Wochen), siehe `key`.
 */
export function groupUnits<T extends Schedulable>(units: T[], span: 1 | 2) {
  const today = isoDate(new Date());
  const isPlanned = (u: T) => !!u.dueDate || (!!u.startDate && u.startDate > today);
  // Zuordnung zur Woche: künftiger Start zählt ab Start; sonst zählt die Frist als „bis einschliesslich Vortag“,
  // damit „Montag bis nächsten Montag“ in die laufende Woche gehört (Frist Mo 21.12. → Woche 14.–20.12.).
  const key = (u: T) => {
    if (u.startDate && u.startDate > today) return u.startDate;
    const d = addToIso(u.dueDate!, -1);
    return d < today ? today : d;
  };
  const byKey = (a: T, b: T) => key(a).localeCompare(key(b)) || (a.dueDate ?? "").localeCompare(b.dueDate ?? "") || a.id - b.id;

  const unplanned = units.filter((u) => !isPlanned(u)).sort((a, b) => b.id - a.id);
  const planned = units.filter(isPlanned);
  const overdue = planned.filter((u) => u.dueDate && u.dueDate < today).sort(byKey);
  const upcoming = planned.filter((u) => !(u.dueDate && u.dueDate < today)).sort(byKey);

  const base = weekStart(today);
  const buckets = new Map<number, T[]>();
  for (const u of upcoming) {
    const idx = Math.floor(dayDiff(weekStart(key(u)), base) / 7 / span);
    buckets.set(idx, [...(buckets.get(idx) ?? []), u]);
  }
  const weeks = [...buckets.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([idx, list]) => {
      const start = addToIso(base, idx * span * 7);
      const end = addToIso(start, span * 7 - 1);
      const w1 = isoWeek(start);
      const label =
        span === 1
          ? idx === 0 ? "Diese Woche" : idx === 1 ? "Nächste Woche" : `KW ${w1}`
          : idx === 0 ? "Diese und nächste Woche" : `KW ${w1}–${isoWeek(addToIso(start, 7))}`;
      return { idx, label, range: `${dm(start)}–${dm(end)}`, units: list };
    });
  return { unplanned, overdue, weeks };
}

// ---- Strenge Prüfung (Deutsch: Gross-/Kleinschreibung, Umlaute und Satzzeichen zählen) ----
// Schweizer Rechtschreibung: „ß“ gilt wie „ss“; Anführungszeichen-Varianten sind gleichwertig.
const strictNorm = (s: string) =>
  s
    .normalize("NFC")
    .replace(/ß/g, "ss")
    .replace(/[„“”«»]/g, '"')
    .replace(/[’‘`´]/g, "'")
    .replace(/\s+/g, " ")
    .trim();

export function matchesStrict(input: string, expected: string): boolean {
  const got = strictNorm(input);
  if (!got) return false;
  return expected.split(/\s\/\s|;/).map(strictNorm).filter(Boolean).some((alt) => alt === got);
}

export type DiffWord = { w: string; ok: boolean };
/** Wortweiser Vergleich (längste gemeinsame Folge): markiert falsche Wörter in der Eingabe und die richtigen Wörter in der Vorlage. */
export function diffWords(input: string, expected: string): { user: DiffWord[]; right: DiffWord[] } {
  const a = strictNorm(input).split(" ").filter(Boolean);
  const b = strictNorm(expected).split(" ").filter(Boolean);
  const dp: number[][] = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const user: DiffWord[] = [];
  const right: DiffWord[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      user.push({ w: a[i], ok: true });
      right.push({ w: b[j], ok: true });
      i++;
      j++;
    } else if (j >= b.length || (i < a.length && dp[i + 1][j] >= dp[i][j + 1])) {
      user.push({ w: a[i++], ok: false });
    } else {
      right.push({ w: b[j++], ok: false });
    }
  }
  return { user, right };
}

/** Mathematik: Zahlen und Terme vergleichen (Komma = Punkt, Leerzeichen und Minuszeichen-Varianten egal; Alternativen mit " / "). */
const mathNorm = (s: string) => s.toLowerCase().replace(/[−–]/g, "-").replace(/,/g, ".").replace(/\s+/g, "").replace(/\.0+$/, "");
export function matchesMath(input: string, expected: string): boolean {
  const got = mathNorm(input);
  if (!got) return false;
  const isNum = (v: string) => /^-?\d+(\.\d+)?$/.test(v);
  return expected.split(/\s\/\s/).map(mathNorm).some((alt) => alt === got || (isNum(alt) && isNum(got) && Math.abs(Number(alt) - Number(got)) < 1e-9));
}

// ---- Wortspiele (Buchstabensalat, Wörter-Raten) ----
/** Grossbuchstaben ohne Akzente: „é“ zählt beim Raten wie „e“. */
export const fold = (c: string) => c.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ß/g, "s").toUpperCase();
/** Begriffe, die sich als Wortspiel eignen: nur Buchstaben, Leerzeichen, Bindestrich; 3 bis 16 Buchstaben. */
export function wordGameTerm(term: string): string | null {
  const t = term.replace(/^to\s+/i, "").trim();
  const letters = [...t].filter((c) => /\p{L}/u.test(c)).length;
  return /^[\p{L}\- ']+$/u.test(t) && letters >= 3 && letters <= 16 ? t : null;
}
