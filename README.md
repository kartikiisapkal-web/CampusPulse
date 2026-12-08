# CampusPulse — AI-Powered Smart Campus Intelligence Platform

**Chosen Vertical:** Campus  
**Hackathon Problem Statement:** CampusPulse – AI-powered Smart Campus Intelligence Platform 
**Live Deployment URL:** https://campuspulse-7064.ai.studio

---

## 1. Problem Statement

Colleges and universities face recurring day-to-day operational disruptions—including Wi-Fi dropouts during lab assessments, malfunctioning classroom AV equipment, broken laboratory workstations, drinking water outages, electrical breaker trips, canteen peak-hour overcrowding, and sanitation backlogs. Traditional complaint boxes or static web forms merely log raw text without distinguishing urgent building-wide outages from minor localized issues, identifying duplicate submissions, or uncovering systemic infrastructure failures across campus buildings.

## 2. Target Audience

- **Students:** Need a fast, transparent way to report campus infrastructure issues, see clear AI-generated summaries, and track resolution progress and administrator notes.
- **Campus Administrators & Facilities/IT Operations Teams:** Need an intelligent triage dashboard that prioritizes high-impact incidents transparently, filters across buildings and categories, highlights duplicate reports, and converts stored report history into actionable maintenance recommendations.

## 3. Proposed Solution

**CampusPulse** converts student issue reports into structured operational intelligence:

1. **Structured Report Intake:** Students submit validated reports specifying title, detailed description, building/location, category, severity, and estimated affected population.
2. **Server-Side Gemini AI Analysis:** A secure backend API calls Google Gemini (`gemini-4-hydrogen`) with strict JSON schema enforcement to extract the main problem, generate a concise factual summary, estimate urgency, check for overlapping open reports, and suggest practical administrator actions—without inventing facts outside the report. If Gemini is unavailable, a transparent rule-based fallback runs and is clearly labeled in the UI.
3. **Explainable Smart Priority Engine:** Final priority (`Critical`, `High`, `Medium`, `Low`) is computed by a deterministic 0–100 scoring algorithm—never left as an arbitrary black-box decision—with auditable point breakdowns shown on every report.
4. **Role-Enforced Dashboards & Campus Intelligence:** Verified administrators access campus-wide analytics charts, multi-criteria filtering, status/resolution note updates persisted to Cloud Firestore, and an intelligence dashboard that surfaces repeated problem locations, rising categories, unresolved high-priority queues, duplicate alerts, and Gemini-synthesized campus recommendations.

---

## 4. Key Features

### Student Portal
- Firebase Authentication (Google Sign-In out of the box, plus Email/Password student registration and login)
- Personal KPI dashboard (Total Submitted, Pending Review, In Progress, Resolved)
- Validated issue submission form with instant AI triage feedback and priority breakdown
- Searchable and filterable **My Reports** view strictly scoped to the student's own reports
- Full **Report Details** tracking with AI summary and live administrator resolution notes

### Administrator Console
- Zero-trust Role-Based Access Control (RBAC) enforced in Cloud Firestore security rules
- **Admin Dashboard** with live KPIs, Category-wise distribution chart, Priority distribution chart, 7-day Campus Issue Trends chart, and recent reports table
- **All Campus Reports** workspace with filters for Category, Priority, Status, Location, search query, priority/recency sorting, and CSV export
- **Report Resolution Panel** allowing verified admins to update status (`Pending`, `In Progress`, `Resolved`) and save resolution notes to Firestore
- **Campus Intelligence & Recommendations** analyzing actual stored data for repeated locations, top categories, unresolved high-priority issues, duplicate clusters, and on-demand Gemini AI infrastructure recommendations

### Isolated Sample Demonstration Mode
- Explicitly labeled **Sample Demonstration Mode** (accessible from the Landing and Login pages) lets reviewers explore populated Student and Admin dashboards without mixing sample records with real Firestore submissions.

---

## 5. Application Workflow

1. **Authenticate:** Users sign in with Google (or register/sign in with Email/Password once enabled in Firebase Console). Verified role checks route students to `/student` and administrators to `/admin`.
2. **Submit Issue:** A student completes the form on `/submit-report`. Client-side and server-side validation enforces all schema bounds.
3. **AI Triage & Priority Scoring:** The frontend posts to `POST /api/analyze-report`. The server calls Google Gemini (`@google/genai`), validates the structured JSON output, and executes the deterministic Priority Engine (`src/lib/priorityEngine.ts`).
4. **Persist to Firestore:** The enriched report is stored in `/reports/{reportId}` with server timestamps (`serverTimestamp()`), initial `status: "Pending"`, and empty `resolutionNote`.
5. **Admin Triage & Closure:** Administrators inspect reports on `/admin`, `/all-reports`, and `/reports/:id`, update status and resolution notes, and review systemic patterns on `/intelligence`.

---

## 6. AI Integration & Explainable Priority Logic

### Server-Side Gemini Integration
- All Gemini calls run strictly server-side in `server/aiAnalyzer.ts` (mounted by `server.ts` for Node/Express and `api/*.ts` for Vercel serverless functions).
- `GEMINI_API_KEY` is never bundled or exposed to browser code.
- Structured JSON responses are validated against `ISSUE_CATEGORIES`, `SEVERITY_LEVELS`, and `FIELD_LIMITS` before persistence.
- Graceful fallback: If Gemini is unavailable or rate-limited, `runRuleBasedReportFallback` / `runRuleBasedIntelligenceFallback` provides transparent deterministic analysis explicitly tagged `analysisSource: "rule-fallback"`.

### Smart Priority Engine (`src/lib/priorityEngine.ts`)
Total score ranges from **0 to 100 points**:

| Factor | Scoring Rules | Max Points |
| :--- | :--- | ---: |
| **Reported Severity** | Low (`8`), Medium (`18`), High (`28`), Critical (`36`) | 36 pts |
| **Affected Population** | 1–5 (`5`), 6–25 (`12`), 26–75 (`20`), 76–200 (`26`), 201+ (`30`) | 30 pts |
| **AI-Estimated Urgency** | Low (`6`), Medium (`14`), High (`22`), Critical (`26`) | 26 pts |
| **Recurring / Similar Signal** | Overlapping open report detected (`+8`), None (`0`) | 8 pts |

**Priority Thresholds:**
- **75 – 100:** `Critical`
- **52 – 74:** `High`
- **30 – 51:** `Medium`
- **0 – 29:** `Low`

---

## 7. Technology Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, React Router v7, Recharts, Lucide Icons
- **Backend / API:** Node.js, Express (`server.ts`) + Vercel Serverless Functions (`api/analyze-report.ts`, `api/campus-intelligence.ts`)
- **Database & Auth:** Firebase Authentication & Cloud Firestore (with hardened `firestore.rules` and `firebase-blueprint.json`)
- **AI Engine:** Google Gemini API (`@google/genai` SDK using `gemini-4-hydrogen`)
- **Build & Tooling:** Vite, `tsx`, ESLint with `@firebase/eslint-plugin-security-rules`

---

## 8. Firebase Configuration & Security Rules

1. **Provisioned Config:** Client web configuration lives in `firebase-applet-config.json` (contains public Firebase Web SDK identifiers, never Admin SDK private keys).
2. **Authentication Providers:**
   - **Google Sign-In** is enabled and works immediately.
   - To also enable **Email/Password** sign-in and student registration, open **Firebase Console → Authentication → Sign-in method → Email/Password** and toggle it **Enabled**.
3. **Administrator Provisioning (Zero-Trust RBAC):**
   - Ordinary users cannot assign themselves `role: "admin"` via frontend tampering—`firestore.rules` strictly enforces `role == "student"` on self-registration.
   - The primary administrator email is bootstrapped in `firestore.rules`. Additional administrators can be granted access by adding a verified document to `/admins/{uid}` (only writable by existing verified administrators).
4. **Security Rules Deployment:**
   - Validate rules with `npm run lint:rules`.
   - Deploy `firestore.rules` via Firebase CLI (`firebase deploy --only firestore:rules`) or AI Studio's Firebase deployment tool.
   - Review `security_spec.md` and `firestore.rules.test.ts` and customize rules further before broad public rollout.

---

## 9. Environment Variable Setup

Copy `.env.example` to `.env` (never commit `.env` to Git):

```env
GEMINI_API_KEY="your_server_side_gemini_api_key"
APP_URL="http://localhost:3000"
```

---

## 10. Local Installation & Running Instructions

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env
# Add your GEMINI_API_KEY to .env

# 3. Start full-stack dev server (Express API + Vite frontend on port 3000)
npm run dev

# 4. Type-check & lint Firestore rules
npm run lint
npm run lint:rules

# 5. Production build
npm run build
```

---

## 11. Deployment Instructions (Vercel)

CampusPulse includes `vercel.json` and Vercel-compatible serverless routes in `/api/`:

1. Push the repository to a public GitHub repository with a single `main` branch.
2. Import the repository in [Vercel](https://vercel.com).
3. Configure Environment Variables in Vercel Project Settings:
   - `GEMINI_API_KEY` (Server-side secret)
4. Deploy. Vercel runs `npm run build`, serves `dist/`, and maps `/api/analyze-report` and `/api/campus-intelligence` to the serverless functions in `/api/`.
5. Add your Vercel deployment domain to **Firebase Console → Authentication → Settings → Authorized domains** so Google Sign-In works in production.

---

## 12. Assumptions & Limitations

- **Email Verification Requirement:** Firestore write rules enforce `request.auth.token.email_verified == true`. Google Sign-In satisfies this automatically; Email/Password registrants must click the verification email before writing reports.
- **No Unverified Admin Self-Promotion:** Users cannot toggle into live Administrator mode from the browser without being verified in `firestore.rules` / `/admins/{uid}`. Sample Demo Mode provides a safe, isolated preview of both roles for judges and reviewers.
- **Duplicate Detection Scope:** Student duplicate comparison checks the student's recent open submissions (and full campus reports when submitted by an admin or reviewed in Campus Intelligence), keeping Firestore read usage within free-tier quotas.
