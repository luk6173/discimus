import { useEffect, useState } from "react";
import { Dashboard } from "./views/Dashboard";
import { Upload } from "./views/Upload";
import { UnitView } from "./views/UnitView";
import { Study } from "./views/Study";
import { Mobile } from "./views/Mobile";
import { Settings } from "./views/Settings";
import { WhoPicker } from "./WhoPicker";
import { DialogHost } from "./Dialog";
import { NewUnit } from "./views/NewUnit";
import { Ic } from "./icons";
import { LogoFull } from "./Logo";
import { api, userStore, type User } from "./api";
import { voiceCfg } from "./util";
import type { StudyMode } from "../shared/types";
import { SUBJECT_LIST } from "../shared/subjects";

export const SUBJECTS = SUBJECT_LIST;

/** Zuletzt benutztes Fach (für Einstellungen und Startseite). */
const lastSubject = () => {
  const v = localStorage.getItem("adjuvo.subject");
  return SUBJECT_LIST.some((s) => s.id === v) ? v! : "english";
};

export function go(path: string) {
  location.hash = path;
}

function useRoute() {
  const [hash, setHash] = useState(location.hash.slice(1) || `/${lastSubject()}`);
  useEffect(() => {
    const on = () => setHash(location.hash.slice(1) || `/${lastSubject()}`);
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  const [path, query = ""] = hash.split("?");
  return { key: hash, parts: path.split("/").filter(Boolean), params: new URLSearchParams(query) };
}

/** Kleine Anzeige oben rechts: Streak und XP, aktualisiert bei jedem Seitenwechsel. */
function TopStats({ subject, routeKey }: { subject: string; routeKey: string }) {
  const [o, setO] = useState<{ streak: number; xpToday: number; xp: number } | null>(null);
  useEffect(() => {
    api.overview(subject).then(setO).catch(() => {});
  }, [subject, routeKey]);
  const [users, setUsers] = useState<User[]>([]);
  useEffect(() => {
    api.users().then((l) => {
      setUsers(l);
      if (!l.some((u) => u.id === userStore.get()) && l[0]) userStore.set(l[0].id);
    }).catch(() => {});
  }, [routeKey]);
  const me = users.find((u) => u.id === userStore.get()) ?? users[0];
  if (!o) return <div className="topstats" />;
  return (
    <div className="topstats">
      {me && (
        <a className="pill user-pill" href="#/settings" title="Profil wechseln">
          <span className="avatar sm" style={{ ["--c" as string]: me.color }}>{me.name.charAt(0).toUpperCase()}</span>
          <b>{me.name}</b>
        </a>
      )}
      <span className="pill flame" title="Lern-Streak: Tage in Folge">
        <Ic name="flame" size={17} /> <b>{o.streak}</b> <span className="pill-unit">{o.streak === 1 ? "Tag" : "Tage"}</span>
      </span>
      <span className="pill star" title="XP heute">
        <Ic name="star" size={17} /> <b>+{o.xpToday}</b> <span className="pill-unit">heute</span>
      </span>
      <span className="pill trophy" title="XP insgesamt">
        <Ic name="trophy" size={17} /> <b>{o.xp}</b> <span className="pill-unit">XP</span>
      </span>
    </div>
  );
}

export function App() {
  const { key, parts, params } = useRoute();
  const subject = parts[0] ?? lastSubject();
  const page = parts[1];

  const [enabled, setEnabled] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem("adjuvo.enabled") ?? "null") ?? ["german", "english"];
    } catch {
      return ["german", "english"];
    }
  });
  useEffect(() => {
    const load = () =>
      api.settings().then((s) => {
        voiceCfg.voices = s.current;
        voiceCfg.slow = s.slow;
        setEnabled(s.enabled);
        localStorage.setItem("adjuvo.enabled", JSON.stringify(s.enabled));
      }).catch(() => {});
    load();
    window.addEventListener("adjuvo:settings", load); // Einstellungen geändert: Seitenleiste neu aufbauen
    return () => window.removeEventListener("adjuvo:settings", load);
  }, []);

  useEffect(() => {
    if (SUBJECT_LIST.some((x) => x.id === subject)) localStorage.setItem("adjuvo.subject", subject);
  }, [subject]);

  if (subject === "m" && parts[1]) return <Mobile token={parts[1]} />;

  const inSettings = subject === "settings";
  const activeSubject = inSettings ? lastSubject() : subject;

  let view;
  if (inSettings) view = <Settings />;
  else if (page === "new") view = <NewUnit subject={subject} />;
  else if (page === "upload") view = <Upload key={key} subject={subject} unitId={params.get("unit") ? Number(params.get("unit")) : null} />;
  else if (page === "unit" && parts[2]) view = <UnitView subject={subject} id={Number(parts[2])} />;
  else if (page === "study" && parts[2])
    view = (
      <Study
        key={key}
        subject={subject}
        mode={parts[2] as StudyMode}
        unitId={params.get("unit") ? Number(params.get("unit")) : null}
        scope={(params.get("scope") as "due" | "weak" | null) ?? undefined}
        topic={params.get("topic")}
      />
    );
  else view = <Dashboard subject={subject} />;

  return (
    <div className="shell">
      <WhoPicker />
      <DialogHost />
      <nav className="side">
        <a className="brand" href={`#/${lastSubject()}`}>
          <LogoFull size={60} />
        </a>
        <div className="subjects">
          {SUBJECTS.filter((s) => enabled.includes(s.id) || s.id === subject).map((s) => {
            const on = !inSettings && s.id === activeSubject;
            return (
              <div key={s.id} className="subject-group">
                <a href={`#/${s.id}`} className={"subject" + (on ? " active" : "")}>
                  <span className="badge" style={{ ["--c" as string]: s.color }}><Ic name={s.icon} size={18} /></span>
                  <span className="label">{s.label}</span>
                </a>
                {on && (
                  <div className="subnav">
                    <a href={`#/${s.id}`} className={page !== "new" ? "on" : ""}>
                      <Ic name="cards" size={16} /> Übersicht
                    </a>
                    <a href={`#/${s.id}/new`} className={page === "new" ? "on" : ""}>
                      <Ic name="plus" size={16} /> Neue Einheit
                    </a>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <a className={"subject small-link" + (inSettings ? " active" : "")} href="#/settings">
          <span className="badge" style={{ ["--c" as string]: "#857d6c" }}><Ic name="sliders" size={18} /></span>
          <span className="label">Einstellungen</span>
        </a>
      </nav>
      <main className="main">
        <TopStats subject={activeSubject} routeKey={key} />
        {view}
      </main>
    </div>
  );
}
