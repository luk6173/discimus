import { useState } from "react";
import { api } from "../api";
import { go } from "../App";
import { SchedulePicker, type Schedule } from "../DuePicker";
import { Ic } from "../icons";
import { subjectOrDefault } from "../../shared/subjects";

/** Neue (leere) Einheit anlegen: Titel und optional Zeitplan. Danach Seiten hinzufügen. */
export function NewUnit({ subject }: { subject: string }) {
  const [title, setTitle] = useState("");
  const [sched, setSched] = useState<Schedule>({ start: null, due: null });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function create() {
    setBusy(true);
    setErr("");
    try {
      const { id } = await api.createUnit(subject, { title, startDate: sched.start, dueDate: sched.due });
      go(`/${subject}/unit/${id}`);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Neue Einheit</h1>
          <p className="muted">Gib der Einheit einen Titel. Danach lädst du die Seiten aus dem Buch hoch, jederzeit auch später weitere.</p>
        </div>
      </header>

      <form className="card stack" onSubmit={(e) => { e.preventDefault(); if (title.trim()) create(); }}>
        <label className="field">
          <span>Titel</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={{ german: "z. B. Die vier Fälle", english: "z. B. Unit 2 – My family", french: "z. B. Unité 2 – La famille", italian: "z. B. Unità 2 – La famiglia", math: "z. B. Brüche kürzen und erweitern", nt: "z. B. Strom und Stromkreis", rzg: "z. B. Das Mittelalter", wah: "z. B. Gesunde Ernährung" }[subject] ?? "z. B. Titel des Kapitels"} maxLength={120} autoFocus />
        </label>

        <h2>Zeitplan (optional)</h2>
        <SchedulePicker value={sched} onChange={setSched} />
        <p className="muted small">Vor dem Start gilt die Einheit als „geplant“ und kommt nicht in den Tagesplan. Ab dem Start werden die neuen Karten gleichmässig bis zur Frist verteilt. Den Zeitplan kannst du später ändern.</p>

        {err && <p className="error">{err}</p>}
        <div className="row gap">
          <a className="btn" href={`#/${subject}`}>Abbrechen</a>
          <button className="btn primary" type="submit" disabled={busy || !title.trim()}>
            <Ic name="plus" size={18} /> {busy ? "Legt an …" : "Einheit anlegen"}
          </button>
        </div>
      </form>
    </>
  );
}
