import { useState, type FormEvent } from "react"
import { MessageSquare, CornerDownLeft, AlertCircle } from "lucide-react"
import { Button } from "@/components/ui/Button"
import { SourceChips } from "@/components/SourceChips"
import { cn } from "@/lib/utils"
import { mockAnswer } from "@/lib/mock-data"
import type { Briefing, SourceRef } from "@/lib/types"

const genericPrompts = [
  "What are the biggest risks?",
  "What remains uncertain?",
  "Which sources support the main insight?",
]

type Result =
  | { kind: "answer"; text: string; sources: SourceRef[] }
  | { kind: "insufficient" }
  | null

export function AskPanel({ briefing }: { briefing: Briefing }) {
  const [question, setQuestion] = useState("")
  const [result, setResult] = useState<Result>(null)
  const [asked, setAsked] = useState<string>("")

  function ask(q: string) {
    const trimmed = q.trim()
    if (!trimmed) return
    setAsked(trimmed)
    const res = mockAnswer(trimmed, briefing)
    if (res) {
      setResult({ kind: "answer", text: res.answer, sources: res.sources })
    } else {
      setResult({ kind: "insufficient" })
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    if (
      e.nativeEvent &&
      (e.nativeEvent as unknown as { isComposing?: boolean }).isComposing
    ) {
      return
    }
    ask(question)
  }

  return (
    <section
      aria-label="Ask about this briefing"
      className="mt-8 rounded-lg border border-dashed border-border bg-muted/40 p-5"
    >
      <div className="flex items-center gap-2">
        <MessageSquare className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
        <h2 className="text-sm font-semibold text-foreground">
          Ask about this briefing
        </h2>
      </div>
      <form onSubmit={submit} className="mt-4 flex items-center gap-2">
        <div className="relative flex-1">
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask a question about this briefing"
            className={cn(
              "h-10 w-full rounded-md border border-input bg-background pl-3 pr-10 text-sm text-foreground",
              "placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring",
            )}
          />
          <CornerDownLeft
            className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
        </div>
        <Button type="submit" variant="secondary" size="md">
          Ask
        </Button>
      </form>

      <div className="mt-3 flex flex-wrap gap-2">
        {genericPrompts.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => {
              setQuestion(q)
              ask(q)
            }}
            className="rounded-full border border-border bg-surface px-3 py-1 text-xs text-muted-foreground transition-colors hover:border-ring/40 hover:text-foreground"
          >
            {q}
          </button>
        ))}
      </div>

      {result ? (
        <div className="mt-4 rounded-md border border-border bg-surface p-4">
          <p className="mb-2 text-xs font-medium text-muted-foreground">
            Asked: <span className="text-foreground">{asked}</span>
          </p>
          {result.kind === "answer" ? (
            <>
              <p className="text-sm leading-relaxed text-foreground text-pretty">
                {result.text}
              </p>
              <SourceChips sources={result.sources} className="mt-3" />
            </>
          ) : (
            <div className="flex items-start gap-2 text-sm text-muted-foreground">
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-warning"
                aria-hidden="true"
              />
              <p className="text-pretty">
                The available evidence in this briefing is insufficient to answer
                that question. Try one of the suggested questions, or open the
                original sources in the News section.
              </p>
            </div>
          )}
        </div>
      ) : null}
    </section>
  )
}
