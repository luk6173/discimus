import { useEffect, useRef, useState } from "react";
import { Ic } from "./icons";

type Opts = { title: string; message?: string; confirmLabel?: string; cancelLabel?: string; danger?: boolean; input?: { value: string; placeholder?: string; secret?: boolean } };
type Pending = Opts & { resolve: (v: string | boolean | null) => void };

let open: ((p: Pending) => void) | null = null;

/** Eigene Popups statt Browser-Dialogen: `await confirmDialog({...})` → true/false, `await promptDialog({...})` → Text oder null. */
/** Zeigt das Popup; false, wenn die Oberfläche noch nicht bereit ist (dann gilt „abgebrochen“). */
const show = (p: Pending): boolean => {
  if (!open) return false;
  open(p);
  return true;
};
export const confirmDialog = (o: Omit<Opts, "input">) =>
  new Promise<boolean>((resolve) => {
    if (!show({ ...o, resolve: (v) => resolve(v === true) })) resolve(false);
  });
export const promptDialog = (o: Omit<Opts, "input"> & { value?: string; placeholder?: string; secret?: boolean }) =>
  new Promise<string | null>((resolve) => {
    if (!show({ ...o, input: { value: o.value ?? "", placeholder: o.placeholder, secret: o.secret }, resolve: (v) => resolve(typeof v === "string" ? v : null) })) resolve(null);
  });

/** Einmal in der App einbinden. */
export function DialogHost() {
  const [p, setP] = useState<Pending | null>(null);
  const [text, setText] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const okBtn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    open = (x) => {
      setText(x.input?.value ?? "");
      setP(x);
    };
    return () => {
      open = null;
    };
  }, []);

  useEffect(() => {
    if (!p) return;
    (p.input ? field.current : okBtn.current)?.focus();
    if (p.input) field.current?.select();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close(p.input ? null : false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [p]); // eslint-disable-line

  function close(v: string | boolean | null) {
    p?.resolve(v);
    setP(null);
  }

  if (!p) return null;
  const submit = () => (p.input ? text.trim() && close(text.trim()) : close(true));

  return (
    <div className="dlg-backdrop" onMouseDown={(e) => e.target === e.currentTarget && close(p.input ? null : false)}>
      <form className="dlg" role="dialog" aria-modal="true" aria-label={p.title} onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <span className={"tile big" + (p.danger ? " danger" : "")} style={{ ["--c" as string]: p.danger ? "#e0425f" : "#ef5a33" }}>
          <Ic name={p.danger ? "trash" : p.input?.secret ? "lock" : p.input ? "pencil" : "sparkles"} size={30} />
        </span>
        <h2>{p.title}</h2>
        {p.message && <p className="muted">{p.message}</p>}
        {p.input && <input ref={field} value={text} onChange={(e) => setText(p.input?.secret ? e.target.value.replace(/\D/g, "") : e.target.value)} placeholder={p.input.placeholder} maxLength={p.input.secret ? 8 : 120} type={p.input.secret ? "password" : "text"} inputMode={p.input.secret ? "numeric" : undefined} autoComplete="off" />}
        <div className="row gap center">
          <button type="button" className="btn" onClick={() => close(p.input ? null : false)}>{p.cancelLabel ?? "Abbrechen"}</button>
          <button ref={okBtn} type="submit" className={"btn " + (p.danger ? "danger-solid" : "primary")} disabled={!!p.input && !text.trim()}>
            {p.confirmLabel ?? (p.input ? "Speichern" : "OK")}
          </button>
        </div>
      </form>
    </div>
  );
}
