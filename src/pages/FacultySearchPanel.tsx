import { useEffect, useRef, useState } from "react";
import { getToken, request } from "../api/client";
import { Banner, Pill } from "../components/ui";
import { usePolling } from "../hooks/usePolling";

interface FacultyStatus {
  running: boolean;
  stateOptions: string[];
  workbook: boolean;
  error?: string;
  progress?: {
    states: string[];
    departments_total: number;
    departments_done_before: number;
    departments_done_now: number;
    people_added: number;
    emails_added: number;
    pending_in_file: number;
    current?: string;
    stopped?: string;
    message?: string;
    coverage?: Record<string, { completed: number; total: number }>;
  };
}

const endpoint = "/api/faculty-search";
const getStatus = () => request<FacultyStatus>("GET", endpoint);

export function FacultySearchPanel() {
  const [status, setStatus] = useState<FacultyStatus>();
  const [all, setAll] = useState(true);
  const [states, setStates] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [starting, setStarting] = useState(false);
  const submitting = useRef(false);

  useEffect(() => {
    let mounted = true;
    void getStatus().then((next) => {
      if (!mounted) return;
      setStatus(next);
      const previous = next.progress?.states;
      if (previous?.length && previous.length < next.stateOptions.length) {
        setAll(false);
        setStates(previous);
      }
    })
      .catch((cause: Error) => { if (mounted) setError(cause.message); });
    return () => { mounted = false; };
  }, []);

  usePolling(async () => {
    try { setStatus(await getStatus()); setError(""); }
    catch (cause) { setError((cause as Error).message); }
  }, 3000, Boolean(status?.running));

  const start = async () => {
    if (submitting.current) return;
    submitting.current = true;
    setStarting(true);
    setError("");
    try { setStatus(await request<FacultyStatus>("POST", endpoint, { states: all ? "all" : states })); }
    catch (cause) { setError((cause as Error).message); }
    finally { setStarting(false); submitting.current = false; }
  };

  const download = async () => {
    try {
      const token = getToken();
      const response = await fetch(endpoint + "/workbook", { headers: token ? { Authorization: "Bearer " + token } : {} });
      if (!response.ok) throw new Error("Could not download the workbook. Refresh your session and try again.");
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = "faculty-all.xlsx";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) { setError((cause as Error).message); }
  };

  const progress = status?.progress;
  const running = starting || status?.running;
  const completed = progress ? progress.departments_done_before + progress.departments_done_now : 0;
  const selected = all ? status?.stateOptions : states;
  const continuing = Boolean(progress && progress.departments_total > completed &&
    selected?.length === progress.states.length && selected.every((state) => progress.states.includes(state)));

  return (
    <section className="card prog faculty-search" aria-labelledby="faculty-search-title">
      <div className="faculty-head">
        <div><h2 id="faculty-search-title">Find leads</h2><p className="muted">Flexee faculty campaign</p></div>
        {status?.workbook && <button type="button" className="btn" onClick={() => void download()}>Download Excel</button>}
      </div>
      {(error || status?.error) && <Banner tone="bad">{error || status?.error}</Banner>}
      <form className="faculty-form" onSubmit={(event) => { event.preventDefault(); void start(); }}>
        <label>
          Coverage
          <select value={all ? "all" : "specific"} onChange={(event) => setAll(event.target.value === "all")} disabled={running}>
            <option value="all">All U.S. states and DC</option>
            <option value="specific">Specific states</option>
          </select>
        </label>
        <button className="btn primary" disabled={!status || running || (!all && !states.length)}>
          {running ? "Searching…" : continuing ? "Resume search" : "Find faculty"}
        </button>
        {!all && <fieldset disabled={running} className="faculty-states">
          <legend>Choose states</legend>
          {status?.stateOptions.map((state) => (
            <label key={state}><input type="checkbox" checked={states.includes(state)}
              onChange={(event) => {
                const checked = event.target.checked;
                setStates((previous) => checked ? [...previous, state] : previous.filter((item) => item !== state));
              }} />{state}</label>
          ))}
        </fieldset>}
      </form>
      <p className="muted">Searches pause at the configured limit. Start again to continue from saved progress.</p>
      {progress && (
        <div className="faculty-progress">
          <div className="row-actions">
            <Pill tone={running ? "info" : progress.stopped === "done" ? "ok" : "warn"}>
              {running ? "Searching" : progress.stopped === "done" ? "Complete" : "Paused"}
            </Pill>
            <span>{completed} of {progress.departments_total} departments complete</span>
          </div>
          <p>{progress.people_added} leads added this run · {progress.emails_added} with an email address</p>
          <p className="muted">{running ? progress.current : progress.message}</p>
          {progress.pending_in_file > 0 && <p className="muted">{progress.pending_in_file} leads are saved pending export. Close Excel before continuing the search.</p>}
          {progress.coverage && <details>
            <summary>Coverage by state</summary>
            <ul className="faculty-coverage">
              {Object.entries(progress.coverage).map(([state, count]) =>
                <li key={state}>{state}: {count.completed} of {count.total} departments</li>)}
            </ul>
          </details>}
        </div>
      )}
    </section>
  );
}
