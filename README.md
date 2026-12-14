# CompanyIQ – Autonomous Company Research & Qualification Agent

CompanyIQ is a full-stack MERN enterprise AI application built for sales teams, business development executives, recruiters, and B2B professionals. It autonomously researches companies using live web search, extracts accessible public content, classifies B2B/B2C business models with cited evidence, identifies competitors and publicly listed decision-makers, prepares tailored sales meeting briefs, and enforces a strict citation & hallucination guard.

---

## Architecture & Workflow

```text
Company Input (Single or 5-Row CSV)
      ↓
Official Website & Domain Discovery (Tavily / SerpAPI)
      ↓
Public Page Content Extraction (Axios + Cheerio, login-walls skipped)
      ↓
Evidence Pool Assembly ([S1], [S2], ...)
      ↓
AI Structured Analysis & Meeting Prep (OpenAI JSON Mode / Honest Evidence Fallback)
      ↓
Citation Validation & Hallucination Guard (Verified / Inferred / Not Found)
      ↓
MongoDB Persistence (ResearchReport, ResearchBatch, WhatsAppMessage)
      ↓
Exports (PDFKit, CSV via json2csv, JSON) & Meta WhatsApp Cloud API / Simulator
```

### Project Structure

```text
companyiq/
├── client/                     # React 18 + Vite + Tailwind CSS + Recharts
│   └── src/
│       ├── components/         # ConfidenceBadge, CitationLink, ProtectedRoute, ErrorBoundary
│       ├── context/            # AuthContext (JWT session state)
│       ├── layouts/            # DashboardLayout (Navy sidebar + responsive drawer)
│       ├── pages/              # All 10 SaaS views
│       ├── services/           # Axios client & modular API wrappers
│       └── utils/              # Blob download & date formatting helpers
└── server/                     # Node.js + Express ES Modules REST API
    ├── config/                 # Environment loader & Mongoose connection
    ├── controllers/            # Auth, Research, Company, Export, WhatsApp, Dashboard
    ├── middleware/             # JWT auth, Multer CSV upload, error handler
    ├── models/                 # User, ResearchReport, ResearchBatch, WhatsAppMessage
    ├── routes/                 # Modular Express routers
    ├── services/
    │   ├── search/             # webSearchService.js, pageExtractorService.js
    │   ├── ai/                 # aiAnalysisService.js
    │   ├── research/           # researchOrchestrator.js, citationValidator.js, batchService.js
    │   ├── export/             # pdfExportService.js, csvExportService.js, jsonExportService.js
    │   └── whatsapp/           # whatsappService.js (Cloud API + Webhook + Simulator)
    └── tests/                  # Node test runner suite covering all 16 scenarios
```

---

## Environment Variables

### Server (`server/.env.example`)
Copy `server/.env.example` to `server/.env` and configure:

- `PORT`: API server port (default `5000`)
- `CLIENT_URL`: Allowed CORS origin (default `http://localhost:5173`)
- `MONGODB_URI`: MongoDB Atlas or local MongoDB connection string
- `JWT_SECRET`: Strong random secret for signing JWT tokens
- `JWT_EXPIRES_IN`: Token lifetime (e.g. `7d`)
- `OPENAI_API_KEY`: OpenAI API key for structured intelligence synthesis
- `OPENAI_MODEL`: OpenAI model (default `gpt-4o-mini`)
- `TAVILY_API_KEY`: Tavily Search API key (primary live web search)
- `SERPAPI_API_KEY`: SerpAPI key (optional search fallback)
- `WHATSAPP_ACCESS_TOKEN`: Meta WhatsApp Cloud API bearer token (optional; Simulator used if unset)
- `WHATSAPP_PHONE_NUMBER_ID`: Meta WhatsApp Cloud API phone number ID (optional)
- `WHATSAPP_VERIFY_TOKEN`: Webhook verification challenge token
- `WHATSAPP_APP_SECRET`: Meta app secret for `x-hub-signature-256` verification
- `PUBLIC_APP_URL`: Frontend base URL included in WhatsApp report links

> **Demo / Fallback Disclosure**: If `TAVILY_API_KEY`, `SERPAPI_API_KEY`, `OPENAI_API_KEY`, or `WHATSAPP_ACCESS_TOKEN` are omitted, CompanyIQ automatically runs in a clearly labeled **Demo / Simulator Mode** without fabricating company facts, citations, employee names, or WhatsApp deliveries.

### Client (`client/.env.example`)
- `VITE_API_BASE_URL`: Backend API URL (default `http://localhost:5000/api`)
- `VITE_APP_NAME`: `CompanyIQ`

---

## Installation & Local Development

### 1. Backend Setup
```bash
cd companyiq/server
npm install
cp .env.example .env
# Edit .env with your MongoDB URI, JWT_SECRET, and optional API keys
npm run dev
```

### 2. Frontend Setup
```bash
cd companyiq/client
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## API Documentation

### Authentication
- `POST /api/auth/register` — Register user and return JWT
- `POST /api/auth/login` — Authenticate user and return JWT
- `GET /api/auth/me` — Get current authenticated user
- `PUT /api/auth/profile` — Update user profile & WhatsApp opt-in

### Research & Batch Processing
- `POST /api/research/single` — Start autonomous research for one company
- `POST /api/research/batch` — Upload CSV (`file`) with up to 5 companies (`company_name,website_url,industry`)
- `GET /api/research/batches` — List user's batch jobs
- `GET /api/research/batch/:batchId` — Get batch progress & per-company statuses
- `POST /api/research/batch/:batchId/retry/:itemId` — Retry a failed batch item
- `GET /api/research/batch/:batchId/export/csv` — Export combined batch results CSV
- `GET /api/research/history` — Search (`?search=`), filter (`?classification=`), and sort (`?sort=asc|desc`) reports
- `GET /api/research/:id` — Retrieve full structured research report
- `DELETE /api/research/:id` — Delete a report
- `POST /api/research/:id/rerun` — Re-run research for an existing report

### Company Views
- `GET /api/companies/:id` — Retrieve company profile & evidence
- `GET /api/companies/:id/competitors` — Retrieve identified competitors

### Exports
- `GET /api/export/:id/pdf` — Download formatted PDF intelligence report
- `GET /api/export/:id/csv` — Download structured CSV summary
- `GET /api/export/:id/json` — Download full JSON report with sources & confidence labels

### WhatsApp Cloud API & Simulator
- `GET /api/whatsapp/status` — Check Cloud API vs Simulator mode
- `GET /api/whatsapp/messages` — List user's WhatsApp message history
- `GET /api/whatsapp/preview/:reportId` — Preview formatted WhatsApp brief
- `POST /api/whatsapp/send` — Send research brief via Cloud API or Simulator
- `POST /api/whatsapp/simulator/message` — Simulate incoming WhatsApp company query and trigger real research
- `GET /api/whatsapp/webhook` — Meta webhook verification endpoint
- `POST /api/whatsapp/webhook` — Meta incoming webhook receiver

### Dashboard
- `GET /api/dashboard/stats` — MongoDB aggregations for KPI cards and Recharts graphs
- `GET /api/dashboard/recent` — Latest reports and recent activity feed
- `GET /api/dashboard/integrations` — Backend integration status diagnostics

---

## Testing

Run the automated backend integration & agent verification suite (requires MongoDB running locally or `MONGODB_URI` configured):

```bash
cd companyiq/server
npm test
```

Build and verify the frontend production bundle:

```bash
cd companyiq/client
npm run build
```

---

## Deployment Notes

1. **Backend**: Deploy `companyiq/server` to Render, Railway, or AWS ECS/EC2 with Node 20+, set all environment variables (`MONGODB_URI` pointing to MongoDB Atlas, `CLIENT_URL` pointing to your deployed frontend, and API keys), and run `npm start`.
2. **Frontend**: Build `companyiq/client` via `npm run build` and deploy `dist/` to Vercel or Netlify with `VITE_API_BASE_URL` pointing to your deployed API URL.
3. **Meta WhatsApp Webhook**: Point Meta Developer Console Webhook URL to `https://<your-api-domain>/api/whatsapp/webhook` using `WHATSAPP_VERIFY_TOKEN` and `WHATSAPP_APP_SECRET`.
