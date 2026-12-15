import { Ic } from "./icons";
import { addToIso, fmtDue, inDays, mondayAfter, nextMonday } from "./util";

export type Schedule = { start: string | null; due: string | null };

/** Start und Frist einer Einheit festlegen (Schnellwahl für typische Zeiträume oder freie Daten). */
export function SchedulePicker({ value, onChange }: { value: Schedule; onChange: (v: Schedule) => void }) {
  const { start, due } = value;
  const base = start ?? inDays(0); // Fristen-Schnellwahl rechnet ab Start (sonst ab heute)

  const setStart = (s: string | null) => onChange({ start: s, due: due && s && due < s ? s : due });
  const setDue = (d: string | null) => onChange({ start, due: d });

  const startQuick = [
    { label: "Sofort", v: null as string | null },
    { label: "Nächsten Montag", v: nextMonday() },
    { label: "In 1 Woche", v: inDays(7) },
  ];
  const dueQuick = [
    { label: "Bis Montag danach", v: mondayAfter(base) },
    { label: "Nach 1 Woche", v: addToIso(base, 7) },
    { label: "Nach 2 Wochen", v: addToIso(base, 14) },
    { label: "Ohne Frist", v: null as string | null },
  ];

  return (
    <div className="schedule">
      <div className="due-picker">
        <h3 className="sched-title"><Ic name="calendar" size={16} /> Start</h3>
        <div className="chips">
          {startQuick.map((q) => (
            <button key={q.label} type="button" className={"chip pick" + (start === q.v ? " on" : "")} onClick={() => setStart(q.v)}>
              {q.label}
            </button>
          ))}
        </div>
        <label className="due-date">
          <input type="date" value={start ?? ""} min={inDays(0)} onChange={(e) => setStart(e.target.value || null)} />
          <span className="muted">{start ? fmtDue(start) : "Ab sofort sichtbar und im Tagesplan"}</span>
        </label>
      </div>

      <div className="due-picker">
        <h3 className="sched-title"><Ic name="calendar" size={16} /> Frist</h3>
        <div className="chips">
          {dueQuick.map((q) => (
            <button key={q.label} type="button" className={"chip pick" + (due === q.v ? " on" : "")} onClick={() => setDue(q.v)}>
              {q.label}
            </button>
          ))}
        </div>
        <label className="due-date">
          <input type="date" value={due ?? ""} min={start ?? inDays(0)} onChange={(e) => setDue(e.target.value || null)} />
          <span className="muted">{due ? fmtDue(due) : "Keine Frist"}</span>
        </label>
      </div>
    </div>
  );
}
