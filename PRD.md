# Forkproof — Master PRD (Full Detail)

Ye ab final master document hai. Ye `PRD.md` ko replace kar dega — isi ko project folder mein `PRD.md` naam se save karo, purane wale ko overwrite kar do. `SPEC.md` (phase order) aur `PROGRESS.md` (jo status track karega) sath hi rahenge.

**V1 decisions jo lock kar di gayi hain:**
- Projects/folders wala concept **nahi hai** V1 mein — sab generations ek hi flat history mein rahengi (simple rakhne ke liye)
- Image aur Video dono **same Generate box** se banenge, ek toggle switch se (alag page nahi)
- Landing Page rakhi gayi hai kyunki aage isko real users/SaaS banana hai
- Primary AI provider NVIDIA NIM (genblaze-nvidia, FLUX/SDXL model) hai, free tier ke liye — GMI Cloud ko optional/fallback provider rakha jaayega
- User ka Display Name rakha jaayega, ek alag "profiles" table mein

---

## 0. Hackathon Mandatory Requirements — Non-Negotiable

Ye teen cheezein hackathon rules ke hisaab se **mandatory** hain. Inme se ek bhi miss hui to disqualify ho sakte hain. Har ek ka is PRD mein exact jagah bataya gaya hai jaha wo poori hoti hai — AI agent ko ye bhi bata dena taaki koi bhi shortcut na le:

| Requirement | Kaise poora ho raha hai (is PRD mein kahan) |
|---|---|
| **Backblaze B2 deeply integrated** | Sirf "file upload" nahi — draft asset storage (`b2_asset_key`), separate locked release storage (`b2_release_key`), Object Lock retention on approve (§3.7), manifest.json bhi B2 mein hi save hota hai (§4), aur Canon reference images bhi Object Lock use karte hain. Ye 4 distinct B2 features use ho rahe hain, ek bucket-dump nahi. |
| **Genblaze SDK essential** | **Backend kabhi bhi GMI Cloud (ya kisi bhi AI provider) ko seedha call NAHI karega.** Har generation call `genblaze` Python SDK ke Pipeline API se hi jaayegi (§3.5 mein detail). Manifest, verification hash, aur fork/replay mechanism — teeno Genblaze ke bina bante hi nahi. Isse Genblaze hata do to poora app kaam karna band kar dega — yehi "essential" ka matlab hai. |
| **AI-generated media central** | Poora app hi AI-generated image/video ke around bana hai — koi bhi content user khud upload nahi karta, sab kuch generate hota hai (§3.5, §5). |

Agar kabhi lage ki koi shortcut lena aasan hai (jaise "abhi seedha GMI Cloud call kar lete hain, baad mein Genblaze daal denge") — **wo mat karna**, isse hackathon requirement fail ho jaayegi.

---

## 0.5 Architecture & Core Edge Cases

- Universe Scope: 'projects' table aur signup-trigger se har naye user ko automatically ek 'Default Universe' milta hai. Ye sirf DB-level plumbing hai — Phase 0-8 mein koi Project/Universe UI nahi banega, backend chupke se is default project ka id use karega. Actual Projects UI Phase 10 mein banega.
- QA Retry Limit: Vision QA ke liye max 2 retries (total 3 attempts), API cost bachane ke liye. 3 baar fail hone par status 'rejected' set hoga, retry_count column update hoga.
- Vision Hallucination Safety: Har 'rejected' commit pe hamesha ek 'Force Approve' manual override button hoga.
- Immutable Canon: Canon Vault mein image upload hote hi turant B2 Object Lock milta hai — kabhi delete/change nahi ho sakta.

---

## 1. External Dependencies (bahar se kya chahiye)

Ye sab accounts/services manually banane padenge (AI inhe nahi bana sakta):

| Cheez | Kis liye chahiye | Kahan se milega |
|---|---|---|
| Backblaze B2 account + bucket | Images/videos aur manifest files store karne ke liye | backblaze.com |
| GMI Cloud API key | Optional/fallback provider. Actual AI image/video model — lekin isko app kabhi seedha call nahi karega, sirf Genblaze ke andar se use hoga | GMI Cloud console |
| NVIDIA Developer API key (NVIDIA NIM) | Primary AI provider (free tier FLUX/SDXL, credit card nahi chahiye) | build.nvidia.com |
| Google AI Studio API key (Gemini) | Phase 9 ke Vision QA loop ke liye optional | Google AI Studio |
| **Genblaze SDK** (Python package, account nahi chahiye) | Ye woh **layer hai jiske through har generation guzarni hai** — GMI Cloud ko call karna, provenance manifest (SHA-256 hash) banana, aur fork/replay ka poora mechanism, sab Genblaze deta hai. Backend kabhi GMI Cloud ko directly nahi chhuega. | `pip install genblaze genblaze-gmicloud` |
| Supabase project | Login/signup (Auth) + Database (Postgres) | supabase.com |
| GitHub repo | Code save/backup, taaki kahin se bhi continue ho sake | github.com |
| Hosting — Frontend | Website live karne ke liye | Vercel (free tier chalega) |
| Hosting — Backend | Server code chalane ke liye | Render ya Fly.io (free tier chalega) |
| Domain name *(optional, baad mein)* | Apna khud ka naam (jaise forkproof.app) | Namecheap/GoDaddy — V1 zaroori nahi, testing ke liye free subdomain chalega |

Koi cheez in mein se missing hui to AI agent ko bata dena — code likhne se pehle ye sab keys `.env` file mein daalni padengi.

---

## 2. Page List (Final, Locked)

| # | Page | Route (URL) | Kaun dekh sakta hai |
|---|---|---|---|
| 1 | Landing Page | `/` | Sabko |
| 2 | Signup | `/signup` | Sabko |
| 3 | Login | `/login` | Sabko |
| 4 | Forgot Password | `/forgot-password` | Sabko |
| 5 | Dashboard (Home) | `/dashboard` | Sirf logged-in |
| 6 | All History | `/history` | Sirf logged-in |
| 7 | Commit Detail | `/commit/:id` | Logged-in (apni khud ki); approved commits sabko dikh sakti hain agar link ho |
| 8 | Public Verification | `/verify/:id` | Sabko, login nahi chahiye |
| 9 | Account/Settings | `/account` | Sirf logged-in |
| 10 | Canon Vault (Phase 9) | `/canon` | Sirf logged-in |
| 11 | 404 / Error | koi bhi galat URL | Sabko |

### Navigation Flow (kaun page kis page pe le jaata hai)

```
Landing (/)
  ├─ "Sign Up" button      → /signup
  └─ "Login" button        → /login

Signup (/signup)
  ├─ Form submit success   → /dashboard  (auto-login ho jaata hai)
  └─ "Already have account? Login" link → /login

Login (/login)
  ├─ Form submit success   → /dashboard
  ├─ "Forgot password?" link → /forgot-password
  └─ "New here? Sign up" link → /signup

Forgot Password (/forgot-password)
  └─ Email submit success  → confirmation message dikhe, wahi page pe rahe

Dashboard (/dashboard)   [Navbar hamesha yahan se dikhega: Dashboard | History | Account | Logout]
  ├─ "Generate" button click → yahin page pe result dikhe (redirect nahi)
  ├─ Kisi history item pe click → /commit/:id
  └─ "See all history" link → /history

All History (/history)
  ├─ Kisi item pe click     → /commit/:id
  └─ Navbar se wapas         → /dashboard

Commit Detail (/commit/:id)
  ├─ "Fork" button          → /dashboard (prompt pre-filled)
  ├─ "Approve" button       → yahin page pe status update ho, lock icon dikhe
  └─ "Copy Share Link" (approved ke baad) → /verify/:id ka link clipboard mein copy

Public Verification (/verify/:id)
  └─ Koi navigation nahi — standalone public page

Account (/account)
  └─ "Logout" button        → /login

404
  └─ "Go to Dashboard" button → /dashboard (agar logged-in) ya / (agar nahi)
```

---

## 3. Page-by-Page Detail

### 3.1 Landing Page (`/`)
**Purpose:** Naye visitor ko batana ye app kya karta hai, signup/login pe le jaana.

**Elements:**
- Top navbar: Logo (left), "Login" button aur "Sign Up" button (right)
- Hero section: Headline ("AI generations jo kabhi kho nahi sakte"), ek chhota sub-text, ek bada "Get Started" button (jo `/signup` pe le jaaye)
- Neeche 3 chhote boxes (feature highlights): "Generate" / "Fork & Compare" / "Lock & Share" — sirf text+icon, click-able nahi

**Data:** Koi database call nahi, pura static content.

**Responsive:** Mobile pe navbar ke buttons hamburger menu mein chale jaayein, hero text center-aligned ho jaaye, 3 boxes stack ho jaayein (side-by-side se upar-neeche).

---

### 3.2 Signup Page (`/signup`)
**Elements:**
- Fields: Email (text input), Password (password input), Confirm Password (password input)
- Button: "Create Account" (submit)
- Link niche: "Already have an account? Login" → `/login`

**Button behavior — "Create Account":**
1. Validate: email valid format ho, password kam se kam 6 characters, dono password match karein
2. Agar invalid → error message field ke neeche laal text mein dikhe, submit na ho
3. Agar valid → Supabase Auth ko call karo signup ke liye
4. Success → user auto-logged-in ho jaaye, `/dashboard` pe redirect
5. Fail (jaise email already exists) → error message dikhe upar, form clear na ho

**Data:** Supabase Auth (`users` table Supabase khud manage karta hai)

---

### 3.3 Login Page (`/login`)
**Elements:**
- Fields: Email, Password
- Button: "Login"
- Links: "Forgot password?" → `/forgot-password`, "New here? Sign up" → `/signup`

**Button behavior — "Login":**
1. Supabase Auth ko email+password bhejo
2. Success → `/dashboard`
3. Fail (galat password/email) → error message: "Invalid email or password"

---

### 3.4 Forgot Password Page (`/forgot-password`)
**Elements:**
- Field: Email
- Button: "Send Reset Link"

**Button behavior:**
1. Supabase Auth ka password-reset-email function call karo
2. Chahe email exist kare ya na kare, hamesha ek hi message dikhao: "Agar ye email registered hai, reset link bheja gaya hai" (security ke liye — isse pata nahi chalega konse emails registered hain)

---

### 3.5 Dashboard / Home (`/dashboard`)
**Ye sabse important page hai.**

Layout (top to bottom):
1. Navbar — Logo | Dashboard, History, Account | Logout
2. Generate Section:
   - Toggle: "Image" / "Video" (default Image)
   - Textarea: prompt, max 500 chars, character counter niche-right
   - Input: note (optional single-line input below prompt)
   - "Generate" button — disabled jab tak prompt khaali ya loading chal rahi ho
   - Result Preview Area:
     - Empty: grey box "Your generation will appear here"
     - Loading: spinner + "Generating... this can take 15-30 seconds"
     - Success: image/video (video: play/pause/mute controls) + "View Full Details" link + "Generate Another" button
     - Error: red text "Generation failed — please try again", Generate button re-enables
3. Recent Generations: heading, grid 2 columns x 3 rows (6 cards). Har card: thumbnail, prompt truncated ~40 chars, relative time, status icon (draft/approved). Click se commit detail page khule. Empty state agar koi history nahi: "No generations yet — try the box above!". Neeche "See all history" link jo /history page pe le jaaye.

Data flow: Page load pe recent 6 commits fetch hon (user_id match, created_at desc, limit 6). Generate success hone pe naya commit turant grid ke top-left mein daalo bina refetch kiye, 7th item ko hata do agar 6 se zyada ho jaayein.

---

### 3.6 All History Page (`/history`)
Layout:
1. Navbar
2. Filter bar: "All/Image/Video" dropdown + "All/Draft/Passed QA/Rejected/Approved" dropdown
3. Row list (thumbnail + detail hybrid): har row mein left side chhota thumbnail (~60x60px, video ho to first-frame + play icon overlay), right side prompt (max 2 lines), niche chhota text mein provider/model, date, status badge. Poori row clickable, commit detail page khole.
4. Infinite scroll: shuru mein 20 items, scroll se bottom ke paas pahunchne pe agle 20 auto-load hon (loading spinner dikhe), cursor-based pagination (created_at/id se).
5. Empty state agar filter se kuch na mile: "No generations found matching this filter"

---

### 3.7 Commit Detail Page (`/commit/:id`)
Layout:
1. Navbar (logged-in) ya minimal header (public approved-viewer)
2. Preview — image/video, click karne pe lightbox khule (fullscreen zoom, dark overlay, close button)
3. Download button — preview ke paas, backend ek temporary/presigned URL banaye jisse original file download ho
4. Info panel: Prompt (full), Note (agar hai), Provider/Model, Created date, Status badge, agar fork hai to "Forked from: [snippet]" clickable jo parent commit pe le jaaye. "Forks of this generation" list (agar is commit ke forks hain).
5. Action buttons (sirf owner ko dikhein, status ke hisaab se):
   - draft: "Fork" button (le jaaye /dashboard pe, prompt+modality pre-filled), "Approve" button (confirmation popup ke saath)
   - passed_qa: "Fork" button, "Approve" button, plus QA score badge dikhe ("QA Passed — Score: 94")
   - rejected: "Fork" button, "Force Approve" button, plus reject reason text dikhe (qa_reason column se)
   - approved: lock icon + "Approved on [date]", "Copy Share Link" button

Access rule: apna draft = full access. Kisi aur ka draft = "Access Denied". Approved commit = sabko preview+download+lightbox milega, Fork/Approve buttons non-owners ko nahi dikhenge.

---

### 3.8 Public Verification Page (`/verify/:id`)
**Elements:**
- Minimal header (sirf logo, koi navbar nahi)
- Image/video preview
- "Verified" badge (green, checkmark icon)
- Details: Prompt, Model/Provider, Generated on [date], Approved on [date], Manifest Hash (chhoti monospace text, "Copy" button uske saath)
- Footer: "Verified with Forkproof" chhota text/link wapas landing page pe

**Access rule:** Agar `id` ka commit exist nahi karta YA `status != approved` hai → 404 page dikhao (draft commits kabhi bhi is route se accessible na hon)

---

### 3.9 Account/Settings Page (`/account`)
Layout:
1. Navbar
2. Display Name field — text input + "Save" button (profiles table ke display_name column ko update kare, "Saved!" confirmation dikhe)
3. Email — read-only display
4. Change Password — New Password field + "Update Password" button
5. "Logout" button (alag, red color, sabse niche)

Display Name navbar mein "Hi, [display name]" ki tarah dikhega Logout button ke paas.

---

### 3.10 Canon Vault Page (Phase 9 Planned Feature)
**Concept:** Video/series generate karte waqt character consistency ensure karne ke liye ek source of truth (Canon) define karna.

**Layout:**
- Split screen view
- Left split: drag & drop reference images (upload karte hi B2 mein Object Lock ke saath lock ho jaate hain).
- Right split: Narrative Canon — ek textarea jisme absolute rules likhe jaate hain (canons.text_rules column mein save hoga).
- Button: "Create Canon"

**Generation Flow Integration (Phase 9):**
1. Generate normal tarah se Genblaze pipeline ke through hoga.
2. Result ko Vision AI (jaise Gemini) ke paas bhej kar Canon reference images ke against check karao: "Kya ye Canon rules follow karta hai? Score 1-100 do, aur agar fail ho to reason batao."
3. Agar score threshold (jaise 80) se kam hai, reason wapas generator ko bhejo aur dobara try karo (max 2 attempts).
4. Reject hue intermediate attempts B2 ke `/temp/` path mein jaayein jahan Lifecycle Rule unhe 3 din baad auto-delete kare.
5. Pass hone par hi normal commit bane.
6. Live status dikhega: "Generating -> Checking against Canon -> Rejected: [reason] -> Retrying -> Approved (score: 94)"
7. Ek "Force Approve" button bhi ho manual override ke liye.

---

### 3.11 404 Page
**Elements:**
- "Page not found" message
- Button: "Go to Dashboard" (agar logged-in) ya "Go to Home" (agar logged-out)

---

## 4. Database Schema (Final)

Poora exact SQL — tables, indexes, security policies — schema.sql file mein hai, wahi Supabase mein already run ho chuki hai. Naya schema mat banana, wahi tables use karna. Iska outline neeche hai:

```sql
-- 1. PROFILES TABLE (Extend Supabase Auth)
profiles (id, display_name, created_at)

-- 2. PROJECTS (Universes) TABLE
projects (id, user_id, name, description, created_at)

-- 3. CANONS TABLE (The Source of Truth rules)
canons (id, project_id, text_rules, created_at)

-- 4. CANON REFERENCES TABLE (B2 Locked Images)
canon_references (id, canon_id, b2_locked_key, created_at)

-- 5. COMMITS TABLE (The Engine & Lineage Tracker)
commits (
  id, user_id, project_id, parent_commit_id, canon_id,
  modality, prompt, note, provider, model,
  b2_asset_key, b2_release_key, manifest_hash,
  qa_score, qa_reason, retry_count,
  status (draft, rejected, passed_qa, approved),
  approved_at, object_lock_until, created_at
)
```

---

## 5. Ek Baar Recap — Poora Flow

```
User /dashboard pe prompt likhta hai, Image ya Video select karta hai
        ↓
Generate button → backend API call (prompt, modality, user_id, parent_commit_id agar fork)
        ↓
Backend Genblaze Pipeline ke through call karta hai (jo andar GMI Cloud ya Google provider use karta hai)
        ↓
Result file Backblaze B2 mein save hota hai (draft path mein)
        ↓
Database mein commits table mein ek naya row bnta hai
        ↓
Result frontend pe dikhta hai + history mein add ho jaata hai
        ↓
User "Fork" kare → wapas dashboard, naya commit purane se linked
User "Approve" kare → B2 mein locked copy + database status update
        ↓
Approved commit ka /verify/:id link kahin bhi share ho sakta hai
```
Isse aage koi bhi confusion ho to bata dena — is master PRD ko hi update karte rahenge jaise-jaise features badhenge (video ke baad teams/billing waghera isi tarah is file mein append honge, page list mein naye pages add karke).

---

## 6. How to Run Locally

Testing aur development ke waqt in commands se servers chalu rakhein:

**1. Backend (FastAPI):**
Open a terminal in the `backend` folder and run:
```powershell
.\.venv\Scripts\python -m uvicorn app.main:app --reload --port 8000
```

**2. Frontend (React/Vite):**
Open a terminal in the `frontend` folder and run:
```powershell
npm run dev
```