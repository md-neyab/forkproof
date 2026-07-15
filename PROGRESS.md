# Forkproof — Progress Tracker

## ✅ Phase 0 — Project Skeleton (COMPLETE)
- FastAPI backend (`/backend/app/main.py`) with `/api/health` endpoint
- React + Vite frontend (`/frontend`) with React Router setup
- Design System CSS — Technical Minimalism (dark mode, emerald accent, Inter + JetBrains Mono)
- `HealthCheck.jsx` page — frontend↔backend connectivity verified ✓
- `lib/supabase.js` — Supabase client initialized
- `lib/api.js` — centralized API fetch helper
- `.env` standardized with VITE_ prefixed vars for frontend
- Python venv `.venv` + all deps installed (fastapi, uvicorn, supabase, boto3)
- Both servers tested: backend `http://localhost:8000`, frontend `http://localhost:5173`

### Phase 10: Projects, Models, and Polish (COMPLETED)
- [x] Multi-project support with Navbar project switcher
- [x] Backend isolation: endpoints require `project_id` and validate ownership (Auth 403 test passed)
- [x] Model dropdown: Fallback pool (NVIDIA/HF) integrated in UI
- [x] UI/UX Polish: Custom dropdowns, loading spinners, global 401 connection error toast
- [x] Cache Fixes: CommitsCache tracks project_id to avoid data leakage on switch
- [x] Canon deletion endpoint with ownership check

---

## Known Limitations (Hackathon Scope)
- **Retry-Rewrite Blank Glitch:** Retry-rewrite kabhi-kabhi black/blank image de sakta hai (provider safety-filter trigger hone se), jiski wajah se genuine QA-attempts kam mil sakte hain.
- **QA Scoring Nuances:** QA scoring subjective/AI-judgment based hai (jaise "navy blue" ko strict "blue" na maanna) — exact-science nahi hai.
- **Model Inconsistency:** NVIDIA NIM free tier historically inconsistent raha hai (congestion), isliye HF/model-choice fallback zaroori tha.
- **Canons Deletion:** Deleting a Canon hides it from future generations but retains its reference images in B2 due to Object Lock immutability rules.

## ✅ Phase 1 — Login/Auth (COMPLETE)
- [x] Backend: auth middleware (`/backend/app/auth.py`) — JWT verify via Supabase
- [x] Backend: `/api/auth/me` endpoint in `main.py`
- [x] Frontend: `AuthContext.jsx` — global auth state (signIn, signUp, signOut, resetPassword)
- [x] Frontend: `ProtectedRoute.jsx` — redirects unauthenticated users to /login
- [x] Frontend: `Login.jsx` — email/password, Forgot password link, Signup link
- [x] Frontend: `Signup.jsx` — with client-side validation (email format, 6-char password, match)
- [x] Frontend: `ForgotPassword.jsx` — always shows same message (security per PRD)
- [x] Frontend: `Dashboard.jsx` — protected placeholder showing logged-in email
- [x] Frontend: `NotFound.jsx` — 404 page, CTA adapts to auth state
- [x] `App.jsx` wired: AuthProvider + all routes (public + protected)
- ⚠️ **ACTION NEEDED**: Add `VITE_SUPABASE_ANON_KEY` to `.env` — get it from Supabase Dashboard → Settings → API → anon/public key

## ✅ Phase 2 — B2 Connection Test (COMPLETE)
- [x] Backend: `app/b2.py` — boto3 S3-compatible B2 client factory
- [x] Backend: `app/routers/b2_router.py` — `/api/b2/test` protected endpoint
- [x] Frontend: `pages/B2Test.jsx` + `B2Test.css` — diagnostic page (alag JSX+CSS)
- [x] App.jsx: `/b2-test` protected route added
- ⚠️ **ACTION NEEDED**: Add `B2_BUCKET_NAME=your-bucket-name` to `.env`
  - Backblaze B2 dashboard → Buckets → copy bucket name
## ✅ Phase 3 — Genblaze + First Generation (COMPLETE)
### Work Log & Debugging History
- **[2026-07-07 11:30]** Created `genblaze_service.py` and `/api/generate` endpoint. Setup `Pipeline` with `NVIDIAProvider`.
- **[2026-07-07 11:45] Issue:** API returned 500 Error. Genblaze crashed immediately because the default model `stabilityai/stable-diffusion-xl-base-1.0` was not in the NVIDIA NIM catalog.
- **[2026-07-07 11:55] Fix:** Changed model to `black-forest-labs/flux.1-schnell`.
- **[2026-07-07 12:05] Issue:** API returned 500 Error after EXACTLY 2 minutes. Terminal logs showed `Step failed: NVIDIA submit failed (transport): The read operation timed out (code=timeout)`. NVIDIA NIM free tier was overloaded.
- **[2026-07-07 12:20] Fix Attempt:** Added `timeout=300` to `Pipeline().step()`. But it still timed out at 120s!
- **[2026-07-07 12:35] Fix Attempt:** Discovered `NvidiaImageProvider` has an internal `http_timeout` and `nvcf_timeout` defaulting to 120s. Initialized provider with `http_timeout=300.0, nvcf_timeout=300.0`.
- **[2026-07-07 12:45] Investigation:** Wrote `test_nim_raw.py` using `requests` to test NVIDIA NIM endpoints directly without Genblaze. Discovered NVIDIA doesn't support `/v1/images/generations` natively, they use NVCF `https://ai.api.nvidia.com/v1/genai/...`.
- **[2026-07-07 12:55] Investigation:** Wrote `test_nim_raw2.py` and `test_nim_raw3.py` to test NVCF directly with 15s timeouts across multiple models. Discovered `flux.1-schnell` is literally hanging (load balancer blocked), while `flux.1-dev` responds immediately.
- **[2026-07-07 13:10] Issue:** Switched Genblaze test to `flux.1-dev`. It generated an image but crashed with `422 Extra inputs are not permitted` for `timeout=300`. Genblaze SDK was blindly passing `timeout` into the payload!
- **[2026-07-07 13:15] Fix:** Removed `timeout=300` from `Pipeline().step()` in backend.
- **[2026-07-07 13:20] Issue:** `AttributeError: 'PipelineResult' object has no attribute 'steps'`.
- **[2026-07-07 13:25] Fix:** Changed `res.steps[-1]` to `res.succeeded_steps[-1]`.
- **[2026-07-07 13:30] SUCCESS:** Genblaze generated an image via `flux.1-dev`, uploaded it to B2, and stored the metadata in Supabase DB!

### Completed Tasks
- [x] Backend: `app/genblaze_service.py` created with `NvidiaImageProvider` (http_timeout=300.0).
- [x] Backend: `app/routers/generate_router.py` created with `POST /api/generate`.
- [x] Backend: B2 integration connected to generation flow (`upload_fileobj`).
- [x] Backend: Supabase DB `commits` table insert connected.
- [x] Resolved NVIDIA NIM hang issues by switching to `black-forest-labs/flux.1-dev` model.
## ✅ Phase 4 — Frontend: Generate + History (COMPLETE)
### Work Log
- **[2026-07-07 15:20]** Built `generate_presigned_url` in B2 module so frontend can view images without making B2 public.
- **[2026-07-07 15:25]** Created `commits_router.py` to fetch history and inject presigned URLs into response payloads.
- **[2026-07-07 15:30]** Created `Navbar.jsx` component for universal protected routing.
- **[2026-07-07 15:45]** Built `Dashboard.jsx` featuring:
  - Generate textarea with 500 max char constraint.
  - Video toggle explicitly disabled ("Coming in Phase 9").
  - 90-second timeout configured on the fetch request to prevent early browser aborts while FLUX processes.
- **[2026-07-07 15:55]** Built `History.jsx` with filters (modality & status) and list view.
- **[2026-07-07 15:45] Issue:** Frontend Generate button returned 500 error: `"Generation failed: 'method' object is not subscriptable"`. Genblaze successfully generated the image but the backend crashed before uploading to B2 because `succeeded_steps` is a method, not a property.
- **[2026-07-07 15:47] Fix:** Changed `result.succeeded_steps[-1]` to `result.succeeded_steps()[-1]` in `genblaze_service.py`.
- **[2026-07-07 16:30] Polish:** Fixed visual bugs, navbar overlap, tightened spacing, and added animated spinner.
- **[2026-07-07 17:00] Optimization:** Added `Cache-Control` header to B2 presigned URLs. Created `CommitsCacheContext` to store generation history in memory, eliminating redundant Supabase fetches and allowing instant filtering.
## ✅ Phase 5 — Fork/Regenerate (COMPLETE)
### Work Log
- **[2026-07-07 17:20] Backend:** Added `GET /api/commits/{id}` endpoint with explicit ownership checking to prevent unauthorized access via Service Role. Added `GET /api/commits/{id}/download` endpoint forcing `Content-Disposition: attachment`. Fixed Windows path parsing bug in local file cleanup.
- **[2026-07-07 17:25] Frontend:** Created `CommitDetail.jsx` featuring instant-load cache integration, 403 Access Denied fallback UI, and animated Lightbox overlay for full-res viewing.
- **[2026-07-07 17:30] Frontend:** Wired up the Fork flow. Clicking "Fork" navigates to Dashboard, displays a "Forking from..." banner, pre-fills the prompt, and binds `parent_commit_id` to the API generation request for accurate lineage tracking.
## ✅ Phase 6 — Approve/Lock (COMPLETE)
### Work Log
- **[Backend]** Updated `app/b2.py` to include `copy_and_lock_asset` leveraging B2 native copy via boto3 with `ObjectLockMode="GOVERNANCE"`.
- **[Backend]** Configured dynamic `OBJECT_LOCK_RETENTION_DAYS` (default 1 for testing) in `app/config.py`.
- **[Backend]** Created `POST /api/commits/{id}/approve` in `app/routers/commits_router.py` to copy the asset to the `releases/` path, update the DB status, lock it, and track expiration.
- **[Backend]** Updated presigned URL generation logic to favor `b2_release_key` for approved assets over the draft `b2_asset_key`.
- **[Frontend]** Implemented a native custom confirmation modal within `CommitDetail.jsx` utilizing the design system (dark background, accent button).
- **[Frontend]** Replaced the "Phase 6" disabled button with fully functional "Approve" UI.
- **[Frontend]** Added a discrete lock icon (`🔒`) on approved commits inside `History.jsx`, `Dashboard.jsx`, and `CommitDetail.jsx` components.

## ✅ Phase 7 — Public Verification Page (COMPLETE)
### Work Log
- **[Backend]** Created `public_router.py` with `GET /api/public/verify/{commit_id}` endpoint.
- **[Backend]** Secured endpoint to only return a whitelisted subset of fields (prompt, note, provider, model, created_at, approved_at, manifest_hash, presigned_url).
- **[Backend]** Implemented 404 for non-existent or unapproved commits (drafts are never public).
- **[Frontend]** Built standalone `/verify/:id` public route outside of the auth wrapper.
- **[Frontend]** Created `Verify.jsx` & `Verify.css` with a minimal, trustworthy UI containing a green "Verified" badge and lightbox preview.
- **[Frontend]** Conditionally rendered the 'Note' field only if it exists.
- **[Frontend]** Integrated "Copy Hash" feature for the manifest hash.
## ✅ Phase 8 — DAG Graph View (COMPLETE)
### Work Log
- **[Dependencies]** Installed `@xyflow/react` (React Flow) and `dagre` (Auto-Layout Engine) in the frontend.
- **[Frontend]** Created `GraphView.jsx` and `GraphView.css` implementing a visual, Top-to-Bottom directed acyclic graph.
- **[Frontend]** Fetched fresh data (`apiFetch("/api/commits")`) directly from Supabase on mount/refresh to ensure presigned URLs don't expire mid-session.
- **[Frontend]** Converted linear commit data into nodes and edges using `parent_commit_id` relationships.
- **[Frontend]** Created `CommitNode.jsx` custom node component displaying thumbnails and status.
- **[Frontend]** Implemented a slide-out Side Panel (Drawer) on node click displaying full prompt, conditional notes, metadata, and large image preview.
- **[Frontend]** Hooked up "Fork" and "Approve/Lock" buttons in the side panel (reusing the Phase 6 custom modal).
- **[Frontend]** Added "Lineage Graph" navigation link to the Navbar.
- **[2026-07-09] Graph Bug Fixes:** Fixed `dagre` crash caused by missing parent nodes (when parent commit fell outside the latest 50 results) by dynamically validating edge connections. 
- **[2026-07-09] Graph Styling:** Fixed ReactFlow 0px height collapse by applying explicit `calc(100vh - 140px)` constraints. Enforced solid opaque `#111111` background on the Side Panel.
- **[2026-07-09] Performance Limit:** Set a firm limit of 150 commits rendered in the graph (passing `?limit=150` to the backend) to prevent DOM overloading. Added an active UI banner "Showing 150 most recent generations" when the cap is reached.

## ✅ Custom Provider Extensibility (Adhoc Integration)
### Work Log
- **[2026-07-09] Research:** Investigated Genblaze's native `SyncProvider` base interface and `NvidiaImageProvider` implementation logic to craft a compatible custom plugin.
- **[2026-07-09] Implementation:** Created `GeminiFreeProvider` (`app/providers/gemini_free_provider.py`) using `google-genai` SDK and the `gemini-3.1-flash-image` model. Handled inline bytes mapping to Genblaze `Asset(url="file://...")` standard.
- **[2026-07-09] Integration:** Updated `genblaze_service.py` with an iterative Fallback Chain array, attempting NVIDIA first and defaulting to Gemini Free if NVIDIA times out or errors. Tested end-to-end routing successfully (caught genuine 429 quota limit).
- **[2026-07-09] Quota Testing:** Switched model string from `gemini-3.1-flash-image` to `gemini-2.5-flash-image` to test free-tier quotas. Confirmed both return `limit: 0` for image generation on the current API key, correctly bubbling up exact quota exhaustion errors through the SDK.
- **[2026-07-11] Dashboard Update:** `Video` toggle label updated from "Coming in Phase 9" to generic "Coming Soon" to avoid confusion.
- **[2026-07-11] Vision QA AI Switch (Gemini → Groq):** 
  - Diagnosed `httpx.ReadTimeout` on Gemini API (failed exactly at 20.0s).
  - Rewired `run_vision_qa` to use `groq` package (`meta-llama/llama-4-scout-17b-16e-instruct`).
  - Switched to standard OpenAI-compatible Base64 `image_url` format and `json_object` response format.
- **[2026-07-12] Authentication Stability (Supabase 401 Fix):**
  - Addressed intermittent `ConnectTimeout` issues when backend called `supabase.auth.get_user()`.
  - Reverted `PyJWT` local-verification (which fails due to Supabase using ECC/P-256 keys, while PyJWT defaults to HS256).
  - Implemented robust network retry logic in `auth.py`: explicit `httpx.AsyncClient` wrapper with a 10-second timeout, 2 maximum retries, and exponential-like backoff.
  - Ensures a 401 is only returned if Supabase explicitly returns 401/403 or if all retries are exhausted.
- **[2026-07-12] GraphView Layout Optimization (Dagre):**
  - Fixed an issue where Dagre would place forked (child) commits far away horizontally from their parents, or attempt to center a parent between its own child and another unconnected tree's child.
  - Abandoned Dagre's built-in multi-component packing logic completely.
  - Implemented an **Independent Tree Layout** algorithm: Nodes are grouped into independent trees based on their root commits. Dagre is run sequentially on each tree in isolation. The trees are then manually placed side-by-side on the canvas based on their bounding box width. This guarantees zero horizontal interference between unrelated commits.
- **[2026-07-13] Prompt Rewrite Logic (Safety Filter Fix):**
  - Identified that the "Black Image" bug during QA retries was caused by NVIDIA NIM's safety filters blocking conversational text ("Previous attempt failed...") and returning a 6.4KB placeholder image.
  - Implemented an automated prompt rewrite step in `qa_service.py` using Groq (`llama-3.1-8b-instant`).
  - Now, on a QA failure, the LLM analyzes the missed Canon rules and rewrites the prompt into a clean, highly descriptive scene that naturally incorporates both the user's original intent and the required Canon rules, ensuring the next generation attempt is both successful and Canon-compliant.
- **[2026-07-14] Provenance Tracking (final_prompt):**
  - Added a `final_prompt` column to the `commits` table (and `schema.sql`) to track the exact AI-rewritten prompt used for generation if it diverges from the user's original prompt.
  - Updated `genblaze_service.py` to return the `final_prompt` and `generate_router.py` to store it.
  - Updated `CommitDetail.jsx` and `Verify.jsx` to explicitly display an "AI-enhanced for Canon compliance" note alongside the final prompt, ensuring complete transparency for provenance verification.
- **[2026-07-14] UI & QA Refinements:**
  - Modified `CommitDetail.jsx` and `Verify.jsx` Info Grid to use a vertical `flex-column` layout for long-text fields (Canon ID, QA Reason) to prevent layout breakage.
  - Updated the Vision QA prompt in `qa_service.py` to explicitly use **partial credit scoring** (30-60 range) rather than strict 0/100, ensuring a fairer evaluation for generations that capture most, but not all, Canon rules.
### Work Log
- **[Backend]** Created `app/qa_service.py` to interface with `gemini-3.5-flash`. Uses a strict 20s timeout and extracts a JSON-formatted QA Score (`0-100`) and Reason.
- **[Backend]** Upgraded `app/genblaze_service.py` generation flow into a QA Retry Loop. Reuses the fallback chain (NVIDIA -> HF) up to 3 times if the QA score is below 80.
- **[Backend]** Implemented graceful failure logic: if the Vision QA API crashes consecutively 2 times, the pipeline bails out and safely saves the commit as a `draft` rather than losing the user's asset.
- **[Backend]** Updated `app/b2.py` with `upload_canon_reference` function. Reference images are immediately locked with `ObjectLockMode="GOVERNANCE"` upon upload.
- **[Backend]** Created `app/routers/canons_router.py` (`GET /api/canons`, `POST /api/canons`) with strict ownership checks via `project_id`. 
- **[Backend]** Updated `generate_router.py` to accept `canon_id` and store `qa_score`, `qa_reason`, `retry_count`, and new statuses (`passed_qa`, `rejected`) in the DB.
- **[Frontend]** Extended AbortController timeout from 150s to 300s (5 minutes) in `Dashboard.jsx` to account for the extended backend retry logic. Reused Phase 3 live tracking status messages.
- **[Frontend]** Created `CanonVault.jsx` page and CSS featuring a split-screen design, a text rules textarea, and a drag-and-drop reference image upload zone.
- **[Frontend]** Integrated a `<select>` dropdown in the Dashboard Generate box to allow users to pick a Canon.
- **[Frontend]** Updated `CommitDetail.jsx` Info Grid to display `qa_score`, `qa_reason`, `retry_count`, and `canon_id`. Added dynamic "Force Approve" button for rejected generations. Styled badges.

## ⏳ Phase 10 — SaaS Readiness (Projects UI, Teams, Billing)

## Cleanup Tasks (Launch se pehle karna hai)
1. HealthCheck.jsx, B2Test.jsx, aur unke saare routes/backend test endpoints (/api/health test wale, /api/b2/test) — ye sirf development testing ke liye the, final launch se pehle inhe hata dena ya kam se kam production build mein disable kar dena.
2. `settings.py` (ya `.env`) mein `OBJECT_LOCK_RETENTION_DAYS` ko 1 se badal kar **30** kar dena as per Phase 6 requirements.
