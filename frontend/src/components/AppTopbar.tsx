import { Link } from "react-router-dom"

export function AppTopbar({
  historyOpen,
  onToggleHistory,
}: {
  historyOpen: boolean
  onToggleHistory: () => void
}) {
  return (
    <header className="topbar">
      <Link className="brand" to="/" aria-label="Company Signal Brief home">
        <span className="brand-mark">▥</span>
        <span>
          <strong>Company News insights</strong>
        </span>
      </Link>
      <div className="topbar-meta">
        <span>Public news · Source-grounded insights</span>
        <button
          className="mobile-menu"
          type="button"
          aria-label="Toggle recent searches"
          onClick={onToggleHistory}
        >
          {historyOpen ? "×" : "☰"}
        </button>
      </div>
    </header>
  )
}

