/** Rechentrainer: Aufgaben werden direkt im Browser erzeugt (ohne KI). Antworten sind Zahlen oder gekürzte Brüche („3/4“). */
export type Topic = "basic" | "fractions" | "percent" | "negative" | "powers" | "equations" | "formulas" | "mixed";
export type Task = { prompt: string; answer: string; hint?: string };

export const TOPICS: { id: Topic; label: string; desc: string }[] = [
  { id: "basic", label: "Grundrechnen", desc: "Plus, Minus, Mal, Geteilt" },
  { id: "fractions", label: "Brüche", desc: "Kürzen, Erweitern, Addieren, Dezimalzahl" },
  { id: "percent", label: "Prozent", desc: "Prozentwert, Prozentsatz, Rabatt" },
  { id: "negative", label: "Negative Zahlen", desc: "Rechnen unter und über null" },
  { id: "powers", label: "Potenzen und Wurzeln", desc: "Quadratzahlen, Wurzeln, Zehnerpotenzen" },
  { id: "equations", label: "Gleichungen", desc: "x ausrechnen" },
  { id: "formulas", label: "Formeln einsetzen", desc: "Fläche, Umfang, Volumen, Tempo" },
  { id: "mixed", label: "Gemischt", desc: "Alles durcheinander" },
];

const ri = (a: number, b: number) => Math.floor(Math.random() * (b - a + 1)) + a;
const pick = <T,>(a: T[]): T => a[ri(0, a.length - 1)];
export const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
const num = (n: number) => String(Math.round(n * 1e6) / 1e6); // Antwort: Punkt als Dezimalzeichen
const show = (n: number) => num(n).replace(".", ",").replace("-", "−"); // Anzeige: Komma und echtes Minus
const sgn = (n: number) => (n < 0 ? `(${show(n)})` : show(n));
const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const sup = (n: number) => String(n).split("").map((d) => SUP[Number(d)]).join("");
const frac = (n: number, d: number) => {
  const g = gcd(n, d);
  n /= g;
  d /= g;
  return d === 1 ? String(n) : `${n}/${d}`;
};
const SCALE = (l: number) => [0, 1, 2, 3][l] ?? 2;

function basic(l: number): Task {
  const op = pick(["+", "−", "·", "÷"]);
  const max = [0, 100, 1000, 10000][SCALE(l)];
  if (op === "+") {
    const a = ri(max / 10, max - 1), b = ri(max / 10, max - 1);
    return { prompt: `${a} + ${b} = ?`, answer: num(a + b) };
  }
  if (op === "−") {
    const a = ri(max / 5, max - 1), b = ri(max / 10, a);
    return { prompt: `${a} − ${b} = ?`, answer: num(a - b) };
  }
  if (op === "·") {
    const [a, b] = [[ri(2, 10), ri(2, 10)], [ri(11, 30), ri(2, 9)], [ri(12, 99), ri(11, 25)]][SCALE(l) - 1];
    return { prompt: `${a} · ${b} = ?`, answer: num(a * b) };
  }
  const [b, q] = [[ri(2, 10), ri(2, 10)], [ri(3, 12), ri(10, 50)], [ri(6, 25), ri(12, 80)]][SCALE(l) - 1];
  return { prompt: `${b * q} ÷ ${b} = ?`, answer: num(q) };
}

function fractions(l: number): Task {
  const kind = pick(l === 1 ? ["reduce", "extend", "same", "dec"] : ["reduce", "extend", "same", "diff", "diff", "dec"]);
  if (kind === "reduce") {
    let p: number, q: number;
    do { q = ri(2, l === 1 ? 9 : 15); p = ri(1, q - 1); } while (gcd(p, q) !== 1);
    const k = ri(2, l === 3 ? 9 : 6);
    return { prompt: `Kürze so weit wie möglich: ${p * k}/${q * k}`, answer: `${p}/${q}`, hint: "Antwort als Bruch, z. B. 3/4" };
  }
  if (kind === "extend") {
    const q = ri(2, 9), p = ri(1, q - 1), k = ri(2, l === 1 ? 5 : 9);
    return { prompt: `Erweitere: ${p}/${q} = ?/${q * k}`, answer: String(p * k), hint: "Gesucht ist der Zähler" };
  }
  if (kind === "same") {
    const q = ri(3, 12), a = ri(1, q - 2), b = ri(1, q - a);
    return { prompt: `${a}/${q} + ${b}/${q} = ?`, answer: frac(a + b, q), hint: "Als gekürzten Bruch (oder ganze Zahl)" };
  }
  if (kind === "diff") {
    const [d1, d2] = pick([[2, 3], [2, 4], [3, 4], [2, 5], [3, 6], [4, 6], [2, 6], [3, 5], [4, 8], [5, 10]]);
    const a = ri(1, d1 - 1), b = ri(1, d2 - 1);
    return { prompt: `${a}/${d1} + ${b}/${d2} = ?`, answer: frac(a * d2 + b * d1, d1 * d2), hint: "Als gekürzten Bruch (oder ganze Zahl)" };
  }
  const q = pick([2, 4, 5, 8, 10, 20, 25]), p = ri(1, q - 1);
  return { prompt: `${p}/${q} als Dezimalzahl = ?`, answer: num(p / q) };
}

function percent(l: number): Task {
  const kind = l === 1 ? "of" : pick(["of", "of", "rate", "discount"]);
  const ps = l === 1 ? [10, 20, 25, 50, 75] : [5, 10, 12, 15, 20, 25, 30, 35, 40, 60, 75];
  const p = pick(ps);
  const step = 100 / gcd(p, 100); // Grundwert so wählen, dass der Prozentwert ganzzahlig ist
  const base = step * ri(1, Math.max(1, Math.floor(400 / step)));
  const part = (base * p) / 100;
  if (kind === "of") return { prompt: `${p} % von ${base} = ?`, answer: num(part) };
  if (kind === "rate") return { prompt: `Wie viel Prozent sind ${part} von ${base}?`, answer: String(p), hint: "Antwort ohne %-Zeichen" };
  return { prompt: `Ein Artikel kostet ${base} CHF. Rabatt: ${p} %. Neuer Preis in CHF?`, answer: num(base - part) };
}

function negative(l: number): Task {
  const m = l === 1 ? 9 : l === 2 ? 15 : 25;
  const r = () => ri(-m, m) || 1;
  const kind = l === 1 ? pick(["+", "−"]) : pick(["+", "−", "·", "÷", "chain"]);
  if (kind === "+") { const a = r(), b = r(); return { prompt: `${sgn(a)} + ${sgn(b)} = ?`, answer: num(a + b) }; }
  if (kind === "−") { const a = r(), b = r(); return { prompt: `${sgn(a)} − ${sgn(b)} = ?`, answer: num(a - b) }; }
  if (kind === "·") { const a = ri(-12, 12) || 2, b = ri(-12, 12) || 3; return { prompt: `${sgn(a)} · ${sgn(b)} = ?`, answer: num(a * b) }; }
  if (kind === "÷") { const b = ri(-9, 9) || 2, q = ri(-12, 12) || 3; return { prompt: `${sgn(b * q)} ÷ ${sgn(b)} = ?`, answer: num(q) }; }
  const a = r(), b = r(), c = r();
  return { prompt: `${sgn(a)} + ${sgn(b)} − ${sgn(c)} = ?`, answer: num(a + b - c) };
}

function powers(l: number): Task {
  const kind = pick(l === 1 ? ["sq", "sqrt"] : ["sq", "sqrt", "pow", "ten"]);
  const max = [0, 12, 20, 25][SCALE(l)];
  if (kind === "sq") { const a = ri(2, max); return { prompt: `${a}² = ?`, answer: String(a * a) }; }
  if (kind === "sqrt") { const a = ri(2, max); return { prompt: `√${a * a} = ?`, answer: String(a) }; }
  if (kind === "pow") { const b = pick([2, 3, 4, 5]), e = b === 2 ? ri(3, 8) : b === 3 ? ri(2, 4) : ri(2, 3); return { prompt: `${b}${sup(e)} = ?`, answer: String(b ** e) }; }
  const e = ri(2, 5);
  return { prompt: `10${sup(e)} = ?`, answer: String(10 ** e) };
}

function equations(l: number): Task {
  const x = ri(-9, 15) || 4;
  const a = ri(2, l === 1 ? 5 : 9), b = ri(1, 20);
  const kinds = l === 1 ? ["x+", "x-", "ax"] : l === 2 ? ["ax+", "ax-", "ax", "x+"] : ["ax+", "ax-", "ax+", "x-"];
  const k = pick(kinds);
  if (k === "x+") return { prompt: `x + ${b} = ${x + b}`, answer: String(x), hint: "Gesucht: x" };
  if (k === "x-") return { prompt: `x − ${b} = ${x - b}`, answer: String(x), hint: "Gesucht: x" };
  if (k === "ax") return { prompt: `${a} · x = ${a * x}`, answer: String(x), hint: "Gesucht: x" };
  if (k === "ax+") return { prompt: `${a} · x + ${b} = ${a * x + b}`, answer: String(x), hint: "Gesucht: x" };
  return { prompt: `${a} · x − ${b} = ${a * x - b}`, answer: String(x), hint: "Gesucht: x" };
}

function formulas(l: number): Task {
  const m = [0, 12, 25, 60][SCALE(l)];
  const kind = pick(["rectA", "rectU", "sqA", "sqU", "tri", "cube", "cuboid", "speed", "circU", "circA"]);
  const a = ri(2, m), b = ri(2, m), c = ri(2, Math.min(m, 15));
  switch (kind) {
    case "rectA": return { prompt: `Rechteck: a = ${a} cm, b = ${b} cm. Fläche in cm²?`, answer: String(a * b), hint: "A = a · b" };
    case "rectU": return { prompt: `Rechteck: a = ${a} cm, b = ${b} cm. Umfang in cm?`, answer: String(2 * (a + b)), hint: "u = 2 · (a + b)" };
    case "sqA": return { prompt: `Quadrat: a = ${a} cm. Fläche in cm²?`, answer: String(a * a), hint: "A = a · a" };
    case "sqU": return { prompt: `Quadrat: a = ${a} cm. Umfang in cm?`, answer: String(4 * a), hint: "u = 4 · a" };
    case "tri": { const g = a % 2 === 0 ? a : a + 1; return { prompt: `Dreieck: g = ${g} cm, h = ${b} cm. Fläche in cm²?`, answer: String((g * b) / 2), hint: "A = g · h ÷ 2" }; }
    case "cube": { const s = Math.min(a, 12); return { prompt: `Würfel: a = ${s} cm. Volumen in cm³?`, answer: String(s ** 3), hint: "V = a · a · a" }; }
    case "cuboid": return { prompt: `Quader: a = ${Math.min(a, 20)} cm, b = ${Math.min(b, 20)} cm, c = ${c} cm. Volumen in cm³?`, answer: String(Math.min(a, 20) * Math.min(b, 20) * c), hint: "V = a · b · c" };
    case "speed": { const t = ri(2, 9), v = ri(3, 30); return { prompt: `Ein Auto fährt ${v * t} km in ${t} Stunden (gleichmässig). Tempo in km/h?`, answer: String(v), hint: "v = s ÷ t" }; }
    case "circU": { const r = ri(1, 15); return { prompt: `Kreis: r = ${r} cm. Umfang in cm? (π ≈ 3,14)`, answer: num(2 * 3.14 * r), hint: "u = 2 · π · r" }; }
    default: { const r = ri(1, 12); return { prompt: `Kreis: r = ${r} cm. Fläche in cm²? (π ≈ 3,14)`, answer: num(3.14 * r * r), hint: "A = π · r · r" }; }
  }
}

const GEN: Record<Exclude<Topic, "mixed">, (l: number) => Task> = { basic, fractions, percent, negative, powers, equations, formulas };

export function makeTasks(topic: Topic, level: number, n: number): Task[] {
  const out: Task[] = [];
  const seen = new Set<string>();
  let guard = 0;
  while (out.length < n && guard++ < n * 40) {
    const t = topic === "mixed" ? pick(Object.values(GEN))(level) : GEN[topic](level);
    if (seen.has(t.prompt)) continue;
    seen.add(t.prompt);
    out.push(t);
  }
  return out;
}

export { show as showNumber };
