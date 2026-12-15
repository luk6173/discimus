import { useEffect, useState } from "react";
import { api } from "../api";
import { go } from "../App";
import { speak, dueInfo, fmtDue, startInfo, isUpcoming, wordGameTerm } from "../util";
import { SchedulePicker } from "../DuePicker";
import { Ic } from "../icons";
import { confirmDialog, promptDialog } from "../Dialog";
import type { UnitDetail } from "../../shared/types";
import { subjectOrDefault, LEARN_PATH } from "../../shared/subjects";
import { splitSentences } from "../../shared/sentences";

export function UnitView({ subject, id }: { subject: string; id: number }) {
  const cfg = subjectOrDefault(subject);
  const de = cfg.kind !== "foreign"; // Deutsch und Sachfächer: Begriffe/Erklärungen statt Wort/Übersetzung
  const [u, setU] = useState<UnitDetail | null>(null);
  const [err, setErr] = useState("");
  const [editDue, setEditDue] = useState(false);
  const [flash] = useState(() => {
    const m = sessionStorage.getItem("adjuvo.flash");
    sessionStorage.removeItem("adjuvo.flash");
    return m;
  });

  useEffect(() => {
    api.unit(id).then(setU).catch((e) => setErr(e.message));
  }, [id]);

  // Solange die Grammatik erstellt wird, alle paar Sekunden nachladen
  const gStatus = u?.grammarStatus;
  useEffect(() => {
    if (gStatus !== "pending" && gStatus !== "generating") return;
    const t = setTimeout(() => api.unit(id).then(setU).catch(() => {}), 4000);
    return () => clearTimeout(t);
  }, [gStatus, u, id]);

  async function changeSchedule(v: { start: string | null; due: string | null }) {
    setU((x) => (x ? { ...x, startDate: v.start, dueDate: v.due } : x)); // sofort anzeigen
    try {
      await api.setSchedule(id, { startDate: v.start, dueDate: v.due });
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  async function regenerate() {
    await api.grammarGenerate(id);
    setU((x) => (x ? { ...x, grammarStatus: "pending", grammarError: "" } : x));
  }

  if (err) return <p className="error">{err}</p>;
  if (!u) return <p className="muted">Lädt …</p>;

  const hasVocab = u.cards.length > 0;
  const isEmpty = u.cards.length === 0 && u.grammar.length === 0 && u.texts.length === 0;
  const hasCloze = u.cards.some((c) => c.example && c.example.toLowerCase().includes(c.en.replace(/^to\s+/i, "").toLowerCase()));
  const hasSentences = [...u.texts.map((t) => t.text), ...u.cards.map((c) => c.example ?? "")].some((t) => splitSentences(t).length > 0);
  const singleWords = u.cards.filter((c) => { const w = wordGameTerm(c.en); return !!w && !w.includes(" "); }).length;
  const wordTerms = u.cards.filter((c) => wordGameTerm(c.en)).length;
  const catalog = {
    flash: { t: "Karteikarten", d: de ? "Begriff ansehen, aufdecken, bewerten" : "Wort ansehen, aufdecken, bewerten", on: hasVocab, icon: "cards" as const, c: "#8b6cf0" },
    quiz: { t: "Multiple Choice", d: de ? "Begriff oder Erklärung wählen" : "Die richtige Übersetzung wählen", on: u.cards.length >= 4, icon: "quiz" as const, c: "#4f9dff" },
    type: { t: "Tippen", d: de ? "Erklärung lesen, Begriff schreiben" : "Deutsch sehen, Englisch schreiben", on: hasVocab, icon: "pencil" as const, c: "#14a394" },
    listen: { t: "Hören", d: "Wort anhören und aufschreiben", on: hasVocab, icon: "headphones" as const, c: "#e0a100" },
    cloze: { t: "Lückentext", d: "Fehlendes Wort im Satz ergänzen", on: hasCloze, icon: "cloze" as const, c: "#ef5a33" },
    memory: { t: "Memory", d: de ? "Paare finden: Begriff und Erklärung" : "Paare finden: Englisch und Deutsch", on: u.cards.length >= 4, icon: "grid" as const, c: "#2f9e6f" },
    grammar: { t: cfg.exercisesLabel, d: de ? "Fälle, Rechtschreibung, Zeiten und Fragen zum Text" : "Formen, Steigerung und Zeiten üben", on: u.grammarTopics.length > 0, icon: "type" as const, c: "#d9488f" },
    match: { t: "Zuordnen", d: de ? "Begriffe auf die Erklärung ziehen" : "Wörter auf die Übersetzung ziehen", on: u.cards.length >= 3, icon: "grid" as const, c: "#06b6d4" },
    scramble: { t: "Buchstabensalat", d: "Buchstaben in die richtige Reihenfolge bringen", on: singleWords >= 3, icon: "type" as const, c: "#a855f7" },
    guess: { t: "Wörter-Raten", d: "Wort Buchstabe für Buchstabe erraten", on: wordTerms >= 3, icon: "heart" as const, c: "#ec4899" },
    classify: { t: "Einfärben", d: "Satzteile Fällen oder Wortarten zuordnen", on: u.exerciseKinds.classify > 0, icon: "palette" as const, c: "#f43f5e" },
    truefalse: { t: "Richtig oder falsch", d: "Aussagen beurteilen", on: u.exerciseKinds.truefalse > 0, icon: "listcheck" as const, c: "#0ea5e9" },
    order: { t: "Reihenfolge", d: "In die richtige Reihenfolge bringen", on: u.exerciseKinds.order > 0, icon: "listcheck" as const, c: "#f97316" },
    dictation: { t: "Diktat", d: "Sätze hören und richtig aufschreiben", on: hasSentences, icon: "headphones" as const, c: "#d97706" },
  };
  const modes = cfg.modes.map((m) => ({ m, ...catalog[m] }));

  async function rename() {
    const title = (await promptDialog({ title: "Titel der Einheit ändern", value: u!.title, placeholder: "Titel" }))?.trim();
    if (!title || title === u!.title) return;
    try {
      const r = await api.renameUnit(id, title);
      setU((x) => (x ? { ...x, title: r.title } : x));
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  async function remove() {
    if (!(await confirmDialog({ title: "Einheit löschen?", message: `„${u!.title}“ mit allen Karten und Übungen wird gelöscht. Das lässt sich nicht rückgängig machen.`, confirmLabel: "Einheit löschen", danger: true }))) return;
    await api.deleteUnit(u!.id);
    go(`/${subject}`);
  }

  return (
    <>
      <header className="page-head">
        <div>
          <a className="back" href={`#/${subject}`}><Ic name="back" size={16} /> Übersicht</a>
          <div className="title-row">
            <h1>{u.title}</h1>
            <button className="icon-btn" aria-label="Umbenennen" title="Titel ändern" onClick={rename}><Ic name="pencil" size={15} /></button>
          </div>
          <p className="muted">{u.cards.length} {cfg.termsLabel}</p>
          <div className="due-row">
            {u.startDate && isUpcoming(u.startDate) && (
              <span className="due-badge plan"><Ic name="calendar" size={15} /> Geplant: ab {fmtDue(u.startDate)} · {startInfo(u.startDate)}</span>
            )}
            {u.startDate && !isUpcoming(u.startDate) && <span className="muted small">Start {fmtDue(u.startDate)}</span>}
            {u.dueDate ? (
              <span className={"due-badge " + dueInfo(u.dueDate).tone}>
                <Ic name="calendar" size={15} /> bis {fmtDue(u.dueDate)} · {dueInfo(u.dueDate).text}
              </span>
            ) : (
              <span className="muted small">Keine Frist gesetzt</span>
            )}
            <a className="btn small" href={`#/${subject}/upload?unit=${u.id}`}>
              <Ic name="camera" size={15} /> Seiten hinzufügen
            </a>
            <button className="btn small" onClick={() => setEditDue((v) => !v)}>
              <Ic name="calendar" size={15} /> {editDue ? "Fertig" : "Zeitplan ändern"}
            </button>
          </div>
        </div>
      </header>

      {flash && <div className="flash">{flash}</div>}

      {editDue && (
        <div className="card due-edit">
          <SchedulePicker value={{ start: u.startDate, due: u.dueDate }} onChange={changeSchedule} />
        </div>
      )}

      {isEmpty ? (
        <div className="card empty-unit">
          <span className="tile big" style={{ ["--c" as string]: "#ef5a33" }}><Ic name="camera" size={30} /></span>
          <h2 style={{ margin: 0 }}>Diese Einheit ist noch leer</h2>
          <p className="muted">Fotografiere die Seiten aus dem Buch. Daraus entstehen {de ? "Begriffe, Übungen und Texte" : "Vokabeln, Grammatikaufgaben und Texte"}.</p>
          <a className="btn primary" href={`#/${subject}/upload?unit=${u.id}`}><Ic name="camera" size={18} /> Seiten hinzufügen</a>
        </div>
      ) : (
      <>
      {(() => {
        const steps = LEARN_PATH[cfg.kind].map((m) => ({ m, ...catalog[m] })).filter((x) => x.on && cfg.modes.includes(x.m));
        const doneSet = new Set(u.doneModes);
        const next = steps.find((x) => !doneSet.has(x.m));
        const doneN = steps.filter((x) => doneSet.has(x.m)).length;
        if (steps.length < 2) return null;
        return (
          <section>
            <div className="card path">
              <div className="row between">
                <h2 style={{ margin: 0 }}>Lernpfad</h2>
                <span className="muted small">{doneN} von {steps.length} Schritten</span>
              </div>
              <div className="path-steps">
                {steps.map((x, n) => (
                  <a key={x.m} href={`#/${subject}/study/${x.m}?unit=${u.id}`} className={"path-step" + (doneSet.has(x.m) ? " done" : x === next ? " next" : "")}>
                    <span className="path-dot">{doneSet.has(x.m) ? <Ic name="check" size={16} stroke={3} /> : n + 1}</span>
                    <span>{x.t}</span>
                  </a>
                ))}
              </div>
              {next ? (
                <a className="btn primary wide" href={`#/${subject}/study/${next.m}?unit=${u.id}`}><Ic name={next.icon} size={18} /> Weiter mit {next.t}</a>
              ) : (
                <p className="muted" style={{ margin: "0.8rem 0 0" }}>Alle Schritte geschafft. Wiederholen lohnt sich trotzdem, zum Beispiel mit Memory oder einem Diktat.</p>
              )}
              <p className="muted small" style={{ margin: "0.5rem 0 0" }}>Ein Schritt gilt als erledigt, wenn du ihn mit mindestens 60 % geschafft hast.</p>
            </div>
          </section>
        );
      })()}

      <section>
        <h2>Lernen</h2>
        <div className="grid modes">
          {modes.map((x) =>
            x.on ? (
              <a key={x.m} className="card mode" href={`#/${subject}/study/${x.m}?unit=${u.id}`}>
                <span className="tile" style={{ ["--c" as string]: x.c }}><Ic name={x.icon} size={24} /></span>
                <h3>{x.t}</h3>
                <p className="muted">{x.d}</p>
              </a>
            ) : (
              <div key={x.m} className="card mode disabled">
                <span className="tile" style={{ ["--c" as string]: "#a59c88" }}><Ic name={x.icon} size={24} /></span>
                <h3>{x.t}</h3>
                <p className="muted">Nicht genug Material</p>
              </div>
            ),
          )}
        </div>
      </section>

      <section>
        <div className="row between">
          <h2>{de ? "Übungen" : "Grammatik üben"}</h2>
          {(u.grammarStatus === "ready" || u.grammarStatus === "none" || u.grammarStatus === "error") && (
            <button className="btn small" onClick={regenerate}><Ic name="refresh" size={15} /> Neu erstellen</button>
          )}
        </div>
        {(u.grammarStatus === "pending" || u.grammarStatus === "generating") && (
          <div className="card">
            <p>{de ? "Übungen" : "Grammatikübungen"} werden aus dieser Einheit erstellt …</p>
            <div className="progress"><div /></div>
          </div>
        )}
        {u.grammarStatus === "ready" && (
          <div className="topic-grid">
            {u.grammarTopics.map((t) => (
              <a key={t.topic} className="card topic-card" href={`#/${subject}/study/grammar?unit=${u.id}&topic=${encodeURIComponent(t.topic)}`}>
                <span className="tile" style={{ ["--c" as string]: "#d9488f" }}><Ic name="type" size={22} /></span>
                <span className="topic-text">
                  <strong>{t.topic}</strong>
                  <span className="muted small">{t.count} Aufgaben</span>
                </span>
              </a>
            ))}
          </div>
        )}
        {u.grammarStatus === "none" && <p className="muted">{de ? "In dieser Einheit wurden keine Übungsthemen erkannt." : "In dieser Einheit wurde keine Grammatik erkannt."}</p>}
        {u.grammarStatus === "error" && <p className="error">Erstellen fehlgeschlagen: {u.grammarError || "unbekannter Fehler"}</p>}
      </section>

      <section>
        <h2>{cfg.termsLabel}</h2>
        <div className="card list">
          {u.cards.map((c) => (
            <div key={c.id} className="list-row">
              <span>
                <button className="speak" aria-label="Anhören" onClick={() => speak(c.en, false, { lang: cfg.lang })} hidden={!cfg.speech}><Ic name="volume" size={18} /></button>
                <strong>{c.en}</strong>
                <span className="muted"> · {c.de}</span>
                {c.example && <div className="muted small">{c.example}</div>}
              </span>
              <span className={"dots box" + c.box} title={`Stufe ${c.box}/5`}>
                {[0, 1, 2, 3, 4].map((i) => <i key={i} className={i < c.box ? "on" : ""} />)}
              </span>
            </div>
          ))}
        </div>
      </section>

      {u.grammar.length > 0 && (
        <section>
          <h2>{de ? "Merkwissen" : "Grammatik"}</h2>
          {u.grammar.map((g, i) => (
            <div key={i} className="card note">
              <p>{g.rule}</p>
              {g.examples.map((e, k) => <p key={k} className="muted">{e}</p>)}
            </div>
          ))}
        </section>
      )}

      {u.texts.length > 0 && (
        <section>
          <h2>Texte</h2>
          {u.texts.map((t, i) => (
            <div key={i} className="card note">
              <div className="row between">
                <strong>{t.title ?? "Text"}</strong>
                <button className="btn small" hidden={!cfg.speech} onClick={() => speak(t.text, true, { lang: cfg.lang })}><Ic name="volume" size={16} /> Vorlesen</button>
              </div>
              <p className="pre">{t.text}</p>
            </div>
          ))}
        </section>
      )}

      </>
      )}

      <section>
        <button className="btn danger" onClick={remove}><Ic name="trash" size={18} /> Einheit löschen</button>
      </section>
    </>
  );
}
