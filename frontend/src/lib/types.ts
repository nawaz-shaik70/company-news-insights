export type NewsPeriod = 7 | 30 | 90

export type SourceRef = {
  /** id of the article that supports a claim */
  articleId: string
  /** short label shown in the citation chip, e.g. "Business Daily" */
  label: string
}

export type Article = {
  id: string
  title: string
  source: string
  publishedAt: string // ISO date
  relativeTime: string // e.g. "2 hours ago"
  summary: string
  relevance?: "High" | "Medium" | "Low"
  category?:
    | "Financials"
    | "Products"
    | "Partnerships"
    | "Leadership"
    | "General"
  image?: string
  url: string
  /** whether publisher provided full text */
  fullTextAvailable: boolean
}

export type NewsApiArticle = {
  title: string
  description: string | null
  source: string
  author: string | null
  url: string
  published_at: string
}

export type CompanyNewsResponse = {
  company: string
  article_count: number
  articles: NewsApiArticle[]
}

export type Insight = {
  id: string
  title: string
  body: string
  /** distinguishes reported facts from AI interpretation */
  kind: "Reported fact" | "AI inference"
  sources: SourceRef[]
}

export type Development = {
  id: string
  title: string
  detail: string
  sources: SourceRef[]
}

export type Recommendation = {
  id: string
  text: string
  sources?: SourceRef[]
}

export type Briefing = {
  company: string
  period: NewsPeriod
  generatedAt: string
  articleCount: number

  overview: {
    executiveSummary: string
    topDevelopments: Development[]
    whyItMatters: string[]
    risks: string[]
    prepActions: string[]
    discussionQuestions: string[]
  }

  articles: Article[]

  insights: {
    executiveSummary: string
    keyDevelopments: Insight[]
    implications: Insight[]
    risks: Insight[]
  }

  recommendations: {
    dueDiligence: Recommendation[]
    discussionAreas: Recommendation[]
    clientQuestions: string[]
    signalsToMonitor: Recommendation[]
  }
}

export type BriefingState =
  | { status: "loading" }
  | { status: "success"; briefing: Briefing }
  | { status: "empty" }
  | { status: "error" }
