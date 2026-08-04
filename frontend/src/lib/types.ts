// Article is the UI-friendly shape; NewsApiArticle mirrors the backend response.
export type Article = {
  id: string
  title: string
  source: string
  publishedAt: string // ISO date
  relativeTime: string // e.g. "2 hours ago"
  summary: string
  url: string
}

export type NewsApiArticle = {
  title: string
  description: string | null
  source: string
  url: string
  published_at: string
  provider: "NewsAPI" | "Google News RSS"
}

export type BriefingStatus =
  | "complete"
  | "limited_evidence"
  | "insufficient_evidence"

export type SourceReference = {
  title: string
  source: string
  url: string
}

export type CitedNarrative = {
  text: string
  sources: SourceReference[]
}

export type BriefingFinding = {
  title: string
  detail: string
  sources: SourceReference[]
}

export type BriefingRecommendation = {
  action: string
  rationale: string
  sources: SourceReference[]
}

export type BriefingContent = {
  executive_summary: CitedNarrative | null
  key_developments: BriefingFinding[]
  risks_and_uncertainties: BriefingFinding[]
  insights: BriefingFinding[]
  recommendations: BriefingRecommendation[]
}

export type BriefingResponse = {
  company: string
  status: BriefingStatus
  article_count: number
  providers_used: Array<"NewsAPI" | "Google News RSS">
  articles: NewsApiArticle[]
  briefing: BriefingContent | null
}

export type FollowUpArticle = {
  title: string
  description: string | null
  source: string
  url: string
}

export type FollowUpAnswer = {
  text: string
  sources: SourceReference[]
}

export type FollowUpTurn = {
  question: string
  answer: FollowUpAnswer
}

export type FollowUpRequest = {
  company: string
  question: string
  articles: FollowUpArticle[]
  briefing: BriefingContent | null
  history: FollowUpTurn[]
}

export type FollowUpResponse = {
  answer: FollowUpAnswer
}
