# Company News Insights

FastAPI and React TypeScript application for source-grounded company briefings.

The application contains health and company-news APIs, Gemini-powered briefing
and follow-up endpoints, and a React frontend.

## Prerequisites

- Python 3.11 or newer
- Node.js 20 or newer
- npm

## Backend setup

Create a virtual environment and install the backend with its development dependencies:

```bash
python3 -m venv backend/.venv
backend/.venv/bin/python -m pip install -e 'backend[dev]'
```

Create your local environment file:

```bash
cp backend/.env.example backend/.env
```

Start the API from the repository root:

```bash
backend/.venv/bin/python -m uvicorn app.main:app --reload --app-dir backend
```

The health endpoint will be available at `http://localhost:8000/api/health`.

The company news endpoint accepts a company name, a lookback period from 1 to 30 days, and a result limit from 1 to 50:

```text
GET http://localhost:8000/api/news?company=Bain%20%26%20Company&days=30&limit=10
```

Company news is collected from Google News RSS, plus NewsAPI when
`NEWS_API_KEY` is configured. Provider failures are isolated when
another provider returns usable coverage. The backend normalizes, filters,
deduplicates, scores, and diversifies the combined results before retaining the
strongest articles.

Google News RSS links are preserved as returned by the feed. The backend does
not perform an additional redirect-resolution request, avoiding extra latency
and a second outbound request per article.

The briefing endpoint accepts a company name and uses the latest 30 days of available article evidence:

```text
POST http://localhost:8000/api/briefings
Content-Type: application/json

{"company": "Microsoft"}
```

Configure Gemini with the variables documented in `backend/.env.example`.
Gemini is called only after the backend has retained usable company coverage.

The briefing response includes `providers_used`, listing only providers that
contributed retained articles. Each returned article also includes its
`provider`; internal relevance scores are not exposed.

Run the backend tests:

```bash
backend/.venv/bin/python -m pytest backend/tests
```

## Frontend setup

Install the frontend dependencies:

```bash
npm install --prefix frontend
```

Start the Vite development server:

```bash
npm --prefix frontend run dev
```

The frontend will be available at `http://localhost:5173`.

Create a production build:

```bash
npm --prefix frontend run build
```

## Docker

Docker Compose builds the FastAPI backend and a production frontend served by
Nginx. Create a root `.env` file containing your Gemini key; the file is ignored
by Git:

```dotenv
GEMINI_API_KEY=replace-with-your-gemini-key
NEWS_API_KEY=replace-with-your-newsapi-key
```

`NEWS_API_KEY` is optional. Start both services from the repository root:

```bash
docker compose up --build
```

The frontend is available at `http://localhost:5173`, the backend health check
at `http://localhost:8000/api/health`, and Swagger UI at
`http://localhost:8000/docs`.

Stop and remove the containers with:

```bash
docker compose down
```
