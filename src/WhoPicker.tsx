import { useEffect, useState } from "react";
import { api, userStore, type User } from "./api";
import { Logo } from "./Logo";
import { Ic } from "./icons";

/** „Wer lernt heute?“: erscheint auf einem Gerät, solange noch kein Profil gewählt wurde (nur wenn es mehrere gibt). */
export function WhoPicker() {
  const [users, setUsers] = useState<User[] | null>(null);
  const [name, setName] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    if (userStore.get()) return; // Profil schon gewählt
    api.users().then((list) => {
      if (list.length === 1) userStore.set(list[0].id); // nur eines: kein Popup
      else setUsers(list);
    }).catch(() => {});
  }, []);

  if (!users) return null;

  const choose = (id: number) => {
    userStore.set(id);
    location.reload(); // alles mit dem gewählten Profil neu laden
  };

  async function add() {
    if (!name.trim()) return;
    try {
      choose((await api.addUser(name.trim())).id);
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  return (
    <div className="who-backdrop" role="dialog" aria-modal="true" aria-label="Wer lernt heute?">
      <div className="who-card">
        <Logo size={64} />
        <h1>Wer lernt heute?</h1>
        <div className="who-list">
          {users.map((u) => (
            <button key={u.id} className="who-user" onClick={() => choose(u.id)}>
              <span className="avatar big" style={{ ["--c" as string]: u.color }}>{u.name.charAt(0).toUpperCase()}</span>
              <strong>{u.name}</strong>
            </button>
          ))}
        </div>
        <form className="who-new" onSubmit={(e) => { e.preventDefault(); add(); }}>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Neu hier? Name eingeben" maxLength={30} />
          <button className="btn small primary" type="submit" disabled={!name.trim()}><Ic name="plus" size={15} /> Los</button>
        </form>
        {err && <p className="error">{err}</p>}
        <p className="muted small">Das merkt sich dieses Gerät. Wechseln kannst du jederzeit oben rechts beim Namen.</p>
      </div>
    </div>
  );
}
