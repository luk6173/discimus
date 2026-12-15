import { useEffect, useState } from "react";
import { api, userStore, type Settings as S, type User } from "../api";
import { Ic } from "../icons";
import { speak, voiceCfg, isoDate } from "../util";
import { Flag } from "../Flag";
import { PinSettings } from "./PinSettings";
import { ParentGate } from "./Parent";
import { confirmDialog, promptDialog } from "../Dialog";
import { SUBJECT_LIST } from "../../shared/subjects";


export function Settings() {
  const [s, setS] = useState<S | null>(null);
  const [err, setErr] = useState("");
  const [done, setDone] = useState("");
  const [users, setUsers] = useState<User[]>([]);
  const [newName, setNewName] = useState("");
  const [current, setCurrent] = useState<number | null>(null);

  async function loadUsers() {
    const list = await api.users();
    setUsers(list);
    const stored = userStore.get();
    const id = list.some((u) => u.id === stored) ? stored! : list[0]?.id ?? null;
    if (id && id !== stored) userStore.set(id);
    setCurrent(id);
  }

  useEffect(() => {
    api.settings().then(setS).catch((e) => setErr(e.message));
    loadUsers().catch((e) => setErr(e.message));
  }, []);

  // Fortschritt der Vorab-Erzeugung nachladen
  const pending = s?.ttsPending ?? 0;
  useEffect(() => {
    if (!pending) return;
    const t = setTimeout(() => api.settings().then(setS).catch(() => {}), 5000);
    return () => clearTimeout(t);
  }, [pending, s]);

  const pick = (id: number) => {
    userStore.set(id);
    localStorage.setItem("adjuvo.userDay", isoDate(new Date())); // bewusst gewählt: heute nicht nochmal fragen
    location.reload(); // alle Anzeigen mit dem neuen Profil laden
  };

  async function addUser() {
    if (!newName.trim()) return;
    try {
      const u = await api.addUser(newName.trim());
      pick(u.id);
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  async function rename(u: User) {
    const name = (await promptDialog({ title: "Profil umbenennen", value: u.name, placeholder: "Name" }))?.trim();
    if (!name || name === u.name) return;
    await api.renameUser(u.id, name);
    await loadUsers();
  }

  async function removeUser(u: User) {
    if (!(await confirmDialog({ title: `Profil „${u.name}“ löschen?`, message: "Alle XP und der gesamte Lernfortschritt dieses Profils gehen verloren. Die Einheiten selbst bleiben erhalten.", confirmLabel: "Profil löschen", danger: true }))) return;
    try {
      await api.deleteUser(u.id);
      if (u.id === current) userStore.set(users.find((x) => x.id !== u.id)!.id);
      location.reload();
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  if (err) return <p className="error">{err}</p>;
  if (!s) return <p className="muted">Lädt …</p>;

  async function resetXp() {
    if (!(await confirmDialog({ title: `XP von ${users.find((u) => u.id === current)?.name ?? "diesem Profil"} zurücksetzen?`, message: "XP, Streak und Verlauf werden auf 0 gesetzt. Gelernte Vokabeln und Karten bleiben erhalten.", confirmLabel: "Zurücksetzen", danger: true }))) return;
    await api.resetXp();
    setDone("XP und Streak wurden zurückgesetzt.");
  }

  async function save(patch: { voice?: string; slow?: boolean; weekendPause?: boolean; subjects?: string[]; books?: Record<string, string> }) {
    try {
      await api.saveSettings(patch);
      const fresh = await api.settings(); // zeigt auch den Stand der Vorbereitung
      voiceCfg.voices = fresh.current;
      voiceCfg.slow = fresh.slow;
      setS(fresh);
      window.dispatchEvent(new Event("adjuvo:settings")); // Seitenleiste aktualisieren
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  const toggleSubject = (id: string) => {
    if (!s) return;
    const on = s.enabled.includes(id);
    if (on && s.enabled.length === 1) return;
    save({ subjects: on ? s.enabled.filter((x) => x !== id) : SUBJECT_LIST.map((x) => x.id).filter((x) => x === id || s.enabled.includes(x)) });
  };

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Einstellungen</h1>
          <p className="muted">Stimme und Tempo darf jeder einstellen, der Rest ist für Eltern.</p>
        </div>
      </header>

      <h2>Wer lernt?</h2>
      <div className="users">
        {users.map((u) => (
          <div key={u.id} className={"card user" + (u.id === current ? " active" : "")}>
            <button className="user-main" onClick={() => pick(u.id)}>
              <span className="avatar" style={{ ["--c" as string]: u.color }}>{u.name.charAt(0).toUpperCase()}</span>
              <strong>{u.name}</strong>
              {u.isParent && <small className="muted">Elternteil</small>}
              {u.id === current && <span className="voice-check"><Ic name="check" size={18} stroke={3} /></span>}
            </button>
            <button className={"icon-btn" + (u.isParent ? " on" : "")} aria-pressed={u.isParent} aria-label="Elternteil" title={u.isParent ? "Elternteil (Klicken zum Ändern)" : "Als Elternteil markieren"}
              onClick={async () => { await api.setParentFlag(u.id, !u.isParent); await loadUsers(); }}><Ic name="lock" size={15} /></button>
            <button className="icon-btn" aria-label="Umbenennen" title="Umbenennen" onClick={() => rename(u)}><Ic name="pencil" size={15} /></button>
            {users.length > 1 && (
              <button className="icon-btn" aria-label="Löschen" title="Profil löschen" onClick={() => removeUser(u)}><Ic name="trash" size={15} /></button>
            )}
          </div>
        ))}
        <form className="card user add" onSubmit={(e) => { e.preventDefault(); addUser(); }}>
          <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Neues Profil …" maxLength={30} />
          <button className="btn small primary" type="submit" disabled={!newName.trim()}><Ic name="plus" size={15} /> Anlegen</button>
        </form>
      </div>
      <p className="muted small">Das Schloss markiert ein Profil als Elternteil: Es bekommt kein Wochenziel und erscheint nicht im Eltern-Bereich, lernen kann es trotzdem. Die Eltern-PIN schützt unabhängig vom Profil.</p>
      <p className="muted small">Kein Passwort nötig: Das Profil gilt für dieses Gerät. XP, Streak und Lernfortschritt gehören zum gewählten Profil, die Einheiten und Stimmen sind für alle gleich.</p>

      <ParentGate inline>
      <h2>Fächer</h2>
      <p className="muted small">Gewählte Fächer erscheinen links in der Seitenleiste. Es sind alle Fachbereiche des Lehrplans 21 für die 7. Klasse. Bereits angelegte Einheiten gehen beim Abwählen nicht verloren.</p>
      <div className="subj-grid">
        {SUBJECT_LIST.map((c) => {
          const on = s.enabled.includes(c.id);
          return (
            <div key={c.id} className={"card subj-card" + (on ? " on" : "")}>
              <button className="subj-main" onClick={() => toggleSubject(c.id)} aria-pressed={on}>
                <span className="badge" style={{ ["--c" as string]: c.color }}><Ic name={c.icon} size={18} /></span>
                <strong>{c.label}</strong>
                <span className={"subj-check" + (on ? " on" : "")}>{on && <Ic name="check" size={14} stroke={3} />}</span>
              </button>
              {on && (
                <input
                  className="book-input"
                  defaultValue={s.books[c.id] ?? ""}
                  placeholder="Lehrmittel (optional)"
                  maxLength={80}
                  onBlur={(e) => e.target.value.trim() !== (s.books[c.id] ?? "") && save({ books: { [c.id]: e.target.value } })}
                />
              )}
            </div>
          );
        })}
      </div>
      <p className="muted small">Das Lehrmittel ist nur ein Hinweis für die Analyse der Fotos. Die App funktioniert mit jedem Buch gleich.</p>

      </ParentGate>
      <h2>Stimme</h2>
      {s.ttsPending > 0 && (
        <p className="muted small tts-pending">Sprachausgabe wird vorbereitet: noch {s.ttsPending} Texte. Bis dahin dauert das erste Abspielen etwas länger.</p>
      )}
      {(["en", "de", "fr", "it"] as const).map((lang) => (
        <div key={lang}>
          <h3 className="voice-group">{{ en: "Englisch", de: "Deutsch (Hochdeutsch aus Deutschland)", fr: "Französisch", it: "Italienisch" }[lang]}</h3>
          <div className="voices">
            {s.voices.filter((v) => v.lang === lang).map((v) => (
              <div key={v.id} className={"card voice" + (v.id === s.current[lang] ? " active" : "") + (v.available ? "" : " disabled")}>
                <button className="voice-main" disabled={!v.available} onClick={() => save({ voice: v.id })}>
                  <span className="flag-box"><Flag country={v.country} width={40} /></span>
                  <span className="voice-text">
                    <strong>{v.label}</strong>
                    <span className="muted small">{v.desc}</span>
                  </span>
                  {v.id === s.current[lang] && <span className="voice-check"><Ic name="check" size={18} stroke={3} /></span>}
                </button>
                <button className="btn small" disabled={!v.available} onClick={() => speak(s.samples[lang], true, { voice: v.id, slow: s.slow, lang })}>
                  Probehören
                </button>
              </div>
            ))}
          </div>
        </div>
      ))}

      <h2>Tempo</h2>
      <label className="card toggle">
        <span>
          <strong>Langsamer sprechen</strong>
          <span className="muted small"> Hilfreich zum Heraushören einzelner Wörter.</span>
        </span>
        <input type="checkbox" checked={s.slow} onChange={(e) => save({ slow: e.target.checked })} />
        <span className="switch" />
      </label>
    
      <ParentGate inline>
      <h2>Eltern-PIN</h2>
      <PinSettings />

      <h2>Fortschritt</h2>
      <label className="card toggle" style={{ marginBottom: "0.8rem" }}>
        <span>
          <strong>Wochenende ist Lernpause</strong>
          <span className="muted small"> Samstag und Sonntag unterbrechen die Serie nicht. Gilt für alle Profile.</span>
        </span>
        <input type="checkbox" checked={s.weekendPause} onChange={(e) => save({ weekendPause: e.target.checked })} />
        <span className="switch" />
      </label>
      <div className="card toggle">
        <span>
          <strong>XP und Streak von {users.find((u) => u.id === current)?.name ?? "diesem Profil"} zurücksetzen</strong>
          <span className="muted small"> Setzt Punkte, Streak und den Verlauf auf 0. Vokabeln, Karten und Einheiten bleiben.</span>
        </span>
        <button className="btn danger" onClick={resetXp}><Ic name="refresh" size={16} /> Zurücksetzen</button>
      </div>
      </ParentGate>
      {done && <p className="muted" style={{ marginTop: "0.6rem" }}>{done} Die Anzeige oben rechts aktualisiert sich beim nächsten Seitenwechsel.</p>}
    </>
  );
}
