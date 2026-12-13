# CareerAI — Environment Setup & Security Architecture

This document defines the environment matrix, credentials lifecycle, and secret boundaries for CareerAI.

---

## 1. Environment Ownership Matrix

| Variable / Configuration | Purpose | Location (Development) | Location (Production) | Client-Bundle Exposed? |
| :--- | :--- | :--- | :--- | :--- |
| `VITE_SUPABASE_URL` | Supabase API Gateway URL | `.env.local` / `.env` | Vercel Environment Variables | **Yes** (Client-safe) |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Public client anon key for RLS | `.env.local` / `.env` | Vercel Environment Variables | **Yes** (Client-safe, RLS-enforced) |
| `VITE_SUPABASE_ANON_KEY` | Legacy alias for publishable key | `.env.local` | Vercel Environment Variables | **Yes** (Client-safe, alias only) |
| `GEMINI_API_KEY` | Google AI Studio API Secret | `supabase/functions/.env` | Supabase Dashboard Secrets | ❌ **NEVER** (Server-only) |
| `GEMINI_MODEL` | Flash-class model identifier | `supabase/functions/.env` | Supabase Dashboard Secrets | ❌ (Server-only) |
| `GEMINI_ENABLED` | Feature flag toggle (`true`/`false`) | `supabase/functions/.env` | Supabase Dashboard Secrets | ❌ (Server-only) |
| `AI_ALLOWED_ORIGINS` | Allowed CORS origins | `supabase/functions/.env` | Supabase Dashboard Secrets | ❌ (Server-only) |
| `AI_TIMEOUT_MS` | Server execution timeout (ms) | `supabase/functions/.env` | Supabase Dashboard Secrets | ❌ (Server-only) |
| `AI_MAX_OUTPUT_TOKENS` | Max output tokens per generation | `supabase/functions/.env` | Supabase Dashboard Secrets | ❌ (Server-only) |
| `AI_USER_REQUESTS_PER_MINUTE` | User rate-limiting ceiling | `supabase/functions/.env` | Supabase Dashboard Secrets | ❌ (Server-only) |
| `AI_USER_REQUESTS_PER_DAY` | User daily request ceiling | `supabase/functions/.env` | Supabase Dashboard Secrets | ❌ (Server-only) |
| `AI_PROJECT_REQUESTS_PER_DAY` | Project daily request budget | `supabase/functions/.env` | Supabase Dashboard Secrets | ❌ (Server-only) |

> [!CAUTION]
> **Strict Secret Invariant**: `VITE_GEMINI_API_KEY` must **never** be created or referenced in any Vite/frontend source file. Any AI key in the client bundle exposes personal AI Studio billing to arbitrary users.

---

## 2. Gemini AI Studio & Model Verification

### Model Recommendation: `gemini-2.0-flash`
- **Model Code**: `gemini-2.0-flash`
- **Supported Capabilities**: `generateContent`, Native Structured Outputs (`responseMimeType: "application/json"`), high speed, low latency, and free tier support in Google AI Studio.
- **Alternative**: `gemini-2.5-flash` (hybrid reasoning model with thinking budgets).
- **Hardcoding Avoidance**: The Edge Function reads `GEMINI_MODEL` dynamically from environment variables, defaulting to `gemini-2.0-flash`. It is never hardcoded.

### Obtaining a Gemini API Key
1. Visit [Google AI Studio](https://aistudio.google.com/).
2. Create or select a project.
3. Click **Get API key** -> **Create API key**.
4. Store this key securely. **Do not paste it into git repositories or chat prompts.**

---

## 3. Local Development Setup

### A. Frontend (Vite)
1. Copy `.env.example` to `.env.local`:
   ```powershell
   cp .env.example .env.local
   ```
2. Populate `.env.local` with your Supabase project URL and anon publishable key:
   ```ini
   VITE_SUPABASE_URL=https://<your-project-id>.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=your-publishable-anon-key
   ```
3. Run the development server:
   ```powershell
   npm run dev
   ```
   The application runs at `http://localhost:5173/`. Core deterministic features (diagnostics, roadmaps, scoring, resume composer) work out-of-the-box without AI or Supabase credentials.

### B. Supabase Edge Function (Local Simulation)
1. Copy `supabase/functions/.env.example` to `supabase/functions/.env`:
   ```powershell
   cp supabase/functions/.env.example supabase/functions/.env
   ```
2. In `supabase/functions/.env`:
   ```ini
   GEMINI_API_KEY=your_actual_gemini_api_key_here
   GEMINI_MODEL=gemini-2.0-flash
   GEMINI_ENABLED=true
   AI_ALLOWED_ORIGINS=http://localhost:5173,https://career-ai-trevors.vercel.app
   ```
3. Note: Local Supabase Edge Function emulation requires Docker Desktop:
   ```powershell
   # If Docker & Supabase CLI are installed:
   supabase functions serve ai-assistant --env-file ./supabase/functions/.env
   ```

---

## 4. Production Hosted Setup (Supabase & Vercel)

### A. Vercel (Frontend)
Configure the following in **Vercel Project Settings** -> **Environment Variables**:
- `VITE_SUPABASE_URL`: `https://ufoslvvpuceazzpgmdgr.supabase.co`
- `VITE_SUPABASE_PUBLISHABLE_KEY`: *(Your Supabase publishable anon key)*

### B. Supabase (Backend & Edge Function)
1. Open your Supabase Dashboard at `https://supabase.com/dashboard/project/ufoslvvpuceazzpgmdgr`.
2. Go to **Edge Functions** -> **ai-assistant** -> **Secrets**.
3. Add the following secrets:
   - `GEMINI_API_KEY` = `<your-ai-studio-api-key>`
   - `GEMINI_MODEL` = `gemini-2.0-flash`
   - `GEMINI_ENABLED` = `true`
   - `AI_ALLOWED_ORIGINS` = `http://localhost:5173,https://career-ai-trevors.vercel.app`
   - `AI_TIMEOUT_MS` = `8000`
   - `AI_MAX_OUTPUT_TOKENS` = `1024`
   - `AI_USER_REQUESTS_PER_MINUTE` = `10`
   - `AI_USER_REQUESTS_PER_DAY` = `50`
   - `AI_PROJECT_REQUESTS_PER_DAY` = `1000`
4. Alternatively, use Supabase CLI:
   ```bash
   supabase secrets set --project-ref ufoslvvpuceazzpgmdgr GEMINI_API_KEY=... GEMINI_MODEL=gemini-2.0-flash GEMINI_ENABLED=true
   ```

### C. Authentication Redirects
In **Supabase Dashboard** -> **Authentication** -> **URL Configuration**:
- **Site URL**: `https://career-ai-trevors.vercel.app`
- **Redirect URLs**:
  - `http://localhost:5173`
  - `http://localhost:5173/settings`
  - `http://localhost:5173/dashboard`
  - `https://career-ai-trevors.vercel.app`
  - `https://career-ai-trevors.vercel.app/settings`
  - `https://career-ai-trevors.vercel.app/dashboard`

---

## 5. Graceful Fallback & Verification Guarantees

1. **Deterministic Baseline**: If `GEMINI_API_KEY` is empty, `GEMINI_ENABLED=false`, or the Edge Function returns HTTP 503, the client automatically defaults to the deterministic evaluation engine. No alerts or UI breakages occur.
2. **Bundle Privacy**: Neither the Vite production build (`dist/`) nor client bundles import any AI credentials.
3. **CI Compatibility**: GitHub Actions workflow runs Node 20 with `npm run check` and `npm run build` validating catalog integrity, type safety, linting, and 429+ automated tests.
