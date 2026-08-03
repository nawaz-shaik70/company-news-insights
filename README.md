# Bain News Insights

Initial full-stack scaffold for a FastAPI backend and React TypeScript frontend.

The current version contains a health-check API, NewsAPI-based company news retrieval, a Gemini-powered briefing endpoint, and a React frontend.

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

Configure the NewsAPI integration in `backend/.env` using the variables documented in `backend/.env.example`. The API returns an empty `articles` list when NewsAPI has no relevant results.

The briefing endpoint accepts a company name and uses the latest 30 days of available article evidence:

```text
POST http://localhost:8000/api/briefings
Content-Type: application/json

{"company": "Microsoft"}
```

Configure Gemini with the variables documented in `backend/.env.example`. Empty or unusable evidence returns an `insufficient_evidence` response without calling Gemini.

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

## Future setup placeholders

- Deployment instructions: not defined
