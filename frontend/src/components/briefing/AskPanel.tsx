import { useEffect, useRef, useState, type FormEvent } from "react"
import {
  AlertCircle,
  CornerDownLeft,
  LoaderCircle,
  MessageSquare,
  RotateCw,
} from "lucide-react"
import { Button } from "@/components/ui/Button"
import { SourceChips } from "@/components/SourceChips"
import { askBriefing } from "@/lib/briefings-api"
import type {
  BriefingContent,
  FollowUpRequest,
  FollowUpTurn,
  NewsApiArticle,
} from "@/lib/types"
import { cn } from "@/lib/utils"

type RequestState =
  | { phase: "idle" }
  | { phase: "loading"; question: string }
  | { phase: "error"; question: string; message: string }

export function AskPanel({
  company,
  articles,
  briefing,
}: {
  company: string
  articles: NewsApiArticle[]
  briefing: BriefingContent
}) {
  const [question, setQuestion] = useState("")
  const [turns, setTurns] = useState<FollowUpTurn[]>([])
  const [requestState, setRequestState] = useState<RequestState>({ phase: "idle" })
  // Sequence IDs stop an older response from overwriting a newer question.
  const requestSequence = useRef(0)
  const controllerRef = useRef<AbortController | null>(null)
  const inFlight = useRef(false)

  useEffect(() => {
    return () => {
      requestSequence.current += 1
      controllerRef.current?.abort()
    }
  }, [])

  async function ask(trimmedQuestion: string, history: FollowUpTurn[]) {
    if (!trimmedQuestion || inFlight.current) return

    inFlight.current = true
    const requestId = ++requestSequence.current
    const controller = new AbortController()
    controllerRef.current = controller
    setRequestState({ phase: "loading", question: trimmedQuestion })

    const request: FollowUpRequest = {
      company,
      question: trimmedQuestion,
      articles: articles.map(
        ({ title, description, source, url }) => ({
          title,
          description,
          source,
          url,
        }),
      ),
      briefing,
      // Keep enough context for follow-ups without growing the prompt forever.
      history: history.slice(-6),
    }

    try {
      const response = await askBriefing(request, controller.signal)
      if (controller.signal.aborted || requestId !== requestSequence.current) return

      setTurns((current) => [
        ...current,
        { question: trimmedQuestion, answer: response.answer },
      ])
      setQuestion("")
      setRequestState({ phase: "idle" })
    } catch (error) {
      if (
        controller.signal.aborted ||
        requestId !== requestSequence.current ||
        (error instanceof DOMException && error.name === "AbortError")
      ) {
        return
      }
      setRequestState({
        phase: "error",
        question: trimmedQuestion,
        message:
          error instanceof Error
            ? error.message
            : "Unable to answer this question right now.",
      })
    } finally {
      if (requestId === requestSequence.current) {
        inFlight.current = false
        controllerRef.current = null
      }
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (
      event.nativeEvent &&
      (event.nativeEvent as unknown as { isComposing?: boolean }).isComposing
    ) {
      return
    }
    submitQuestion(question)
  }

  function submitQuestion(value: string) {
    if (inFlight.current) return
    const trimmed = value.trim()
    if (!trimmed) return
    setQuestion(trimmed)
    void ask(trimmed, turns)
  }

  const isLoading = requestState.phase === "loading"

  return (
    <section
      aria-label="Ask AI about this briefing"
      className="mb-8 mt-8 rounded-lg border border-dashed border-foreground/45 bg-muted/40"
    >
      <div className="flex items-center gap-2 px-5 pt-5">
        <MessageSquare className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
        <h2 className="text-sm font-semibold text-foreground">
          Ask AI about this briefing
        </h2>
      </div>

      {turns.length > 0 ? (
        <div
          className="mt-5 space-y-4 px-5 pb-20"
          aria-label="Follow-up conversation"
        >
          {turns.map((turn, index) => (
            <article key={`${index}-${turn.question}`} className="space-y-2">
              <p className="text-sm font-medium text-foreground">{turn.question}</p>
              <div className="rounded-md border border-border bg-surface p-4">
                <p className="text-sm leading-relaxed text-foreground text-pretty">
                  {turn.answer.text}
                </p>
                <SourceChips sources={turn.answer.sources} className="mt-3" />
              </div>
            </article>
          ))}
        </div>
      ) : null}

      {requestState.phase === "loading" ? (
        <div
          className="mx-5 mt-4 flex items-center gap-2 rounded-md border border-border bg-surface p-4 text-sm text-muted-foreground"
          role="status"
        >
          <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
          Preparing an answer to “{requestState.question}”…
        </div>
      ) : null}

      {requestState.phase === "error" ? (
        <div className="mx-5 mt-4 flex items-start justify-between gap-3 rounded-md border border-border bg-surface p-4 text-sm text-muted-foreground">
          <div className="flex items-start gap-2">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-warning"
              aria-hidden="true"
            />
            <div>
              <p className="font-medium text-foreground">
                Couldn&apos;t answer “{requestState.question}”
              </p>
              <p className="mt-1">{requestState.message}</p>
            </div>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => void ask(requestState.question, turns)}
          >
            <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </Button>
        </div>
      ) : null}

      <div
        className="sticky bottom-0 z-10 mt-5 border-t border-border bg-surface px-5 pb-8 pt-4 shadow-[0_-6px_16px_-14px_rgba(15,23,42,0.45)]"
        data-testid="follow-up-composer"
      >
        <form onSubmit={submit} className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <input
              value={question}
              onChange={(event) => {
                setQuestion(event.target.value)
                if (requestState.phase === "error") {
                  setRequestState({ phase: "idle" })
                }
              }}
              maxLength={500}
              disabled={isLoading}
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
          <Button
            type="submit"
            variant="secondary"
            size="md"
            disabled={isLoading || !question.trim()}
          >
            {isLoading ? "Asking…" : "Ask"}
          </Button>
        </form>
      </div>
    </section>
  )
}
