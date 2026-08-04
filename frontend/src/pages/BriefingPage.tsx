import { useEffect, useMemo, useRef, useState } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { Sidebar, type SectionId } from "@/components/briefing/Sidebar"
import { WorkspaceHeader } from "@/components/briefing/WorkspaceHeader"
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
import { createBriefing, toDisplayArticle } from "@/lib/briefings-api"
import type { BriefingResponse } from "@/lib/types"
import { cn } from "@/lib/utils"

type PageState =
  | { phase: "loading"; company: string }
  | { phase: "resolved"; company: string; response: BriefingResponse }
  | { phase: "error"; company: string; message: string }

export default function BriefingPage() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()

  const company = params.get("company")?.trim() || "Northwind Materials"
  const period = 30

  const [active, setActive] = useState<SectionId>("overview")
  const [state, setState] = useState<PageState>({
    phase: "loading",
    company,
  })
  const [retryCount, setRetryCount] = useState(0)
  const requestSequence = useRef(0)

  useEffect(() => {
    const requestId = ++requestSequence.current
    const controller = new AbortController()
    setState({ phase: "loading", company })
    setActive("overview")

    // Deferring the request makes this effect safe against StrictMode's
    // development-only setup/cleanup replay: the replay cleanup cancels the
    // first timer before a POST is sent.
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
  }, [company, retryCount])

  function handleSearch(newCompany: string) {
    const normalizedCompany = newCompany.trim()
    if (
      normalizedCompany.length < 2 ||
      normalizedCompany.toLowerCase() === company.toLowerCase()
    ) {
      return
    }
    setState({ phase: "loading", company: normalizedCompany })
    setParams({ company: normalizedCompany })
  }

  function retry() {
    setState({ phase: "loading", company })
    setRetryCount((count) => count + 1)
  }

  const currentState: PageState =
    state.company === company ? state : { phase: "loading", company }
  const response =
    currentState.phase === "resolved" ? currentState.response : null
  const displayArticles = useMemo(
    () => response?.articles.map(toDisplayArticle) ?? [],
    [response],
  )
  const showMeta = currentState.phase === "resolved"
  const showMobileTabs = currentState.phase === "resolved"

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
    <div className="flex min-h-screen bg-background">
      <aside className="hidden w-60 shrink-0 md:block">
        <div className="sticky top-0 h-screen">
          <Sidebar active={active} onSelect={(id) => setActive(id)} />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <WorkspaceHeader
          company={company}
          period={period}
          articleCount={response?.article_count ?? 0}
          providersUsed={response?.providers_used ?? []}
          onBack={() => navigate("/")}
          onSearch={handleSearch}
          showMeta={showMeta}
          briefingStatus={response?.status}
          isLoading={currentState.phase === "loading"}
        />

        {showMobileTabs ? (
          <div className="flex gap-1 overflow-x-auto border-b border-border bg-surface px-4 py-2 md:hidden">
            {(
              ["overview", "news", "insights", "recommendations"] as SectionId[]
            ).map((id) => (
              <button
                key={id}
                onClick={() => setActive(id)}
                className={cn(
                  "whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium capitalize",
                  active === id
                    ? "bg-primary-soft text-accent-foreground"
                    : "text-muted-foreground",
                )}
              >
                {id}
              </button>
            ))}
          </div>
        ) : null}

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {currentState.phase === "loading" ? (
            <LoadingState company={company} />
          ) : currentState.phase === "error" ? (
            <ErrorState onRetry={retry} message={currentState.message} />
          ) : (
            <div className="mx-auto max-w-5xl">
              {renderResolvedContent(currentState.response)}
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
        </main>
      </div>
    </div>
  )
}
