import { useState, type FormEvent } from "react"
import { ArrowLeft, Search } from "lucide-react"
import { Button } from "@/components/ui/Button"
import { Badge } from "@/components/ui/Badge"
import { cn, formatCompanyName } from "@/lib/utils"
import type { BriefingStatus, NewsApiArticle } from "@/lib/types"

type ArticleProvider = NewsApiArticle["provider"]

export function WorkspaceHeader({
  company,
  period,
  articleCount,
  providersUsed,
  onBack,
  onSearch,
  showMeta,
  briefingStatus,
  isLoading,
}: {
  company: string
  period: number
  articleCount: number
  providersUsed: ArticleProvider[]
  onBack: () => void
  onSearch: (company: string) => void
  showMeta: boolean
  briefingStatus?: BriefingStatus
  isLoading: boolean
}) {
  const [value, setValue] = useState("")
  const [open, setOpen] = useState(false)

  function submit(e: FormEvent) {
    e.preventDefault()
    // IME composition can fire Enter before the user has finished the company name.
    if (
      e.nativeEvent &&
      (e.nativeEvent as unknown as { isComposing?: boolean }).isComposing
    ) {
      return
    }
    const normalizedValue = value.trim()
    if (
      !normalizedValue ||
      (isLoading && normalizedValue.toLowerCase() === company.toLowerCase())
    ) {
      return
    }
    onSearch(normalizedValue)
    setValue("")
    setOpen(false)
  }

  return (
    <header className="border-b border-border bg-surface">
      <div className="flex items-center justify-between gap-4 px-6 py-4">
        <div className="flex min-w-0 items-center gap-3">
          <Button variant="ghost" size="sm" onClick={onBack} aria-label="Back to search">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </Button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-base font-semibold text-foreground">
                {formatCompanyName(company)}
              </h1>
              {showMeta ? (
                <Badge
                  tone={briefingStatus === "complete" ? "primary" : "warning"}
                >
                  {briefingStatus === "complete"
                    ? "Company briefing"
                    : briefingStatus === "limited_evidence"
                      ? "Limited evidence"
                      : "Insufficient evidence"}
                </Badge>
              ) : null}
            </div>
            {showMeta ? (
              <div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Last {period} days · {articleCount} articles
                </p>
                {providersUsed.length > 0 ? (
                  <div
                    className="mt-1 flex flex-wrap items-center gap-1.5"
                    aria-label="News providers"
                  >
                    {providersUsed.map((provider) => (
                      <Badge key={provider} tone="success">
                        {provider}
                      </Badge>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : (
              <p className="mt-0.5 text-xs text-muted-foreground">
                Preparing briefing
              </p>
            )}
          </div>
        </div>

        <div className="shrink-0">
          {open ? (
            <form onSubmit={submit} className="flex items-center gap-2">
              <input
                autoFocus
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder="Enter another company"
                className={cn(
                  "h-9 w-56 rounded-md border border-input bg-background px-3 text-sm text-foreground",
                  "placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring",
                )}
              />
              <Button
                type="submit"
                size="sm"
                disabled={
                  !value.trim() ||
                  (isLoading &&
                    value.trim().toLowerCase() === company.toLowerCase())
                }
              >
                Search
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
            </form>
          ) : (
            <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
              <Search className="h-4 w-4" aria-hidden="true" />
              New company
            </Button>
          )}
        </div>
      </div>
    </header>
  )
}
