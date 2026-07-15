# Forkproof — Build Roadmap (AI-Agnostic)

Ye file tumhari project repo ke root mein `SPEC.md` naam se save karo. Isse kabhi mat delete/rewrite karna — ye tumhara permanent blueprint hai. Har naya AI session (Claude ho ya Gemini) sabse pehle ye file padhega.

Saath mein ek doosri file banao: `PROGRESS.md` — usme sirf ek cheez hoti hai: "abhi tak kya ban chuka, agla step kya hai." Har session ke end mein AI se ye update karwao. **Isi ek trick se tum kabhi bhi Claude se Gemini pe (ya reverse) switch kar sakte ho bina context khoye.**

---

## Sabse pehle: Setup (ek baar karna hai, coding nahi hai)

Ye accounts khud banao (AI nahi bana sakta, tumhe manually signup karna padega):

1. **Backblaze B2** — backblaze.com pe free account, ek bucket banao, "Application Key" generate karo (isse tumhe Key ID + Application Key milega, ye secret hai)
2. **GMI Cloud** — hackathon/generative AI provider ka API key (image/video/audio generate karne ke liye)
3. **Google AI Studio** — Gemini API key (planning/text ke liye — ye alag hai us Gemini se jo tum Antigravity mein coding ke liye use kar rahe ho)
4. **Supabase** — supabase.com pe free project (database + login/auth ke liye, khud SQL likhne ki zaroorat nahi)
5. **GitHub** — apna code yahin rakhna, taaki kabhi bhi kisi bhi machine/AI se continue kar sako

Sab keys ek `.env` file mein daaloge — AI ko bologe "in keys ko `.env` file mein daal do, code mein kabhi hardcode mat karna."

---

## MVP Scope (real, chhota, SaaS ki taraf pehla kadam)

Fancy tree-graph UI, multi-provider, teams/billing — sab baad mein. Pehle sirf itna kaam karna chahiye end-to-end:

> User login karta hai → ek brief type karta hai → AI ek image banata hai → wo image B2 mein save hoti hai → user ko dikhti hai apni history mein.

Isko poora karne ke baad hi agla feature add karna — kyunki ye "backbone" hai, baaki sab isi ke upar layer hai.

---

## Phase 0 — Project Skeleton

**Prompt Antigravity mein:**
```
Mujhe "Forkproof" naam ka ek full-stack project banana hai — Python FastAPI
backend + React frontend + Postgres (Supabase) database. Project structure
banao: /backend (FastAPI app), /frontend (React + Tailwind, Vite se), aur
root mein SPEC.md aur PROGRESS.md files (main inhe khud fill karunga).
.env.example file banao jisme ye placeholders ho: B2_KEY_ID, B2_APP_KEY,
B2_BUCKET_NAME, GMI_CLOUD_API_KEY, GEMINI_API_KEY, SUPABASE_URL,
SUPABASE_ANON_KEY. Basic "hello world" backend endpoint aur frontend page
banao jo ek dusre se baat kar sakein, taaki main test kar sakoon ki setup
sahi hai.
```

## Phase 1 — Login/Auth

```
Supabase Auth use karke email/password login-signup banao — backend mein
auth verify karne wala middleware, frontend mein login/signup page aur ek
protected "dashboard" page jo tabhi khule jab user logged in ho.
```

## Phase 2 — B2 Connection Test

```
Backend mein boto3 (ya B2 ka native SDK) use karke Backblaze B2 se connect
karo — .env se credentials lo. Ek test endpoint banao jo ek chhoti test
file B2 bucket mein upload kare aur uska URL return kare. Main isse Postman
ya browser se test karunga ki B2 connection sahi kaam kar raha hai.
```

## Phase 3 — Genblaze + Pehla Generation

```
Genblaze SDK install karo (pip install genblaze aur relevant provider
package jaise genblaze-gmicloud). Ek backend endpoint banao POST
/generate jo ek text prompt le, GMI Cloud ke through ek image generate
kare, us image ko B2 mein upload kare, aur Postgres mein ek "commits"
table mein entry save kare (columns: id, prompt, b2_url, provider,
manifest_hash, created_at, user_id, project_id). Commit insert karte
waqt user ka default project_id bhi fetch karna hai (query: projects table se
WHERE user_id = current user, limit 1 — signup trigger ne already ye bana
rakha hai). Bina project_id ke insert FAIL hoga kyunki schema mein ye
column NOT NULL hai. Response mein image URL wapas bhejo.
```

## Phase 4 — Frontend: Generate + History

```
Dashboard page pe ek text input aur "Generate" button banao jo /generate
endpoint call kare aur result image dikhaye. Uske neeche ek simple list
dikhao — user ki saari purani generations (commits table se), har ek
apna prompt, image thumbnail, aur date ke saath — sabse naya sabse upar.
```

**Yahan tak ban jaaye to tumhara real, kaam-karta MVP ready hai.** Isse deploy bhi kar sakte ho aur log dikha sakte ho. Iske baad ke phases isi ke upar features add karte hain.

---

## Phase 5 — Fork/Regenerate (yahan se "Forkproof" wala asli feature shuru hota hai)

```
Commits table mein ek column add karo: parent_commit_id (nullable, khud
commits table ko reference karega). History list mein har item ke saath
ek "Fork" button add karo jo us commit ka prompt copy karke naye generate
box mein daal de, aur jab naya generate ho to uska parent_commit_id purane
wale ki id ho. History view ko update karo taaki forks thoda indent
dikhein (parent ke neeche, thoda right shift) — abhi fancy graph nahi,
bas simple nested list.
```

## Phase 6 — Approve/Lock

```
Har commit pe ek "Approve" button add karo. Approve click hone pe: backend
us commit ke B2 file ko Object Lock ke saath ek naye "releases/" path pe
copy kare (retention: 30 din ke liye, testing ke liye), commits table mein
status column "approved" set kare. Approved items history list mein ek
lock icon ke saath dikhein.
```

## Phase 7 — Public Verification Page

```
Ek naya public route banao /verify/{commit_id} — login ki zaroorat nahi.
Ye page commit ka prompt, provider/model, generation date, aur manifest
hash dikhaye, taaki koi bhi ise dekh kar verify kar sake ki ye asset
kaise bana tha. Approved commit ke history item pe ek "Share" button add
karo jo ye link copy kare.
```

## Phase 8 — DAG Graph View (fancy UI ab yahan)

```
"reactflow" npm package install karo. History ko simple list ke bajaay
ek visual tree/graph mein dikhao — har commit ek node, parent-child
connections lines se, jaisa git graph hota hai. Node click karne pe
side panel khule jisme prompt, image preview, Fork aur Approve buttons
hon.
```

## Phase 9 — Canon Consistency Engine (The QA Loop)

```
Video/series generate karte waqt character consistency ke liye naya feature:
- Naya page: "Canon Vault" UI se canons + canon_references tables mein insert (text rules alag row, har reference image canon_references mein alag row).
- Flow: Genblaze generate call -> Google Gemini Vision QA check (Canon reference images + rules ke against) -> Score evaluate.
- Score >= 80: commit ka status 'passed_qa' set karo.
- Score < 80: failure reason ke saath auto-reprompt, max 2 retries (total 3 attempts). retry_count++.
- 3 attempts ke baad bhi fail: status 'rejected' set karo, UI mein Force Approve button dikhao.
- Reject hue intermediate (beech ke) attempts B2 ke '/temp/' prefix mein jaayein, ek B2 Lifecycle Rule laga do jo unhe 3 din baad automatically delete kare.
- User "Approve" click kare (draft ya passed_qa dono se) tabhi status = 'approved' aur B2 Object Lock lage.
```

## Phase 10 — SaaS Readiness (teams, billing, multi-tenant)

```
Projects (Universes) UI add karo: multiple projects create karne ka option,
project switcher dropdown navbar mein, rename karna. (Note: DB-level
default project pehle se Phase 0 se hi silently kaam kar raha tha, yahan
sirf UI expose ho raha hai). Teams table + team_members (role: viewer/
editor/approver/admin) add karo.
Stripe integration add karo — free tier (1 project) aur Pro tier
(unlimited, $X/mo) ke beech gate lagao.
```
GraphView.jsx mein commits fetch karte waqt, agar 150 se zyada commits
hain, sirf sabse recent 150 hi graph mein dikhao, aur upar ek chhota
note dikhao: "Showing 150 most recent generations." Poora account
data crash/slow hone se bachega tab tak jab tak hum isko properly
scope nahi kar dete (Phase 10 mein).
---

## Har Session Ka Rule

**Session shuru:** "SPEC.md aur PROGRESS.md padho, batao hum kahan hain aur agla step kya hai."

**Session khatam:** "PROGRESS.md update karo — jo abhi complete hua wo likho, jo phase agla hai wo likho, aur agar koi cheez adhoori chhodi hai to wo bhi note karo taaki agla AI session confuse na ho."

Isse Claude ka limit khatam ho jaaye to Gemini 3.1 seedha wahi se utha lega — koi context loss nahi hoga.