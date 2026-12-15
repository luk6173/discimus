import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "../api";
import { Ic } from "../icons";
import { shuffle, speak } from "../util";
import { subjectOrDefault } from "../../shared/subjects";
import type { Card } from "../../shared/types";

const PAIRS = 6;

/** Wählt Karten mit eindeutigem Begriff und eindeutiger Erklärung (sonst wären Paare nicht eindeutig). */
function deal(cards: Card[]): Card[] {
  const a = new Set<string>();
  const b = new Set<string>();
  const out: Card[] = [];
  for (const c of shuffle(cards)) {
    const k1 = c.en.toLowerCase().trim();
    const k2 = c.de.toLowerCase().trim();
    if (!k1 || !k2 || a.has(k1) || b.has(k2)) continue;
    a.add(k1);
    b.add(k2);
    out.push(c);
    if (out.length === PAIRS) break;
  }
  return out;
}

type Drag = { id: number; label: string; x: number; y: number; sx: number; sy: number; moved: boolean };

/**
 * Zuordnen: Begriffe links, Erklärungen rechts. Man zieht einen Begriff auf die passende Erklärung (Finger oder Maus)
 * oder tippt zuerst den Begriff und dann die Erklärung an.
 */
export function Match({ subject, unitId, cards, back }: { subject: string; unitId: number | null; cards: Card[]; back: string }) {
  const cfg = subjectOrDefault(subject);
  const [round, setRound] = useState(0);
  const pairs = useMemo(() => deal(cards), [cards, round]);
  const left = useMemo(() => shuffle(pairs), [pairs]);
  const right = useMemo(() => shuffle(pairs), [pairs]);

  const [done, setDone] = useState<Set<number>>(new Set());
  const [selected, setSelected] = useState<number | null>(null);
  const [wrong, setWrong] = useState<number | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [xp, setXp] = useState<number | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const finished = pairs.length >= 2 && done.size === pairs.length;

  useEffect(() => {
    setDone(new Set());
    setSelected(null);
    setWrong(null);
    setMistakes(0);
    setXp(null);
  }, [pairs]);

  function attempt(termId: number, defId: number) {
    if (done.has(termId)) return;
    if (termId === defId) {
      setDone((d) => new Set(d).add(termId));
      const c = pairs.find((p) => p.id === termId);
      if (c && cfg.speech) speak(c.en, false, { lang: cfg.lang });
    } else {
      setMistakes((m) => m + 1);
      setWrong(defId);
      setTimeout(() => setWrong(null), 600);
    }
    setSelected(null);
  }

  // Ziehen: Zeiger-Ereignisse auf dem Fenster verfolgen (funktioniert für Maus und Touch)
  useEffect(() => {
    if (!drag) return;
    const move = (e: PointerEvent) => {
      const d = dragRef.current!;
      const moved = d.moved || Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 6;
      dragRef.current = { ...d, x: e.clientX, y: e.clientY, moved };
      setDrag(dragRef.current);
    };
    const up = (e: PointerEvent) => {
      const d = dragRef.current!;
      dragRef.current = null;
      setDrag(null);
      if (!d.moved) {
        setSelected((s) => (s === d.id ? null : d.id)); // nur getippt: Begriff markieren
        return;
      }
      const target = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest<HTMLElement>("[data-def]");
      if (target) attempt(d.id, Number(target.dataset.def));
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [!!drag, pairs, done]); // eslint-disable-line

  useEffect(() => {
    if (!finished || xp !== null) return;
    const bonus = mistakes <= 1 ? 10 : mistakes <= 3 ? 5 : 0;
    const gained = Math.min(40, pairs.length * 3 + bonus);
    setXp(gained);
    api.session(subject, { mode: "match", unitId, total: pairs.length, correct: pairs.length, xp: gained }).catch(() => {});
  }, [finished]); // eslint-disable-line

  if (pairs.length < 3)
    return (
      <div className="card empty">
        <p>Für „Zuordnen“ braucht es mindestens 3 verschiedene Einträge in der Einheit.</p>
        <a className="btn primary" href={back}>Zurück</a>
      </div>
    );

  const start = (e: React.PointerEvent, c: Card) => {
    if (done.has(c.id)) return;
    e.preventDefault();
    const d = { id: c.id, label: c.en, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false };
    dragRef.current = d;
    setDrag(d);
  };
  const tapDef = (c: Card) => {
    if (selected !== null && !done.has(c.id)) attempt(selected, c.id);
  };

  return (
    <div className="study">
      <div className="study-top">
        <a className="back" href={back}><Ic name="x" size={16} /> Beenden</a>
        <span className="muted">Zuordnen · {done.size}/{pairs.length} · {mistakes} {mistakes === 1 ? "Fehler" : "Fehler"}</span>
      </div>
      <div className="bar"><div style={{ width: `${(done.size / pairs.length) * 100}%` }} /></div>
      <p className="mem-help">Ziehe jeden Begriff auf die passende Erklärung. Oder tippe zuerst den Begriff an, dann die Erklärung.</p>

      <div className="match-grid">
        <div className="match-col">
          {left.map((c) => (
            <div
              key={c.id}
              className={"match-term" + (done.has(c.id) ? " done" : "") + (selected === c.id ? " sel" : "") + (drag?.id === c.id ? " lift" : "")}
              onPointerDown={(e) => start(e, c)}
            >
              {c.en}
            </div>
          ))}
        </div>
        <div className="match-col">
          {right.map((c) => (
            <div
              key={c.id}
              data-def={c.id}
              className={"match-def" + (done.has(c.id) ? " done" : "") + (wrong === c.id ? " bad" : "") + (selected !== null && !done.has(c.id) ? " ready" : "")}
              onClick={() => tapDef(c)}
            >
              {c.de}
            </div>
          ))}
        </div>
      </div>

      {drag && drag.moved && <div className="match-ghost" style={{ left: drag.x, top: drag.y }}>{drag.label}</div>}

      {finished && (
        <div className="card result mem-result">
          <span className="tile big" style={{ ["--c" as string]: "#e0a100" }}><Ic name="trophy" size={34} /></span>
          <h1>{mistakes <= 1 ? "Fehlerfrei!" : "Geschafft!"}</h1>
          <p className="big">{mistakes} {mistakes === 1 ? "Fehler" : "Fehler"}</p>
          <p className="muted">+{xp ?? 0} XP</p>
          <div className="row gap center">
            <a className="btn" href={back}>Fertig</a>
            <button className="btn primary" onClick={() => setRound((r) => r + 1)}>Nochmal</button>
          </div>
        </div>
      )}
    </div>
  );
}
