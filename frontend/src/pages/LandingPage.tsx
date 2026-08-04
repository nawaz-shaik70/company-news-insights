import { useState, type ChangeEvent, type FormEvent } from "react"
import { Search, Sparkles } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { AppTopbar } from "@/components/AppTopbar"
import { RecentHistoryPanel } from "@/components/RecentHistoryPanel"
import {
  deleteRecentBriefing,
  loadLastCompanySearch,
  loadRecentBriefings,
  saveLastCompanySearch,
  type RecentBriefing,
} from "@/lib/history"

export default function LandingPage() {
  const navigate = useNavigate()
  const [company, setCompany] = useState(loadLastCompanySearch)
  const [validation, setValidation] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [history, setHistory] = useState<RecentBriefing[]>(loadRecentBriefings)
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false)

  function openBriefing(value: string, cachedHistoryId?: string) {
    const normalizedCompany = value.trim().replace(/\s+/g, " ")
    if (normalizedCompany.length < 2) {
      setValidation("Enter a specific company name with at least two characters.")
      return
    }

    setSubmitting(true)
    setValidation("")
    saveLastCompanySearch(normalizedCompany)
    // A history click carries the saved ID; the next page reads the response from localStorage.
    navigate(`/briefing?${new URLSearchParams({ company: normalizedCompany })}`, {
      state: cachedHistoryId ? { cachedBriefingId: cachedHistoryId } : null,
    })
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (
      event.nativeEvent &&
      (event.nativeEvent as unknown as { isComposing?: boolean }).isComposing
    ) {
      return
    }
    openBriefing(company)
  }

  function deleteHistory(id: string) {
    setHistory(deleteRecentBriefing(id))
  }

  return (
    <div className="app-shell">
      <AppTopbar
        historyOpen={mobileHistoryOpen}
        onToggleHistory={() => setMobileHistoryOpen((open) => !open)}
      />
      <main id="top">
        <div className="workspace landing-workspace">
          <div className="main-column">
            <form
              className="search-panel"
              aria-label="Create company briefing"
              onSubmit={handleSubmit}
            >
              <div className="search-copy">
                <span className="eyebrow">
                  <Sparkles size={14} aria-hidden="true" /> Partner briefing workspace
                </span>
                <h1>Turn company news into a sharper client conversation.</h1>
                <p>
                  Enter a company to collect recent coverage, identify meaningful
                  developments, and generate source-grounded insights and recommendations.
                </p>
              </div>
              <div className="search-controls search-controls-simple">
                <label className="field field-company">
                  <span>Company name</span>
                  <div className="input-with-icon">
                    <Search size={18} aria-hidden="true" />
                    <input
                      id="company"
                      name="company"
                      value={company}
                      onChange={(event: ChangeEvent<HTMLInputElement>) => {
                        setCompany(event.target.value)
                        if (validation) setValidation("")
                      }}
                      placeholder="e.g., Microsoft, Blackstone, Dell Technologies"
                      maxLength={100}
                      autoComplete="organization"
                      disabled={submitting}
                    />
                  </div>
                </label>
                <button
                  className="primary-button search-button"
                  type="submit"
                  disabled={submitting}
                >
                  {submitting ? "Opening…" : "Build company brief"}
                </button>
              </div>
              {validation ? (
                <p className="validation-message" role="alert">
                  {validation}
                </p>
              ) : null}
            </form>
          </div>
          <div className={`history-column ${mobileHistoryOpen ? "mobile-open" : ""}`}>
            <RecentHistoryPanel
              history={history}
              onRefresh={() => setHistory(loadRecentBriefings())}
              onDelete={deleteHistory}
              onSelect={(item) => openBriefing(item.company, item.id)}
            />
          </div>
        </div>
      </main>
      <footer>
        <p>
          Company Signal Brief is decision support. Verify important claims with
          primary sources before using them in client advice.
        </p>
      </footer>
    </div>
  )
}
