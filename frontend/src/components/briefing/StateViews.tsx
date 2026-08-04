import { useEffect, useState } from "react"
import { SearchX, AlertTriangle, RotateCw, Sparkles } from "lucide-react"
import { Button } from "@/components/ui/Button"
import { cn, formatCompanyName } from "@/lib/utils"

const LOADING_MESSAGES = [
  "Finding recent company news…",
  "Evaluating the most relevant developments…",
  "Analyzing business implications…",
  "Preparing insights and recommendations…",
  "Validating source citations…",
] as const

const LOADING_MESSAGE_INTERVAL_MS = 1800

// Respect the OS setting before starting rotating text or pulse animations.
function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  )
}

export function LoadingState({ company }: { company: string }) {
  const [messageIndex, setMessageIndex] = useState(0)
  const [reducedMotion] = useState(prefersReducedMotion)

  useEffect(() => {
    if (reducedMotion) return

    const timer = window.setInterval(() => {
      setMessageIndex((current) => (current + 1) % LOADING_MESSAGES.length)
    }, LOADING_MESSAGE_INTERVAL_MS)

    return () => window.clearInterval(timer)
  }, [reducedMotion])

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-7 flex items-center gap-3">
        <div className="flex h-[6.25rem] w-[6.25rem] shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
          <Sparkles
            className={cn(
              "h-[3.125rem] w-[3.125rem]",
              !reducedMotion && "animate-pulse",
            )}
            data-testid="loading-ai-icon"
            data-reduced-motion={reducedMotion ? "true" : "false"}
            aria-hidden="true"
          />
        </div>
        <div>
          <h2 className="text-base font-semibold text-foreground">
            Preparing the company briefing
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            <span aria-live="polite">{LOADING_MESSAGES[messageIndex]}</span>
            <span className="sr-only"> for {formatCompanyName(company)}</span>
          </p>
        </div>
      </div>

      <div className="space-y-4">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="rounded-lg border border-border bg-surface p-5"
          >
            <div
              className={cn(
                "h-3 w-32 rounded bg-muted",
                !reducedMotion && "animate-pulse",
              )}
            />
            <div className="mt-4 space-y-2">
              {["w-full", "w-5/6", "w-2/3"].map((width) => (
                <div
                  key={width}
                  className={cn(
                    "h-3 rounded bg-muted",
                    width,
                    !reducedMotion && "animate-pulse",
                  )}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function EmptyState({
  company,
  onNewSearch,
  hasArticles = false,
  onViewNews,
}: {
  company: string
  onNewSearch: () => void
  hasArticles?: boolean
  onViewNews?: () => void
}) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-16 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
        <SearchX className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
      </div>
      <h2 className="text-lg font-semibold text-foreground">
        Insufficient evidence for a briefing
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground text-pretty">
        We couldn&apos;t find enough usable recent coverage for{" "}
        <span className="font-medium text-foreground">
          {formatCompanyName(company)}
        </span>{" "}
        to create
        a source-grounded briefing.
      </p>
      <div className="mt-5 flex gap-2">
        {hasArticles && onViewNews ? (
          <Button variant="secondary" onClick={onViewNews}>
            View available news
          </Button>
        ) : null}
        <Button onClick={onNewSearch}>Try another company</Button>
      </div>
    </div>
  )
}

export function ErrorState({
  onRetry,
  message,
}: {
  onRetry: () => void
  message?: string
}) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-16 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-warning/10">
        <AlertTriangle className="h-6 w-6 text-warning" aria-hidden="true" />
      </div>
      <h2 className="text-lg font-semibold text-foreground">
        Something went wrong
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground text-pretty">
        {message ||
          "We couldn't generate this briefing. This is usually temporary — please try again."}
      </p>
      <Button className="mt-5" onClick={onRetry}>
        <RotateCw className="h-4 w-4" aria-hidden="true" />
        Retry
      </Button>
    </div>
  )
}
