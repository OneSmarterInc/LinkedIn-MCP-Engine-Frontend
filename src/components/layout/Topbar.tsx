import { useState } from "react";

/** Page title and subtitle, the search box (on list pages), and Refresh from Sheet (not on pages that show no Sheet data). */
export function Topbar({ navOpen, onToggleNav, title, subtitle, query, onQuery, showSearch, showRefresh = true, onRefresh }: {
  navOpen?: boolean;
  onToggleNav?: () => void;
  title: string;
  subtitle: string;
  query: string;
  onQuery: (q: string) => void;
  showSearch: boolean;
  showRefresh?: boolean;
  onRefresh: () => Promise<void>;
}) {
  const [syncing, setSyncing] = useState(false);
  return (
    <header className="topbar">
      {onToggleNav && <button type="button" className="burger mobile-menu-button" onClick={onToggleNav} aria-label="Open navigation" aria-expanded={navOpen} aria-controls="mobile-navigation"><span /><span /><span /></button>}
      <div className="ttl"><h1>{title}</h1><div className="sub">{subtitle}</div></div>
      <div className="grow" />
      {showSearch && (
        <label className="search">
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
            <circle cx="8.5" cy="8.5" r="5" />
            <path d="m12.2 12.2 4.3 4.3" />
          </svg>
          <input type="search" value={query} onChange={(e) => onQuery(e.target.value)} placeholder="Search company, role, person, city" aria-label="Search" />
        </label>
      )}
      {showRefresh && (
        <button className="btn" disabled={syncing} onClick={async () => { setSyncing(true); await onRefresh(); setSyncing(false); }}>
          {syncing ? "Reading the Sheet…" : "Refresh from Sheet"}
        </button>
      )}
    </header>
  );
}
