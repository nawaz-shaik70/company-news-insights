import { useEffect, useMemo, useState } from "react"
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
import type { BriefingState, NewsPeriod } from "@/lib/types"
import { cn } from "@/lib/utils"

/**
 * Demo state override. Since there is no backend, the "company" name is used to
 * trigger the various realistic mock states so reviewers can see each one:
 *   - "empty"  -> no-results state
 *   - "error"  -> API error state
 *   - anything else -> successful briefing
 */
function resolveOutcome(company: string): "success" | "empty" | "error" {
  const c = company.trim().toLowerCase()
  if (c === "empty" || c === "no results") return "empty"
  if (c === "error" || c === "fail") return "error"
  return "success"
}

export default function BriefingPage() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()

  const company = params.get("company") || "Northwind Materials"
  const period = (Number(params.get("period")) || 30) as NewsPeriod

  const [active, setActive] = useState<SectionId>("overview")
  const [state, setState] = useState<BriefingState>({ status: "loading" })

  const outcome = useMemo(() => resolveOutcome(company), [company])

  useEffect(() => {
    let cancelled = false
    setState({ status: "loading" })
    setActive("overview")

    const timer = setTimeout(() => {
      if (cancelled) return
      if (outcome === "empty") {
        setState({ status: "empty" })
      } else if (outcome === "error") {
        setState({ status: "error" })
      } else {
        setState({
          status: "success",
          briefing: buildMockBriefing(company, period),
        })
      }
    }, 1100)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [company, period, outcome])

  function handleSearch(newCompany: string) {
    setParams({ company: newCompany, period: String(period) })
  }

  function retry() {
    // Re-trigger the effect by nudging the params.
    setParams({ company, period: String(period) })
    setState({ status: "loading" })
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
            state.status === "success" ? state.briefing.articleCount : 0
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
                <NewsSection briefing={state.briefing} />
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
