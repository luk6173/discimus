import { WeekGoal } from "./Parent";
import { useEffect, useState } from "react";
import { api } from "../api";
import { fmtDate, modeLabel, dueInfo, fmtDue, startInfo, isUpcoming, groupUnits } from "../util";
import { Ic } from "../icons";
import type { Overview } from "../../shared/types";
import { subjectOrDefault } from "../../shared/subjects";

const COLORS = ["#ef5a33", "#14a394", "#8b6cf0", "#4f9dff", "#e0a100"];

export function Dashboard({ subject }: { subject: string }) {
  const cfg = subjectOrDefault(subject);
  const [o, setO] = useState<Overview | null>(null);
  const book = o?.book ?? "";
  const [err, setErr] = useState("");
  const [span, setSpanState] = useState<1 | 2>(() => (localStorage.getItem("adjuvo.weekspan") === "2" ? 2 : 1));
  const setSpan = (v: 1 | 2) => {
    localStorage.setItem("adjuvo.weekspan", String(v));
    setSpanState(v);
  };

  useEffect(() => {
    api.overview(subject).then(setO).catch((e) => setErr(e.message));
  }, [subject]);

  if (err) return <p className="error">{err}</p>;
  if (!o) return <p className="muted">Lädt …</p>;

  const g = groupUnits(o.units, span);
  const hasPlanned = g.overdue.length + g.weeks.length > 0;
  let cardNo = 0;
  const cards = (list: Overview["units"]) => <div className="grid">{list.map((u) => unitCard(u, cardNo++, isUpcoming(u.startDate)))}</div>;

  const unitCard = (u: Overview["units"][number], i: number, isPlanned = false) => {
    const pct = u.cards ? Math.round((u.mastered / u.cards) * 100) : 0;
    return (
      <a key={u.id} className={"card unit" + (isPlanned ? " planned" : "")} href={`#/${subject}/unit/${u.id}`}>
        <span className="tile" style={{ ["--c" as string]: isPlanned ? "#a59c88" : COLORS[i % COLORS.length] }}><Ic name={isPlanned ? "calendar" : "book"} size={22} /></span>
        <h3>{u.title}</h3>
        <p className="muted">{u.cards ? `${u.cards} ${cfg.termsLabel}` : "Noch leer – Seiten hinzufügen"} · {fmtDate(u.created_at)}</p>
        {isPlanned && u.startDate && (
          <p><span className="due-badge plan"><Ic name="calendar" size={14} /> ab {fmtDue(u.startDate)} · {startInfo(u.startDate)}</span></p>
        )}
        {u.dueDate && (
          <p><span className={"due-badge " + dueInfo(u.dueDate).tone}><Ic name="calendar" size={14} /> bis {fmtDue(u.dueDate)} · {dueInfo(u.dueDate).text}</span></p>
        )}
        {u.today > 0 && <p className="muted small">Heute dran: {u.today} Karten</p>}
        {!isPlanned && (
          <>
            <div className="bar"><div style={{ width: `${pct}%` }} /></div>
            <p className="muted small">{pct}% gefestigt</p>
          </>
        )}
      </a>
    );
  };

  return (
    <>
      <header className="page-head">
        <div>
          <h1>{cfg.label}</h1>
          {book && <p className="muted">{book}</p>}
        </div>
        <a className="btn primary" href={`#/${subject}/new`}>
          <Ic name="plus" size={18} /> Neue Einheit
        </a>
      </header>

      {o.due > 0 ? (
        <section className="hero">
          <span className="tile light"><Ic name="clock" size={20} /></span>
          <div className="hero-text">
            <h2>Heute dran: {o.due} {o.due === 1 ? "Karte" : "Karten"}</h2>
            <p className="hero-sub">
              {o.units.filter((u) => u.today > 0).slice(0, 3).map((u) => `${u.title.replace(/:.*$/, "")}${u.dueDate ? ` (bis ${fmtDue(u.dueDate).slice(0, -5)})` : ""}: ${u.today}`).join(" · ")}
            </p>
          </div>
          <a className="btn light" href={`#/${subject}/study/flash?scope=due`}>Jetzt lernen</a>
        </section>
      ) : (
        o.units.length > 0 && (
          <section className="hero done">
            <span className="tile light"><Ic name="trophy" size={20} /></span>
            <div className="hero-text">
              <h2>Alles erledigt für heute</h2>
            </div>
          </section>
        )
      )}

      <div className="dash-cols">
        <section>
          <div className="row between">
            <h2>Lerneinheiten</h2>
            {hasPlanned && (
              <div className="seg" role="group" aria-label="Gruppierung">
                <button className={span === 1 ? "on" : ""} onClick={() => setSpan(1)}>Pro Woche</button>
                <button className={span === 2 ? "on" : ""} onClick={() => setSpan(2)}>Alle 2 Wochen</button>
              </div>
            )}
          </div>
          {o.units.length === 0 ? (
            <div className="card empty">
              <span className="tile big" style={{ ["--c" as string]: "#ef5a33" }}><Ic name="camera" size={30} /></span>
              <p>Noch keine Einheit. Lege eine an und lade dann die Seiten aus dem Buch hoch.</p>
              <a className="btn primary" href={`#/${subject}/new`}>Erste Einheit anlegen</a>
            </div>
          ) : (
            <>
              {g.unplanned.length > 0 && (
                <>
                  {hasPlanned && <h3 className="group-title">Ungeplant</h3>}
                  {cards(g.unplanned)}
                </>
              )}
              {g.overdue.length > 0 && (
                <>
                  <h3 className="group-title over">Frist abgelaufen</h3>
                  {cards(g.overdue)}
                </>
              )}
              {g.weeks.map((w) => (
                <div key={w.idx}>
                  <h3 className="group-title">{w.label} <small>{w.range}</small></h3>
                  {cards(w.units)}
                </div>
              ))}
            </>
          )}
        </section>

        <aside>
          <WeekGoal />
          {cfg.trainer && (
            <section>
              <h2>Rechentrainer</h2>
              <a className="card grammar-cta" href={`#/${subject}/trainer`}>
                <span className="tile" style={{ ["--c" as string]: "#0ea5e9" }}><Ic name="calc" size={22} /></span>
                <span>
                  <strong>Kopfrechnen und mehr</strong>
                  <span className="muted small"> Brüche, Prozent, Gleichungen, Formeln: immer neue Aufgaben</span>
                </span>
              </a>
            </section>
          )}
          {o.grammarItems > 0 && (
            <section>
              <h2>{cfg.exercisesLabel}</h2>
              <a className="card grammar-cta" href={`#/${subject}/study/grammar`}>
                <span className="tile" style={{ ["--c" as string]: "#d9488f" }}><Ic name="type" size={22} /></span>
                <span>
                  <strong>{cfg.exercisesLabel} mischen</strong>
                  <span className="muted small"> {o.grammarItems} Aufgaben aus allen Einheiten</span>
                </span>
              </a>
            </section>
          )}

          {o.weak.length > 0 && (
            <section>
              <div className="row between">
                <h2>Zum Üben</h2>
                <a className="btn small" href={`#/${subject}/study/type?scope=weak`}>
                  <Ic name="target" size={16} /> Üben
                </a>
              </div>
              <div className="chips">
                {o.weak.map((c) => (
                  <span key={c.id} className="chip">{c.en} <em>{c.de}</em></span>
                ))}
              </div>
            </section>
          )}

          {o.recent.length > 0 && (
            <section>
              <h2>Zuletzt</h2>
              <div className="card list">
                {o.recent.map((r) => (
                  <div key={r.id} className="list-row">
                    <span>
                      {r.mode === "grammar" ? cfg.exercisesLabel : modeLabel[r.mode] ?? r.mode}
                      {r.title ? <span className="muted small"><br />{r.title}</span> : null}
                    </span>
                    <span className="muted nowrap">{r.correct}/{r.total} · +{r.xp} XP</span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
