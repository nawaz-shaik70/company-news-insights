import { Clock3, RefreshCw } from "lucide-react"
import type { RecentBriefing } from "@/lib/history"
import { formatDate } from "@/lib/utils"

function statusLabel(status: RecentBriefing["status"]) {
  if (status === "complete") return "Complete"
  if (status === "limited_evidence") return "Limited evidence"
  return "Insufficient evidence"
}

function statusClass(status: RecentBriefing["status"]) {
  if (status === "complete") return "positive"
  if (status === "limited_evidence") return "neutral"
  return "negative"
}

export function RecentHistoryPanel({
  activeCompany,
  history,
  onDelete,
  onRefresh,
  onSelect,
}: {
  activeCompany?: string | null
  history: RecentBriefing[]
  onDelete: (id: string) => void
  onRefresh: () => void
  onSelect: (item: RecentBriefing) => void
}) {
  const activeKey = activeCompany?.trim().toLocaleLowerCase()

  return (
    <aside className="history-panel" aria-label="Recent search history">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">Saved locally</span>
          <h2>Recent searches</h2>
        </div>
        <button
          className="icon-button"
          type="button"
          aria-label="Refresh recent searches"
          onClick={onRefresh}
        >
          <RefreshCw size={16} aria-hidden="true" />
        </button>
      </div>
      {history.length ? (
        <div className="history-list">
          {history.map((item) => (
            <div
              className={`history-item ${
                activeKey === item.company.trim().toLocaleLowerCase()
                  ? "active"
                  : ""
              }`}
              key={item.id}
            >
              {/* Pass the saved item so the next page can reuse its cached result. */}
              <button
                type="button"
                className="history-select"
                onClick={() => onSelect(item)}
              >
                <strong>{item.company}</strong>
                <span>
                  {formatDate(item.searchedAt, true)} · {item.articleCount} articles
                </span>
                <span className={`sentiment-pill ${statusClass(item.status)}`}>
                  {statusLabel(item.status)}
                </span>
              </button>
              <button
                type="button"
                className="history-delete"
                aria-label={`Delete ${item.company} from recent searches`}
                onClick={() => onDelete(item.id)}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="empty-history">
          <Clock3 size={25} aria-hidden="true" />
          <p>Your completed company searches will appear here.</p>
        </div>
      )}
    </aside>
  )
}

