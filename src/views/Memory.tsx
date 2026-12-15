import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "../api";
import { Ic } from "../icons";
import { shuffle, speak } from "../util";
import type { Card } from "../../shared/types";
import { subjectOrDefault } from "../../shared/subjects";

type Tile = { key: string; pair: number; text: string; lang: "en" | "de" };
const PAIRS = 8;

/** Gibt bis zu 8 Wortpaare aus; Karten mit gleichem Wort (en oder de) werden nicht gemischt, damit jedes Paar eindeutig ist. */
function deal(cards: Card[]): Tile[] {
  const en = new Set<string>();
  const de = new Set<string>();
  const picked: Card[] = [];
  for (const c of shuffle(cards)) {
    const e = c.en.toLowerCase().trim();
    const d = c.de.toLowerCase().trim();
    if (en.has(e) || de.has(d)) continue;
    en.add(e);
    de.add(d);
    picked.push(c);
    if (picked.length === PAIRS) break;
  }
  return shuffle(
    picked.flatMap((c): Tile[] => [
      { key: `${c.id}e`, pair: c.id, text: c.en, lang: "en" },
      { key: `${c.id}d`, pair: c.id, text: c.de, lang: "de" },
    ]),
  );
}

export function Memory({ subject, unitId, cards, back }: { subject: string; unitId: number | null; cards: Card[]; back: string }) {
  const cfg = subjectOrDefault(subject);
  const [round, setRound] = useState(0);
  const tiles = useMemo(() => deal(cards), [cards, round]);
  const pairs = tiles.length / 2;

  const [open, setOpen] = useState<number[]>([]);
  const [matched, setMatched] = useState<Set<number>>(new Set());
  const [moves, setMoves] = useState(0);
  const [secs, setSecs] = useState(0);
  const [started, setStarted] = useState(false);
  const [locked, setLocked] = useState(false);
  const [xp, setXp] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const done = pairs > 0 && matched.size === pairs;

  // Neue Runde: alles zurücksetzen
  useEffect(() => {
    setOpen([]);
    setMatched(new Set());
    setMoves(0);
    setSecs(0);
    setStarted(false);
    setLocked(false);
    setXp(null);
    clearTimeout(timer.current);
  }, [tiles]);

  useEffect(() => {
    if (!started || done) return;
    const t = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [started, done]);

  // Fertig: XP vergeben (Server begrenzt auf 40 pro Spiel)
  useEffect(() => {
    if (!done || xp !== null) return;
    const bonus = moves <= pairs + Math.floor(pairs / 2) ? 10 : moves <= pairs * 2 ? 5 : 0;
    const gained = pairs * 3 + bonus;
    setXp(gained);
    api.session(subject, { mode: "memory", unitId, total: pairs, correct: pairs, xp: gained }).catch(() => {});
  }, [done]); // eslint-disable-line

  function flip(i: number) {
    const t = tiles[i];
    if (locked || done || open.includes(i) || matched.has(t.pair)) return;
    setStarted(true);
    if (t.lang === "en" && cfg.speech) speak(t.text, false, { lang: cfg.lang }); // Vorderseite (Wort/Begriff) wird vorgelesen
    const next = [...open, i];
    setOpen(next);
    if (next.length < 2) return;
    setMoves((m) => m + 1);
    const [a, b] = next;
    if (tiles[a].pair === tiles[b].pair) {
      setMatched((p) => new Set(p).add(tiles[a].pair));
      setOpen([]);
    } else {
      setLocked(true);
      timer.current = setTimeout(() => {
        setOpen([]);
        setLocked(false);
      }, 1000);
    }
  }

  if (pairs < 2)
    return (
      <div className="card empty">
        <p>Für Memory braucht es mindestens 4 verschiedene {cfg.termsLabel} in der Einheit.</p>
        <a className="btn primary" href={back}>Zurück</a>
      </div>
    );

  const mm = Math.floor(secs / 60);
  const ss = String(secs % 60).padStart(2, "0");

  return (
    <div className="memory">
      <div className="study-top">
        <a className="back" href={back}><Ic name="x" size={16} /> Beenden</a>
        <span className="muted">Memory · {matched.size}/{pairs} Paare · {moves} Züge · {mm}:{ss}</span>
      </div>
      <div className="bar"><div style={{ width: `${(matched.size / pairs) * 100}%` }} /></div>
      <p className="mem-help">{cfg.kind !== "foreign" ? `Finde zu jedem Begriff die passende Erklärung.${cfg.speech ? " Aufgedeckte Begriffe werden vorgelesen." : ""}` : "Finde zu jedem englischen Wort die deutsche Übersetzung. Aufgedeckte englische Wörter werden vorgelesen."}</p>

      <div className="mem-grid">
        {tiles.map((t, i) => {
          const isOpen = open.includes(i) || matched.has(t.pair);
          return (
            <button
              key={t.key}
              className={"mtile" + (isOpen ? " open" : "") + (matched.has(t.pair) ? " matched" : "") + (t.lang === "en" ? " en" : " de")}
              onClick={() => flip(i)}
              aria-label={isOpen ? t.text : "Karte"}
            >
              <span className="minner">
                <span className="mface mfront"><Ic name="sparkles" size={26} /></span>
                <span className="mface mback">
                  <small>{t.lang === "en" ? cfg.frontLabel : cfg.backLabel}</small>
                  {t.text}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {done && (
        <div className="card result mem-result">
          <span className="tile big" style={{ ["--c" as string]: "#e0a100" }}><Ic name="trophy" size={34} /></span>
          <h1>Geschafft!</h1>
          <p className="big">{moves} Züge</p>
          <p className="muted">in {mm}:{ss} · +{xp ?? 0} XP{moves <= pairs + Math.floor(pairs / 2) ? " (mit Bonus)" : ""}</p>
          <div className="row gap center">
            <a className="btn" href={back}>Fertig</a>
            <button className="btn primary" onClick={() => setRound((r) => r + 1)}>Nochmal</button>
          </div>
        </div>
      )}
    </div>
  );
}
