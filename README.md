# Health Tracker

A personal and family health tracking dashboard focused on longevity and preventive medicine. Track biomarker readings over time, upload lab reports for AI-powered extraction, and monitor your health journey with an interactive timeline.

## Features

- **Biomarker tracking** -- log readings over time with trend sparklines and optimal/suboptimal classification across categories like heart health, metabolic health, liver, kidney, thyroid, iron, and more
- **AI-powered lab report extraction** -- upload PDF lab reports or paste text and let OpenAI extract biomarker values automatically
- **AI health summaries** -- generate an AI overview of your biomarker profile with per-biomarker assessments and recommendations
- **Medical timeline** -- chronological history of doctor visits, surgeries, medications, lab reports, and imaging
- **Document management** -- store and organise lab reports, medical documents, and DICOM imaging files
- **Family sharing** -- household model with admin-managed access and row-level security so family members can share data
- **Retest scheduling** -- automatic retest recommendations based on biomarker intervals and urgency
- **Health data connectors** -- OAuth-based linking to external health data providers

## Tech stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 16 (App Router) |
| Language | TypeScript 5 |
| UI | React 19, Tailwind CSS 4, Radix UI |
| Charts | Visx, D3.js |
| Database | Supabase (PostgreSQL) |
| Auth | Supabase Auth (email/password + Google OAuth) |
| Storage | Supabase Storage |
| AI | OpenAI API |
| Hosting | Cloudflare Workers via [@opennextjs/cloudflare](https://opennext.js.org/cloudflare) |
| Testing | Vitest, Testing Library |
| Medical imaging | DWV (DICOM viewer) |

## Live site

**[biomarkerhistory.com](https://biomarkerhistory.com)**

## Getting started

### Prerequisites

- [Node.js](https://nodejs.org/) 20+
- [pnpm](https://pnpm.io/)
- A [Supabase](https://supabase.com/) project
- An [OpenAI](https://platform.openai.com/) API key

### 1. Install dependencies

```bash
pnpm install
```

### 2. Configure environment variables

```bash
cp .env.local.example .env.local
```

Edit `.env.local` with your credentials:

| Variable | Required | Description |
|----------|----------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Your Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes | Supabase publishable (anon) key |
| `SUPABASE_SECRET_KEY` | No | Supabase service role key for admin operations |
| `OPENAI_API_KEY` | Yes | OpenAI API key for extraction and summaries |
| `OPENAI_EXTRACTION_MODEL` | No | Model for PDF extraction (default: `gpt-5-mini`) |
| `OPENAI_ASSESSMENT_MODEL` | No | Model for biomarker assessments (default: `gpt-5-mini`) |
| `OPENAI_INTAKE_MODEL` | No | Model for timeline intake (default: `gpt-5-mini`) |

### 3. Set up Supabase

```bash
# Log in and link to your remote project
pnpm dlx supabase login
pnpm dlx supabase link --project-ref <your-project-ref>

# Apply database migrations
pnpm dlx supabase db push

# Verify everything is wired up
pnpm supabase:doctor
```

See [SUPABASE_SETUP.md](./SUPABASE_SETUP.md) for a more detailed setup guide.

### 4. Run the development server

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) to view the app.

## Deployment

The app is deployed to [Cloudflare Workers](https://workers.cloudflare.com/) using the [@opennextjs/cloudflare](https://opennext.js.org/cloudflare) adapter, which converts the Next.js output into a format compatible with the Workers runtime.

### Deploy

```bash
pnpm deploy
```

This runs `opennextjs-cloudflare build` (which invokes `next build` internally) and then deploys to Cloudflare Workers. The custom domain `biomarkerhistory.com` is configured in `wrangler.jsonc`.

### Preview locally in Workers runtime

```bash
pnpm preview
```

### Configuration

- `wrangler.jsonc` -- Cloudflare Workers config (custom domain, compatibility flags, bindings)
- `open-next.config.ts` -- OpenNext adapter config
- `.dev.vars` -- local dev environment overrides for Workers
- `public/_headers` -- static asset cache headers

Environment variables (Supabase, OpenAI) need to be set as secrets on the Worker:

```bash
npx wrangler secret put NEXT_PUBLIC_SUPABASE_URL
npx wrangler secret put NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
npx wrangler secret put SUPABASE_SECRET_KEY
npx wrangler secret put OPENAI_API_KEY
```

## Scripts

| Command | Description |
|---------|-------------|
| `pnpm dev` | Start the Next.js dev server |
| `pnpm build` | Build for production |
| `pnpm start` | Start the production server |
| `pnpm deploy` | Build and deploy to Cloudflare Workers |
| `pnpm preview` | Build and preview in Workers runtime locally |
| `pnpm lint` | Run ESLint |
| `pnpm test` | Run tests in watch mode |
| `pnpm test:run` | Run tests once |
| `pnpm supabase:start` | Start local Supabase |
| `pnpm supabase:stop` | Stop local Supabase |
| `pnpm supabase:status` | Check local Supabase status |
| `pnpm supabase:doctor` | Verify Supabase setup |

## Project structure

```
src/
├── app/
│   ├── (app)/              # Protected routes
│   │   ├── biomarkers/     # Biomarker listing and detail pages
│   │   ├── timeline/       # Medical timeline
│   │   ├── upload/         # Document upload
│   │   ├── documents/      # Document management
│   │   ├── ai-summary/     # AI health summary
│   │   └── details/        # Profile, medications, surgeries
│   ├── (auth)/             # Login and signup
│   └── api/                # API routes
├── components/
│   ├── ui/                 # Reusable UI primitives
│   └── timeline/           # Timeline components
└── lib/
    ├── supabase/           # Supabase client and server helpers
    ├── connectors/         # Health data connector adapters
    ├── queries.ts          # Database query functions
    ├── types.ts            # TypeScript type definitions
    ├── classification.ts   # Biomarker classification logic
    └── openai-*.ts         # OpenAI integration modules

supabase/
├── migrations/             # Database migrations
├── config.toml             # Local Supabase config
└── seed.sql                # Seed data
```
