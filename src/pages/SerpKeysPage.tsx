import { useCallback, useEffect, useState } from "react";
import { api } from "../api/endpoints";
import type { EnvKey, SearchService, SerpKey, SerpKeyList, SerpKeyStatus } from "../api/types";
import { Banner, Loading, Pill } from "../components/ui";
import { useToast } from "../context/ToastContext";
import { whenText } from "../utils/format";

const STATUS: Record<SerpKeyStatus, { text: string; tone: "ok" | "warn" | "bad" | undefined }> = {
  active: { text: "Working", tone: "ok" },
  used_up: { text: "Used up", tone: "warn" },
  invalid: { text: "Wrong key", tone: "bad" },
  unknown: { text: "Not checked", tone: undefined },
};

const SERVICE_HELP: Record<SearchService, string> = {
  serper: "serper.dev → API Key. 2,500 free searches, then about $1 per 1,000. Used first.",
  serpapi: "serpapi.com → Your account → API key. 250 free searches every month. Also runs Google Jobs.",
};

const left = (k: { service: SearchService; searches_left: number | null }) =>
  k.searches_left ?? (k.service === "serper" ? "see serper.dev" : "?");

/** Administrators only: the search keys the backend uses one after another. Checking costs no search. */
export function SerpKeysPage() {
  const toast = useToast();
  const [data, setData] = useState<SerpKeyList>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState<string>();
  const [form, setForm] = useState<{ label: string; key: string; service: SearchService }>({ label: "", key: "", service: "serper" });

  const run = useCallback(async (what: string, fn: () => Promise<SerpKeyList>, done?: string) => {
    setBusy(what);
    try { setData(await fn()); setError(undefined); if (done) toast(done); return true; }
    catch (e) { if (what === "load") setError((e as Error).message); else toast((e as Error).message, true); return false; }
    finally { setBusy(undefined); }
  }, [toast]);

  useEffect(() => { void run("load", api.checkSerpKeys); }, [run]);

  if (error) return <Banner tone="bad" action={<button className="btn" onClick={() => void run("load", api.checkSerpKeys)}>Try again</button>}>{error}</Banner>;
  if (!data) return <Loading text="Checking the keys…" />;

  const serviceLabel = (s: SearchService) => data.services.find((x) => x.name === s)?.label ?? s;
  const working = [...data.keys.filter((k) => k.enabled), ...data.env_keys].filter((k) => k.status !== "invalid" && k.status !== "used_up").length;

  const add = async () => {
    if (!form.key.trim()) return;
    if (await run("add", () => api.addSerpKey(form.label, form.key, form.service), "Key added and checked.")) setForm((f) => ({ ...f, label: "", key: "" }));
  };

  const statusCell = (k: { status: SerpKeyStatus; last_error: string | null }, enabled = true) => (
    <td>
      <Pill tone={enabled ? STATUS[k.status].tone : undefined}>{enabled ? STATUS[k.status].text : "Off"}</Pill>
      {k.last_error && k.status !== "active" && <div className="s key-error">{k.last_error}</div>}
    </td>
  );

  const row = (k: SerpKey) => (
    <tr key={k.id}>
      <td><div className="t">{k.label}</div><div className="s mono">…{k.last4}</div></td>
      <td>{serviceLabel(k.service)}</td>
      {statusCell(k, k.enabled)}
      <td>{left(k)}{k.searches_per_month ? <span className="s"> of {k.searches_per_month}</span> : null}</td>
      <td className="s">{k.status === "used_up" && k.used_up_until ? `back about ${k.used_up_until.slice(0, 10)}` : k.checked_at ? `checked ${whenText(k.checked_at)}` : "—"}</td>
      <td><div className="row-actions key-actions">
        <button className="btn sm" disabled={!!busy} onClick={() => void run(k.id, () => api.updateSerpKey(k.id, { enabled: !k.enabled }), k.enabled ? "Key switched off." : "Key switched on.")}>{k.enabled ? "Switch off" : "Switch on"}</button>{" "}
        <button className="btn sm" disabled={!!busy} onClick={() => { const name = prompt("Name for this key:", k.label); if (name?.trim()) void run(k.id, () => api.updateSerpKey(k.id, { label: name.trim() }), "Renamed."); }}>Rename</button>{" "}
        <button className="btn sm danger" disabled={!!busy} onClick={() => { if (confirm(`Delete the key "${k.label}" (…${k.last4})?`)) void run(k.id, () => api.deleteSerpKey(k.id), "Key deleted."); }}>Delete</button>
      </div></td>
    </tr>
  );

  const envRow = (k: EnvKey) => (
    <tr key={`env-${k.service}`}>
      <td><div className="t">{k.label}</div><div className="s mono">…{k.last4}</div></td>
      <td>{serviceLabel(k.service)}</td>
      {statusCell(k)}
      <td>{left(k)}</td>
      <td className="muted">Managed in backend <code>.env</code></td>
      <td />
    </tr>
  );

  const hasKeys = data.keys.length > 0 || data.env_keys.length > 0;
  const formPanel = (
    <section key="add-key" className="card key-panel" aria-labelledby="add-key-title">
      <div className="key-panel-head">
        <div>
          <h2 id="add-key-title">Add a search key</h2>
          <p>Connect a provider for faculty searches, email searches, and Google Jobs.</p>
        </div>
      </div>
      <form className="key-form" onSubmit={(e) => { e.preventDefault(); void add(); }}>
        <label>
          Provider
          <select value={form.service} onChange={(e) => setForm((f) => ({ ...f, service: e.target.value as SearchService }))} aria-describedby="key-provider-help">
            {data.services.map((s) => <option key={s.name} value={s.name}>{s.label}</option>)}
          </select>
        </label>
        <label>
          <span>Key name <span className="muted">(optional)</span></span>
          <input placeholder="e.g. Outreach team" value={form.label} maxLength={60} onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))} />
        </label>
        <label>
          API key
          <input placeholder="Paste your API key" value={form.key} onChange={(e) => setForm((f) => ({ ...f, key: e.target.value }))} type="password" autoComplete="off" className="mono" />
        </label>
        <button className="btn primary" type="submit" disabled={!!busy || !form.key.trim()}>{busy === "add" ? "Adding…" : "Add key"}</button>
      </form>
      <p className="key-help" id="key-provider-help">{SERVICE_HELP[form.service]} Add only keys whose owner agreed.</p>
    </section>
  );

  const keyPanel = (
    <section key="configured-keys" className="card key-panel" aria-labelledby="key-list-title">
      <div className="key-panel-head">
        <div>
          <h2 id="key-list-title">Configured keys</h2>
          <p>Check status and remaining searches across both providers.</p>
        </div>
        <div className="row-actions key-toolbar">
          <Pill tone={working > 0 ? "ok" : "bad"}>{working} available {working === 1 ? "key" : "keys"}</Pill>
          <button className="btn" disabled={!!busy} onClick={() => void run("check", api.checkSerpKeys, "Keys checked.")}>{busy === "check" ? "Checking…" : "Check all keys"}</button>
        </div>
      </div>
      {!hasKeys ? (
        <div className="empty key-empty">No search keys configured. Add a key to get started.</div>
      ) : (
        <div className="tablewrap key-table" role="region" aria-labelledby="key-list-title" tabIndex={0}>
          <table aria-labelledby="key-list-title">
            <thead><tr><th scope="col">Key name</th><th scope="col">Provider</th><th scope="col">Status</th><th scope="col">Searches left</th><th scope="col">Last check or reset</th><th scope="col">Actions</th></tr></thead>
            <tbody>{data.env_keys.map(envRow)}{data.keys.map(row)}</tbody>
          </table>
        </div>
      )}
      <details className="key-notes">
        <summary>How key rotation and checks work</summary>
        <p>Serper keys go first, followed by SerpApi. Within each provider, the key with the most searches left goes first. If a key runs out, the search retries with the next key. If all keys run out, the run saves its results and stops.</p>
        <p>Checking key status uses no searches. Added keys are encrypted on the backend, and this page displays only their last four characters.</p>
      </details>
    </section>
  );

  return <div className="view keys-page">{hasKeys ? [keyPanel, formPanel] : [formPanel, keyPanel]}</div>;
}
