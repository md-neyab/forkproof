# Forkproof

**Forkproof version-controls AI generations like Git — but it doesn't just track history, it enforces it. Every fork, every retry, every self-correction is automatically verified against your rules and permanently locked as proof.**

Built for the [Backblaze Generative Media Hackathon](https://backblaze-generative-media.devpost.com/) using **Backblaze B2**, the **Genblaze SDK**, and a cool multi-provider AI pipeline.

---

## The Problem We're Solving

Generating AI media can get messy. You often generate dozens of images, tweak prompts, and completely lose track of what prompt made which picture. Even worse, if you need to prove to a client that you actually generated an image, you have no solid proof or history to back it up. 

Forkproof fixes this by treating AI generation just like software engineering. Everything is versioned, every remix is tracked back to its parent, and approved releases are locked safely so nobody can tamper with them. But we go a step further: it's not just a history tracker, it's a strict compliance pipeline. We automatically grade and fix your generations against your project's rules before they ever get approved.

## Core Features

- **Generate & Track** — Every single AI generation is saved as a "commit" with all the details attached (prompt, which AI provider was used, and a secure hash).
  *Example: An agency generates 50 logo variations. Instead of losing track of which prompt made which logo, they can click any image and instantly see the exact prompt and model used to create it.*

- **Forking (Branching)** — Want to try a different color on an old generation? Just fork it! The new image is linked to the old one, building a nice visual history tree.
  *Example: A creator likes a generated character but wants them standing in the rain. They fork the original image, add "in the rain" to the prompt, and the app visually links the two versions together.*

- **Approve & Lock Down** — When you approve a generation, we copy it to a special Backblaze B2 folder with **Object Lock** turned on for a strict 30-day period. This makes it impossible to delete or tamper with.
  *Example: A freelancer delivers a final asset to a corporate client. They click 'Approve', locking the file in B2 so they have legally undeniable proof of when and how the asset was created.*

- **Verification Pages** — You can share a public, no-login link (`/verify/:id`) to prove your asset's history. This link never breaks or expires because our backend instantly generates a fresh, secure URL every time someone opens the page.
  *Example: A regulatory body asks for proof that a submitted photo is AI-generated. You just send them the public link, and they can see the exact model, prompt, and cryptographic hash instantly.*

- **AI-Enhanced Prompts (Auto-Fix)** — If your prompt fails our "Canon" rules (more on that below), our backend AI steps in, automatically rewrites your prompt to fix the mistakes, and tries again! We save this rewritten prompt as the `final_prompt` and show it transparently in the UI.
  *Example: A user types "A cyberpunk car", but forgets the project rule "must be neon green". The AI automatically rewrites the prompt to "A cyberpunk car, colored neon green" and generates a compliant image on the next try.*

- **Canon Rules Engine** — You can set strict rules (text and reference images) for a project. Every generation is automatically graded by a Vision AI (Groq Llama). If it fails, the AI fixes it and retries. (You can also delete a Canon from your dashboard later—don't worry, the actual reference images stay safely locked in B2 for compliance, we just hide it from future use).
  *Example: You set a rule that your brand mascot always wears a red jacket. Generate 10 variations for a campaign — Forkproof automatically rejects and fixes any version where the AI accidentally drew a blue jacket, without you having to manually check each one.*

- **Lineage Graph** — A beautiful, interactive graph that shows how all your ideas and branches connect together. We added an instant in-memory cache and a smart 150-node limit so the graph loads fast and never crashes your browser.
  *Example: An art director wants to see the creative journey of a campaign. They open the graph and visually trace how a rough sketch evolved through 15 different forks into the final approved poster.*

- **Projects (Workspaces)** — Organize your generations into separate projects. Switch between them from the navbar, and everything (generations, history, canons) stays scoped to whichever project is active. Every account gets a default project automatically on signup.
  *Example: A freelancer is juggling work for Nike and Adidas. They switch to the "Nike" project in the navbar, and their feed instantly filters to only show Nike generations and Nike rules, keeping client data strictly isolated.*

- **Model Choice & Multi-Provider Resilience** — You can manually pick your model (Auto, NVIDIA, or Hugging Face). Even better, if NVIDIA goes down or times out, the backend automatically falls back to Hugging Face so you never lose a generation!
  *Example: You're working on a tight deadline and the primary AI provider goes down. Instead of getting a crash error, Forkproof seamlessly routes your prompt to a backup provider and delivers your image anyway.*

## How We Nailed the Hackathon Requirements

| Requirement | What We Built |
|---|---|
| **Deep Backblaze B2 Integration** | We separate your drafts from your releases. Releases and Canon images are stored using **Object Lock**. We also generate fresh URLs on every request so public links never expire! |
| **Genblaze SDK Usage** | Every generation call goes through a Genblaze `Pipeline`. The SDK also generates the super-important SHA-256 hash (provenance manifest) for every run. |
| **Focus on AI Media** | The entire app is built around generating, versioning, and verifying AI media. No manual uploads for generations! |

## Our Tech Stack

- **Backend:** Python, FastAPI, Genblaze SDK, boto3 (for Backblaze)
- **Frontend:** React (Vite), React Flow (for the cool graph), standard CSS
- **Database & Auth:** Supabase
- **Storage:** Backblaze B2
- **AI Models:** NVIDIA NIM (our primary FLUX model), Hugging Face (our fast FLUX fallback), and Groq (Llama vision model for grading images and rewriting prompts).

## How to Run It

### 1. What You Need
- Python 3.11+ and Node.js 18+
- A Backblaze B2 account (create a private bucket with Object Lock enabled)
- A Supabase project
- Free API keys from NVIDIA NIM, Hugging Face, and Groq.

### 2. Database Setup
Just run `schema.sql` inside your Supabase SQL Editor. It sets up all the tables and security rules you need in one click.

### 3. Environment Variables
Copy `.env.example` to `.env` in the `/backend` folder and fill in:
```
B2_KEY_ID=
B2_APP_KEY=
B2_BUCKET_NAME=
NVIDIA_NIM_API_KEY=
HUGGINGFACE_API_KEY=
GROQ_API_KEY=
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
```

And in `/frontend/.env`:
```
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```

### 4. Start the Servers

```bash
# Start the Backend
cd backend
python -m venv .venv
.venv/Scripts/activate   # (or 'source .venv/bin/activate' on Mac/Linux)
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# Start the Frontend
cd frontend
npm install
npm run dev
```

Finally, open `http://localhost:5173` in your browser!

## A Few Known Limitations
- Sometimes, the AI's safety filter hands us a blank black image when we retry a generation. We try to handle it gracefully, but it might eat up a retry attempt.
- The AI grading (Vision QA) is based on AI judgment, so it's not a perfect science. Sometimes it might disagree on edge cases (like calling "navy blue" just "blue").
- The NVIDIA NIM free tier can get congested. That's exactly why we built the Hugging Face fallback system!

## Feedback for the Sponsors
We took notes while building this! Check out [`FEEDBACK.md`](./FEEDBACK.md) for some friendly, real-world thoughts on the Genblaze SDK and Backblaze B2.

## License
Built for the Backblaze Generative Media Hackathon, 2026.