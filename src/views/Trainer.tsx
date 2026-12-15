import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "../api";
import { Ic } from "../icons";
import { matchesMath } from "../util";
import { makeTasks, TOPICS, type Task, type Topic } from "../trainer";

const COUNT = 10;
const LEVELS = ["Leicht", "Mittel", "Schwer"];

/** Rechentrainer: Aufgaben entstehen im Browser, ohne KI. Pro Runde 10 Aufgaben; XP: 3 pro richtige Antwort, Bonus bei voller Punktzahl. */
export function Trainer({ subject }: { subject: string }) {
  const [topic, setTopic] = useState<Topic>("basic");
  const [level, setLevel] = useState(1);
  const [tasks, setTasks] = useState<Task[] | null>(null);
  const [i, setI] = useState(0);
  const [text, setText] = useState("");
  const [result, setResult] = useState<{ ok: boolean } | null>(null);
  const [score, setScore] = useState({ ok: 0, run: 0, best: 0 });
  const [secs, setSecs] = useState(0);
  const saved = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const done = !!tasks && i >= tasks.length;
  const xp = Math.min(40, score.ok * 3 + (tasks && score.ok === tasks.length ? 10 : 0));

  useEffect(() => {
    if (!tasks || done) return;
    const t = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [tasks, done]);

  useEffect(() => {
    if (tasks && !done && !result) input.current?.focus();
  }, [i, result, tasks, done]);

  useEffect(() => {
    if (!done || saved.current || !tasks) return;
    saved.current = true;
    api.session(subject, { mode: "trainer", unitId: null, total: tasks.length, correct: score.ok, xp }).catch(() => {});
  }, [done]); // eslint-disable-line

  function start() {
    saved.current = false;
    setTasks(makeTasks(topic, level, COUNT));
    setI(0);
    setText("");
    setResult(null);
    setScore({ ok: 0, run: 0, best: 0 });
    setSecs(0);
  }

  function check() {
    if (!tasks || !text.trim() || result) return;
    const ok = matchesMath(text, tasks[i].answer);
    setResult({ ok });
    setScore((s) => ({ ok: s.ok + (ok ? 1 : 0), run: ok ? s.run + 1 : 0, best: Math.max(s.best, ok ? s.run + 1 : 0) }));
  }

  const next = () => {
    setResult(null);
    setText("");
    setI((n) => n + 1);
  };
  const mm = Math.floor(secs / 60);
  const ss = String(secs % 60).padStart(2, "0");
  const back = `#/${subject}`;

  if (!tasks)
    return (
      <div className="study">
        <div className="study-top">
          <a className="back" href={back}><Ic name="back" size={16} /> Übersicht</a>
          <span className="muted">Rechentrainer</span>
        </div>
        <div className="card stack">
          <h2 style={{ margin: 0 }}>Wähle ein Thema</h2>
          <div className="trainer-topics">
            {TOPICS.map((t) => (
              <button key={t.id} className={"topic-pick" + (t.id === topic ? " on" : "")} onClick={() => setTopic(t.id)}>
                <strong>{t.label}</strong>
                <span className="muted small">{t.desc}</span>
              </button>
            ))}
          </div>
          <h3>Stufe</h3>
          <div className="chips">
            {LEVELS.map((l, n) => (
              <button key={l} className={"chip pick" + (level === n + 1 ? " on" : "")} onClick={() => setLevel(n + 1)}>{l}</button>
            ))}
          </div>
          <p className="muted small">{COUNT} Aufgaben pro Runde. Dezimalzahlen mit Komma oder Punkt, Brüche als „3/4“ (gekürzt). Die Aufgaben werden direkt erzeugt, es gibt immer neue.</p>
          <button className="btn primary wide" onClick={start}><Ic name="calc" size={18} /> Los geht’s</button>
        </div>
      </div>
    );

  if (done)
    return (
      <div className="card result">
        <span className="tile big" style={{ ["--c" as string]: score.ok === tasks.length ? "#e0a100" : "#14a394" }}>
          <Ic name={score.ok >= 8 ? "trophy" : "star"} size={34} />
        </span>
        <h1>{score.ok === tasks.length ? "Fehlerfrei!" : score.ok >= 7 ? "Stark!" : "Gut geübt"}</h1>
        <p className="big">{score.ok} / {tasks.length}</p>
        <p className="muted">in {mm}:{ss} · beste Serie {score.best} · +{xp} XP</p>
        <div className="row gap center">
          <a className="btn" href={back}>Fertig</a>
          <button className="btn" onClick={() => setTasks(null)}>Anderes Thema</button>
          <button className="btn primary" onClick={start}>Nochmal</button>
        </div>
      </div>
    );

  const t = tasks[i];
  return (
    <div className="study">
      <div className="study-top">
        <a className="back" href={back}><Ic name="x" size={16} /> Beenden</a>
        <span className="muted">{TOPICS.find((x) => x.id === topic)?.label} · {i + 1}/{tasks.length} · {mm}:{ss}</span>
      </div>
      <div className="bar"><div style={{ width: `${(i / tasks.length) * 100}%` }} /></div>
      <div className="card q">
        <p className="q-label">Rechne aus</p>
        <div className="q-prompt sentence trainer-prompt">{t.prompt}</div>
        {t.hint && <p className="muted small">{t.hint}</p>}
        <form onSubmit={(e) => { e.preventDefault(); if (result) next(); else check(); }}>
          <input ref={input} className="answer-input" value={text} onChange={(e) => setText(e.target.value)} disabled={!!result}
            autoFocus autoCapitalize="off" autoCorrect="off" spellCheck={false} inputMode="text" placeholder="Antwort" />
          {!result && <button className="btn primary wide" type="submit" disabled={!text.trim()}>Prüfen</button>}
        </form>
        {score.run >= 3 && !result && <p className="trainer-streak"><Ic name="flame" size={16} /> {score.run} richtig in Folge</p>}
        {result && (
          <div className={"feedback " + (result.ok ? "ok" : "bad")}>
            <strong className="fb-title"><Ic name={result.ok ? "check" : "x"} size={18} stroke={3} /> {result.ok ? "Richtig" : "Nicht ganz"}</strong>
            {!result.ok && <span> Richtig wäre: <b>{t.answer.replace(".", ",")}</b></span>}
            <button className="btn primary wide" onClick={next} autoFocus>{i + 1 >= tasks.length ? "Ergebnis" : "Weiter"}</button>
          </div>
        )}
      </div>
    </div>
  );
}
