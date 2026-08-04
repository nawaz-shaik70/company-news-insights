import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react"
import { Search } from "lucide-react"
import { useLocation, useNavigate, useSearchParams } from "react-router-dom"
import { AppTopbar } from "@/components/AppTopbar"
import { RecentHistoryPanel } from "@/components/RecentHistoryPanel"
import { OverviewSection } from "@/components/briefing/OverviewSection"
import { NewsSection } from "@/components/briefing/NewsSection"
import { InsightsSection } from "@/components/briefing/InsightsSection"
import { RecommendationsSection } from "@/components/briefing/RecommendationsSection"
import { AskPanel } from "@/components/briefing/AskPanel"
import {
  LoadingState,
  EmptyState,
  ErrorState,
} from "@/components/briefing/StateViews"
import {
  createBriefing,
  exportBriefingPdf,
  toDisplayArticle,
} from "@/lib/briefings-api"
import {
  deleteRecentBriefing,
  loadRecentBriefing,
  loadRecentBriefings,
  saveLastCompanySearch,
  saveRecentBriefing,
  type RecentBriefing,
} from "@/lib/history"
import type { BriefingResponse } from "@/lib/types"
import { formatCompanyName, formatDate } from "@/lib/utils"

export type SectionId = "overview" | "news" | "insights" | "recommendations"

type PageState =
  | { phase: "loading"; company: string }
  | { phase: "resolved"; company: string; response: BriefingResponse }
  | { phase: "error"; company: string; message: string }

const sections: { id: SectionId; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "news", label: "News" },
  { id: "insights", label: "Insights" },
  { id: "recommendations", label: "Recommendations" },
]

function statusLabel(response: BriefingResponse) {
  if (response.status === "complete") return "Company briefing"
  if (response.status === "limited_evidence") return "Limited evidence"
  return "Insufficient evidence"
}

function latestArticleDate(response: BriefingResponse) {
  const latest = response.articles
    .map((article) => new Date(article.published_at))
    .filter((date) => !Number.isNaN(date.getTime()))
    .sort((a, b) => b.getTime() - a.getTime())[0]
  return latest ? latest.toISOString() : null
}

export default function BriefingPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const company = params.get("company")?.trim() || "Northwind Materials"
  const period = 30

  const [active, setActive] = useState<SectionId>("overview")
  const [state, setState] = useState<PageState>({ phase: "loading", company })
  const [retryCount, setRetryCount] = useState(0)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchValue, setSearchValue] = useState("")
  const [searchValidation, setSearchValidation] = useState("")
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false)
  const [history, setHistory] = useState<RecentBriefing[]>(loadRecentBriefings)
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState("")
  const requestSequence = useRef(0)

  useEffect(() => {
    const requestId = ++requestSequence.current
    const controller = new AbortController()
    setState({ phase: "loading", company })
    setActive("overview")
    setSearchOpen(false)
    setSearchValidation("")
    setExportError("")

    const navigationState = location.state as
      | { cachedBriefingId?: string }
      | null
    const cachedItem = navigationState?.cachedBriefingId
      ? loadRecentBriefing(navigationState.cachedBriefingId)
      : null
    const cachedResponse = cachedItem?.response
    const cacheMatchesCompany =
      cachedResponse?.company.trim().toLocaleLowerCase() ===
      company.toLocaleLowerCase()

    // Recent history already contains the full response, so there is no reason
    // to call the news and briefing services again for that selection.
    if (cachedResponse && cacheMatchesCompany) {
      setState({ phase: "resolved", company, response: cachedResponse })
      setHistory(loadRecentBriefings())
      saveLastCompanySearch(cachedResponse.company)
      return () => controller.abort()
    }

    const timer = window.setTimeout(() => {
      void createBriefing(company, controller.signal)
        .then((response) => {
          if (
            controller.signal.aborted ||
            requestId !== requestSequence.current
          ) {
            return
          }
          setState({ phase: "resolved", company, response })
          setHistory(saveRecentBriefing(response))
          saveLastCompanySearch(response.company)
        })
        .catch((error: unknown) => {
          if (
            controller.signal.aborted ||
            requestId !== requestSequence.current ||
            (error instanceof DOMException && error.name === "AbortError")
          ) {
            return
          }
          setState({
            phase: "error",
            company,
            message:
              error instanceof Error
                ? error.message
                : "Unable to generate this briefing.",
          })
        })
    }, 0)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [company, retryCount, location.key, location.state])

  function handleSearch(newCompany: string) {
    const normalizedCompany = newCompany.trim().replace(/\s+/g, " ")
    if (normalizedCompany.length < 2) {
      setSearchValidation("Enter a company name with at least two characters.")
      return
    }
    if (normalizedCompany.toLocaleLowerCase() === company.toLocaleLowerCase()) {
      setSearchOpen(false)
      setSearchValue("")
      return
    }
    setState({ phase: "loading", company: normalizedCompany })
    navigate(`/briefing?${new URLSearchParams({ company: normalizedCompany })}`, {
      state: null,
    })
    setSearchValue("")
    setSearchOpen(false)
    setMobileHistoryOpen(false)
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (
      event.nativeEvent &&
      (event.nativeEvent as unknown as { isComposing?: boolean }).isComposing
    ) {
      return
    }
    handleSearch(searchValue)
  }

  function retry() {
    setState({ phase: "loading", company })
    setRetryCount((count) => count + 1)
  }

  async function downloadPdf(response: BriefingResponse) {
    setExporting(true)
    setExportError("")
    try {
      const blob = await exportBriefingPdf(response)
      const objectUrl = window.URL.createObjectURL(blob)
      const link = document.createElement("a")
      const safeCompany = response.company
        .toLocaleLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
      link.href = objectUrl
      link.download = `${safeCompany || "company"}-signal-brief.pdf`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(objectUrl)
    } catch (error) {
      setExportError(
        error instanceof Error ? error.message : "Unable to export the PDF.",
      )
    } finally {
      setExporting(false)
    }
  }

  function deleteHistory(id: string) {
    setHistory(deleteRecentBriefing(id))
  }

  const currentState: PageState =
    state.company === company ? state : { phase: "loading", company }
  const response =
    currentState.phase === "resolved" ? currentState.response : null
  const displayArticles = useMemo(
    () => response?.articles.map(toDisplayArticle) ?? [],
    [response],
  )

  function renderResolvedContent(resolved: BriefingResponse) {
    const briefing = resolved.briefing

    if (active === "news") {
      return (
        <NewsSection
          articles={displayArticles}
          articleCount={resolved.article_count}
          period={period}
        />
      )
    }

    if (!briefing || resolved.status === "insufficient_evidence") {
      return (
        <EmptyState
          company={company}
          hasArticles={displayArticles.length > 0}
          onViewNews={() => setActive("news")}
          onNewSearch={() => navigate("/")}
        />
      )
    }

    if (active === "overview") {
      return <OverviewSection briefing={briefing} articles={displayArticles} />
    }
    if (active === "insights") {
      return <InsightsSection briefing={briefing} />
    }
    if (active === "recommendations") {
      return <RecommendationsSection briefing={briefing} />
    }
    return <OverviewSection briefing={briefing} articles={displayArticles} />
  }

  return (
    <div className="app-shell">
      <AppTopbar
        historyOpen={mobileHistoryOpen}
        onToggleHistory={() => setMobileHistoryOpen((open) => !open)}
      />
      <main id="top">
        <div className="workspace">
          <div className="main-column">
            <section className="search-panel compact-search briefing-search-panel">
              <div className="search-controls search-controls-simple">
                {searchOpen ? (
                  <form className="inline-search-form" onSubmit={submitSearch}>
                    <label className="field field-company">
                      <span>Company name</span>
                      <div className="input-with-icon">
                        <Search size={18} aria-hidden="true" />
                        <input
                          autoFocus
                          value={searchValue}
                          onChange={(event: ChangeEvent<HTMLInputElement>) => {
                            setSearchValue(event.target.value)
                            if (searchValidation) setSearchValidation("")
                          }}
                          placeholder="Enter another company"
                          maxLength={100}
                        />
                      </div>
                    </label>
                    <button className="primary-button" type="submit">
                      Search
                    </button>
                    <button
                      className="compact-cancel-button"
                      type="button"
                      onClick={() => {
                        setSearchOpen(false)
                        setSearchValue("")
                        setSearchValidation("")
                      }}
                    >
                      Cancel
                    </button>
                  </form>
                ) : (
                  <div className="current-search-row">
                    <div>
                      <span className="eyebrow">Current company</span>
                      <strong>{formatCompanyName(company)}</strong>
                    </div>
                    <button
                      className="primary-button"
                      type="button"
                      onClick={() => setSearchOpen(true)}
                    >
                      <Search size={17} aria-hidden="true" /> New company
                    </button>
                  </div>
                )}
              </div>
              {searchValidation ? (
                <p className="validation-message" role="alert">
                  {searchValidation}
                </p>
              ) : null}
            </section>

            {currentState.phase === "loading" ? (
              <div className="loading-shell">
                <LoadingState company={company} />
              </div>
            ) : currentState.phase === "error" ? (
              <div className="content-card state-card">
                <ErrorState onRetry={retry} message={currentState.message} />
              </div>
            ) : (
              <div className="dashboard">
                <header className="brief-header">
                  <div>
                    <span className="eyebrow">Company intelligence brief</span>
                    <h1>{formatCompanyName(currentState.response.company)}</h1>
                    <p>
                      Generated from {currentState.response.article_count} relevant
                      articles across {currentState.response.providers_used.length || 0}
                      {" "}public news provider(s) in a {period}-day review window.
                    </p>
                    <div
                      className="provider-badges"
                      aria-label="News providers"
                    >
                      {currentState.response.providers_used.map((provider) => (
                        <span key={provider}>{provider}</span>
                      ))}
                    </div>
                  </div>
                  <div className="header-actions">
                    <button
                      className="secondary-button"
                      type="button"
                      disabled={exporting}
                      onClick={() => void downloadPdf(currentState.response)}
                    >
                      {exporting ? "Exporting…" : "Export PDF"}
                    </button>
                  </div>
                </header>

                {exportError ? (
                  <div className="error-banner" role="alert">
                    <span>{exportError}</span>
                    <button
                      type="button"
                      aria-label="Dismiss export error"
                      onClick={() => setExportError("")}
                    >
                      ×
                    </button>
                  </div>
                ) : null}

                <div className="metric-grid">
                  <article className="metric-card">
                    <span>Briefing status</span>
                    <strong>{statusLabel(currentState.response)}</strong>
                    <small>Source-grounded company analysis</small>
                  </article>
                  <article className="metric-card">
                    <span>Most recent signal</span>
                    <strong>
                      {formatDate(latestArticleDate(currentState.response))}
                    </strong>
                    <small>{period}-day review window</small>
                  </article>
                  <article className="metric-card">
                    <span>Evidence base</span>
                    <strong>{currentState.response.article_count} articles</strong>
                    <small>Prioritized public reporting</small>
                  </article>
                  <article className="metric-card">
                    <span>Sources used</span>
                    <strong>{currentState.response.providers_used.length}</strong>
                    <small>
                      {currentState.response.providers_used.join(", ") ||
                        "No provider returned usable coverage"}
                    </small>
                  </article>
                </div>

                <nav className="briefing-tabs" aria-label="Briefing sections">
                  {sections.map((section) => (
                    <button
                      key={section.id}
                      type="button"
                      className={active === section.id ? "active" : ""}
                      aria-current={active === section.id ? "page" : undefined}
                      onClick={() => setActive(section.id)}
                    >
                      {section.label}
                    </button>
                  ))}
                </nav>

                <div className="briefing-content-surface">
                  {renderResolvedContent(currentState.response)}
                </div>
                {currentState.response.briefing ? (
                  <AskPanel
                    key={currentState.response.company}
                    company={currentState.response.company}
                    articles={currentState.response.articles}
                    briefing={currentState.response.briefing}
                  />
                ) : null}
              </div>
            )}
          </div>
          <div className={`history-column ${mobileHistoryOpen ? "mobile-open" : ""}`}>
            <RecentHistoryPanel
              activeCompany={company}
              history={history}
              onRefresh={() => setHistory(loadRecentBriefings())}
              onDelete={deleteHistory}
              onSelect={(item) => {
                setMobileHistoryOpen(false)
                setState({
                  phase: "resolved",
                  company: item.company,
                  response: item.response,
                })
                navigate(
                  `/briefing?${new URLSearchParams({ company: item.company })}`,
                  { state: { cachedBriefingId: item.id } },
                )
              }}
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
