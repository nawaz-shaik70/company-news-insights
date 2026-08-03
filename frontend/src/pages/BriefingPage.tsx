import { useEffect, useState } from "react"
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
import { buildMockBriefing } from "@/lib/mock-data"
import { fetchCompanyNews, toDisplayArticle } from "@/lib/news-api"
import type { Article, Briefing, NewsPeriod } from "@/lib/types"
import { cn } from "@/lib/utils"

type PageState =
  | { status: "loading" }
  | {
      status: "success"
      briefing: Briefing
      newsArticles: Article[]
      articleCount: number
    }
  | { status: "empty" }
  | { status: "error" }

export default function BriefingPage() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()

  const company = params.get("company") || "Northwind Materials"
  const period: NewsPeriod = 30

  const [active, setActive] = useState<SectionId>("overview")
  const [state, setState] = useState<PageState>({ status: "loading" })
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    setState({ status: "loading" })
    setActive("overview")

    async function loadNews() {
      try {
        const response = await fetchCompanyNews(company, controller.signal)
        if (response.articles.length === 0) {
          setState({ status: "empty" })
          return
        }
        setState({
          status: "success",
          briefing: buildMockBriefing(company, period),
          newsArticles: response.articles.map(toDisplayArticle),
          articleCount: response.article_count,
        })
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return
        setState({ status: "error" })
      }
    }

    void loadNews()

    return () => controller.abort()
  }, [company, period, retryCount])

  function handleSearch(newCompany: string) {
    setParams({ company: newCompany })
  }

  function retry() {
    setRetryCount((count) => count + 1)
  }

  const showMeta = state.status === "success"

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
          articleCount={
            state.status === "success" ? state.articleCount : 0
          }
          onBack={() => navigate("/")}
          onSearch={handleSearch}
          showMeta={showMeta}
        />

        {/* Mobile section tabs */}
        {state.status === "success" ? (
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
          {state.status === "loading" ? (
            <LoadingState company={company} />
          ) : state.status === "empty" ? (
            <EmptyState company={company} onNewSearch={() => navigate("/")} />
          ) : state.status === "error" ? (
            <ErrorState onRetry={retry} />
          ) : (
            <div className="mx-auto max-w-5xl">
              {active === "overview" ? (
                <OverviewSection briefing={state.briefing} />
              ) : active === "news" ? (
                <NewsSection
                  articles={state.newsArticles}
                  articleCount={state.articleCount}
                  period={period}
                />
              ) : active === "insights" ? (
                <InsightsSection briefing={state.briefing} />
              ) : active === "recommendations" ? (
                <RecommendationsSection briefing={state.briefing} />
              ) : (
                <OverviewSection briefing={state.briefing} />
              )}

              <AskPanel briefing={state.briefing} />
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
