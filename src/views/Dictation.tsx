import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "../api";
import { Ic } from "../icons";
import { diffWords, matchesStrict, speakAsync, stopSpeaking, wait } from "../util";
import { DICTATION_SPEEDS, dictationSpoken, splitSentences } from "../../shared/sentences";
import type { UnitDetail } from "../../shared/types";

type Source = { title: string; text: string; sentences: string[] };

/**
 * Diktat wie im Unterricht:
 * 1. Der ganze Text wird einmal vorgelesen.
 * 2. Dann jeder Satz zweimal, mit gesprochenen Satzzeichen („Komma“, „Punkt“ …), im gewählten Tempo.
 * 3. Nach jedem Satz schreibt man ihn auf, danach zeigt die App Wort für Wort, was falsch war.
 */
export function Dictation({ subject, unitId, back }: { subject: string; unitId: number; back: string }) {
  const [unit, setUnit] = useState<UnitDetail | null>(null);
  const [err, setErr] = useState("");
  const [srcIdx, setSrcIdx] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [phase, setPhase] = useState<"setup" | "intro" | "write" | "done">("setup");
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState<string>("");
  const [text, setText] = useState("");
  const [result, setResult] = useState<{ ok: boolean; given: string } | null>(null);
  const [score, setScore] = useState({ ok: 0, xp: 0 });
  const saved = useRef(false);
  const input = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    api.unit(unitId).then(setUnit).catch((e) => setErr(e.message));
    return () => stopSpeaking();
  }, [unitId]);

  // Quellen: jeder Text der Einheit mit mindestens einem Satz, sonst die Beispielsätze der Karten
  const sources = useMemo<Source[]>(() => {
    if (!unit) return [];
    const list = unit.texts
      .map((t, n) => ({ title: t.title ?? `Text ${n + 1}`, text: t.text, sentences: splitSentences(t.text) }))
      .filter((s) => s.sentences.length > 0);
    const ex = [...new Set(unit.cards.flatMap((c) => splitSentences(c.example ?? "")))];
    if (ex.length) list.push({ title: "Beispielsätze", text: ex.join(" "), sentences: ex });
    return list;
  }, [unit]);

  const src = sources[srcIdx];
  const sentence = src?.sentences[i];
  const opts = { lang: "de" as const, speed };

  // Satz zweimal vorlesen, danach Eingabe freigeben
  useEffect(() => {
    if (phase !== "write" || !sentence) return;
    let cancelled = false;
    (async () => {
      const spoken = dictationSpoken(sentence);
      for (let k = 0; k < 2 && !cancelled; k++) {
        setPlaying(k === 0 ? "1. Mal" : "2. Mal");
        const ok = await speakAsync(spoken, opts);
        if (cancelled || !ok) break;
        if (k === 0) await wait(2200 + speed * 900); // Zeit zum Mitschreiben
      }
      if (!cancelled) {
        setPlaying("");
        input.current?.focus();
      }
    })();
    return () => {
      cancelled = true;
      stopSpeaking();
    };
  }, [phase, i, srcIdx]); // eslint-disable-line

  useEffect(() => {
    if (phase !== "done" || saved.current) return;
    saved.current = true;
    api.session(subject, { mode: "dictation", unitId, total: src.sentences.length, correct: score.ok, xp: score.xp }).catch(() => {});
  }, [phase]); // eslint-disable-line

  async function start() {
    setPhase("intro");
    setI(0);
    setPlaying("Ganzer Text");
    await speakAsync(src.text, { lang: "de", speed: 0 });
    setPlaying("");
  }

  function check() {
    if (!text.trim() || result) return;
    const ok = matchesStrict(text, sentence!);
    setResult({ ok, given: text });
    setScore((s) => ({ ok: s.ok + (ok ? 1 : 0), xp: s.xp + (ok ? 10 : 2) }));
  }

  function next() {
    setResult(null);
    setText("");
    if (i + 1 >= src.sentences.length) setPhase("done");
    else setI(i + 1);
  }

  if (err) return <p className="error">{err}</p>;
  if (!unit) return <p className="muted">Lädt …</p>;

  if (sources.length === 0)
    return (
      <div className="card empty">
        <p>In dieser Einheit gibt es noch keinen Text mit ganzen Sätzen für ein Diktat. Füge Seiten mit Texten hinzu.</p>
        <a className="btn primary" href={back}>Zurück</a>
      </div>
    );

  if (phase === "setup")
    return (
      <div className="study">
        <div className="study-top">
          <a className="back" href={back}><Ic name="x" size={16} /> Beenden</a>
          <span className="muted">Diktat</span>
        </div>
        <div className="card stack">
          <h2 style={{ margin: 0 }}>So läuft das Diktat</h2>
          <ol className="dict-steps">
            <li>Der ganze Text wird <b>einmal</b> vorgelesen. Hör einfach zu.</li>
            <li>Danach hörst du jeden Satz <b>zweimal</b>. Die Satzzeichen werden mitgesprochen („Komma“, „Punkt“) und du schreibst sie mit.</li>
            <li>Nach jedem Satz siehst du, welche Wörter falsch waren.</li>
          </ol>

          {sources.length > 1 && (
            <>
              <h3>Text</h3>
              <div className="chips">
                {sources.map((s, n) => (
                  <button key={n} className={"chip pick" + (n === srcIdx ? " on" : "")} onClick={() => setSrcIdx(n)}>
                    {s.title} <em>{s.sentences.length} Sätze</em>
                  </button>
                ))}
              </div>
            </>
          )}

          <h3>Tempo</h3>
          <div className="speed-row">
            {DICTATION_SPEEDS.map((label, n) => (
              <button key={n} className={"speed" + (n === speed ? " on" : "")} onClick={() => setSpeed(n)}>
                <span className="speed-bars">{[0, 1, 2, 3].map((b) => <i key={b} className={b >= 3 - n ? "on" : ""} />)}</span>
                {label}
              </button>
            ))}
          </div>
          <p className="muted small">{src.title}: {src.sentences.length} Sätze. Das Tempo gilt für die einzelnen Sätze, den ganzen Text hörst du normal.</p>
          <button className="btn primary wide" onClick={start}><Ic name="headphones" size={18} /> Diktat starten</button>
        </div>
      </div>
    );

  if (phase === "intro")
    return (
      <div className="study">
        <div className="study-top">
          <a className="back" href={back}><Ic name="x" size={16} /> Beenden</a>
          <span className="muted">Diktat · {src.title}</span>
        </div>
        <div className="card q">
          <p className="q-label">Hör zuerst den ganzen Text</p>
          <div className="q-prompt"><Ic name="headphones" size={54} /></div>
          <p className="muted">{playing ? "Der Text wird vorgelesen …" : "Fertig vorgelesen."}</p>
          <button className="btn primary wide" disabled={!!playing} onClick={() => setPhase("write")}>Weiter zum ersten Satz</button>
          {!playing && <button className="btn wide" onClick={start}><Ic name="refresh" size={16} /> Text nochmals anhören</button>}
        </div>
      </div>
    );

  if (phase === "done") {
    const pct = Math.round((score.ok / src.sentences.length) * 100);
    return (
      <div className="card result">
        <span className="tile big" style={{ ["--c" as string]: pct >= 80 ? "#e0a100" : pct >= 50 ? "#14a394" : "#4f9dff" }}>
          <Ic name={pct >= 80 ? "trophy" : pct >= 50 ? "star" : "flame"} size={34} />
        </span>
        <h1>{pct >= 80 ? "Stark!" : pct >= 50 ? "Gut gemacht" : "Dranbleiben"}</h1>
        <p className="big">{score.ok} / {src.sentences.length}</p>
        <p className="muted">Sätze ohne Fehler · +{Math.min(100, score.xp)} XP</p>
        <div className="row gap center">
          <a className="btn" href={back}>Fertig</a>
          <button className="btn" onClick={() => speakAsync(src.text, { lang: "de", speed: 0 })}><Ic name="volume" size={16} /> Ganzen Text anhören</button>
          <button className="btn primary" onClick={() => location.reload()}>Nochmal</button>
        </div>
      </div>
    );
  }

  const d = result && !result.ok ? diffWords(result.given, sentence!) : null;

  return (
    <div className="study">
      <div className="study-top">
        <a className="back" href={back}><Ic name="x" size={16} /> Beenden</a>
        <span className="muted">Diktat · Satz {i + 1}/{src.sentences.length} · {DICTATION_SPEEDS[speed]}</span>
      </div>
      <div className="bar"><div style={{ width: `${(i / src.sentences.length) * 100}%` }} /></div>

      <div className="card q">
        <p className="q-label">Höre zu und schreibe den Satz mit allen Satzzeichen</p>
        <div className="q-prompt">
          <Ic name="headphones" size={54} />
          <button className="speak big" aria-label="Nochmal anhören" title="Nochmal anhören" disabled={!!playing} onClick={() => { setPlaying("…"); speakAsync(dictationSpoken(sentence!), opts).then(() => setPlaying("")); }}>
            <Ic name="volume" size={26} />
          </button>
        </div>
        <p className="muted dict-status">{playing ? `Wird vorgelesen (${playing}) …` : result ? "" : "Jetzt du: schreibe den Satz."}</p>

        <form onSubmit={(e) => { e.preventDefault(); check(); }}>
          <textarea
            ref={input}
            className="answer-input dictation"
            value={text}
            rows={3}
            disabled={!!result}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                check();
              }
            }}
            autoFocus
            autoCorrect="off"
            autoCapitalize="sentences"
            spellCheck={false}
            placeholder="Satz hier schreiben"
          />
          {!result && <button className="btn primary wide" type="submit" disabled={!text.trim()}>Prüfen</button>}
        </form>

        {result && (
          <div className={"feedback " + (result.ok ? "ok" : "bad")}>
            <strong className="fb-title"><Ic name={result.ok ? "check" : "x"} size={18} stroke={3} /> {result.ok ? "Richtig" : "Nicht ganz"}</strong>
            {d && (
              <div className="diff">
                <p><span className="diff-label">Du</span>{d.user.map((x, k) => <span key={k} className={x.ok ? "dw ok" : "dw bad"}>{x.w} </span>)}</p>
                <p><span className="diff-label">Richtig</span>{d.right.map((x, k) => <span key={k} className={x.ok ? "dw ok" : "dw fix"}>{x.w} </span>)}</p>
              </div>
            )}
            <button className="btn primary wide" onClick={next} autoFocus>{i + 1 >= src.sentences.length ? "Ergebnis" : "Nächster Satz"}</button>
          </div>
        )}
      </div>
    </div>
  );
}
