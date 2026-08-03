import { SearchX, AlertTriangle, RotateCw } from "lucide-react"
import { Button } from "@/components/ui/Button"

export function LoadingState({ company }: { company: string }) {
  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6 flex items-center gap-3">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-muted border-t-primary" />
        <p className="text-sm text-muted-foreground">
          Gathering recent news and preparing a briefing for{" "}
          <span className="font-medium text-foreground">{company}</span>…
        </p>
      </div>

      <div className="space-y-4">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="rounded-lg border border-border bg-surface p-5"
          >
            <div className="h-3 w-32 animate-pulse rounded bg-muted" />
            <div className="mt-4 space-y-2">
              <div className="h-3 w-full animate-pulse rounded bg-muted" />
              <div className="h-3 w-5/6 animate-pulse rounded bg-muted" />
              <div className="h-3 w-2/3 animate-pulse rounded bg-muted" />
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
}: {
  company: string
  onNewSearch: () => void
}) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-16 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
        <SearchX className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
      </div>
      <h2 className="text-lg font-semibold text-foreground">No recent news found</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground text-pretty">
        We couldn&apos;t find recent coverage for{" "}
        <span className="font-medium text-foreground">{company}</span> in the
        selected period. Try a different company name or widen the news period.
      </p>
      <Button className="mt-5" onClick={onNewSearch}>
        Try another company
      </Button>
    </div>
  )
}

export function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-16 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-warning/10">
        <AlertTriangle className="h-6 w-6 text-warning" aria-hidden="true" />
      </div>
      <h2 className="text-lg font-semibold text-foreground">
        Something went wrong
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground text-pretty">
        We couldn&apos;t retrieve the news feed for this company. This is usually
        temporary — please try again.
      </p>
      <Button className="mt-5" onClick={onRetry}>
        <RotateCw className="h-4 w-4" aria-hidden="true" />
        Retry
      </Button>
    </div>
  )
}
