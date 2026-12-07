# CLAUDE.md — Hayyak (حيّاك)

Rules for every Claude Code session on this repo. **Read this file fully before doing anything.**

> **Five Claude sessions work on this repo at the same time**, one per teammate (Riyadh, Hisham, Obai, Khalid, Yasser).
> Your job is to build your teammate's part **without duplicating, overwriting or contradicting** the other four.

> **⚠️ Product pivot (8 Dec): read [`00-Idea/DECISIONS.md`](00-Idea/DECISIONS.md) before anything else.**
> HAYYAK by SYNTRA now replaces the operator's IVR layer (AI voice agent → live human with turn-based translation → ticket).
> Where DECISIONS.md disagrees with older docs or with the product rules below (visitor SIM, Hajj host dashboard), DECISIONS.md wins.

---

## 1. Start of every session (do this in order)

1. **Ask who you are working for** if the user hasn't said: Riyadh, Hisham, Obai, Khalid or Yasser.
2. **Read the context:** `00-Idea/README.md` → `00-Roles/README.md` → `02-Architecture/README.md` → `02-Architecture/API_CONTRACTS.md` → the README of every folder your teammate owns.
3. **Sync with the team's latest work:**
   ```bash
   git checkout main && git pull
   git log --oneline -20          # what the others merged recently
   gh pr list                     # open PRs: work in progress by the other Claudes
   gh issue list                  # requests and blockers between teammates
   ```
   (No `gh` CLI? Check the Pull requests and Issues tabs on GitHub, or ask the user to.)
4. **Check what is already done:** read the checklists (`- [x]`) in the other folders' READMEs and skim their code before writing anything that touches their area.
5. **Create your branch from the fresh `main`:** `feat/<teammate>-<feature>` (e.g. `feat/obai-intents`).
6. Tell the user in 2–3 lines what you found (recent merges, open PRs, what you'll do next).

## 2. Working alongside the other Claudes

### Ownership (who may edit what)
| Path | Owner |
|---|---|
| `00-Idea`, `00-Roles`, `01-Requirements`, `02-Architecture`, `CLAUDE.md`, `06-Demo/DEMO_SCENARIO.md` | Riyadh — lead & product owner |
| `03-Backend` (incl. `requirements.txt`, demo control endpoints) | Obai — backend lead |
| `05-Frontend` (incl. `package.json`, config, app shell, split view, host dashboard, visitor chat) | Hisham — frontend lead |
| `04-Agent`, `06-Demo` (data, tests), `05-Frontend/src/pages/demo` (presenter panel) | Khalid — AI agent & demo tooling |
| `07-Pitch`, `08-Brand`, `06-Demo/LANGUAGE_QA.md` | Yasser |
| **Shared** (PR + Riyadh approval): `02-Architecture/API_CONTRACTS.md`, `05-Frontend/src/shared/`, backend entry point (`03-Backend/app/main.py`) | all |

- **Edit only your teammate's folders.** Never edit, move, rename or reformat another owner's files, even to "fix" them.
- Need something from another part? **Open a GitHub Issue** assigned to its owner (`gh issue create --title "..." --assignee <user>`) and describe exactly what you need. Don't build it yourself.
- While you wait, **stub it inside your own folder** (e.g. a fake response that matches `API_CONTRACTS.md`) and mark it `// TODO: replace when <owner> ships <feature>`.

### Don't duplicate
- **Search before you create:** `git grep -n "<function or endpoint name>"` and check open PRs. If it exists or is in progress, use it or wait.
- **One source of truth per thing:** data store, operator simulator, API client and theme tokens each exist **once**. Import them; never copy them into your folder.
- Shared constants (status names, group id `alnoor`, persona numbers) come from the contracts, not from new definitions.

### Avoid conflicts
- **`API_CONTRACTS.md` is the agreement between all five sessions** (above all between Obai's backend and Hisham's frontend). Build exactly to it. To change a shape: propose it in a PR that updates the contract **and** tag the affected owners. Never change a shape silently.
- **Dependencies:** only Obai's session edits `requirements.txt`; only Hisham's session edits `package.json`. Others ask in an Issue/PR.
- **Pull `main` often** (at least before each PR) and rebase your branch: `git pull --rebase origin main`.
- **Small PRs, merged often.** A PR should do one thing and be reviewable in a few minutes.
- If a merge conflict touches another owner's file, **stop and ask the user**; don't resolve it by guessing.

### Leave a trail for the others
- **PR description** (always): what changed · what the other teammates need to know · any contract change · how to test.
- **Tick the checklist** items you completed in your folder's README in the same PR.
- New TODOs that affect someone else → an Issue, not a comment buried in code.

### Khalid's session (agent)
- `04-Agent` needs a new Python package? Ask Obai (owner of `requirements.txt`).
- The agent changes lines only through Obai's operator simulator functions; never touch the store directly.

### Yasser's session (pitch, brand, language QA, evidence)
- Works in `07-Pitch`, `08-Brand` and `06-Demo/LANGUAGE_QA.md` only; never edits code.
- Tests languages against the running app and reports weak replies to Khalid (agent owner) as Issues.
- Only languages marked ✅ in `LANGUAGE_QA.md` may appear in the pitch.

## 3. General rules

### Product rules (never break)
- **Scenario first:** if it doesn't serve a step in `06-Demo/DEMO_SCENARIO.md`, ask the user before building it.
- Line actions (top-up, activation) go **only** through the operator simulator. The AI never invents prices and never acts without the visitor's explicit "yes".
- Hayyak **never** collects biometrics, verifies identity or stores passports — not in code, not in UI copy.
- Lines with `consent: false` never show balance or usage to the host.
- **All data is fictional.** No real names tied to real numbers, no real personal data.

### Quality principles (see `02-Architecture`)
Quality over quantity · accuracy · **works without internet** · reliability · simple design and use.
- The core demo must run with **no internet and no LLM key**. The LLM only improves free text.
- Bundle fonts and assets locally; no runtime CDN dependency for the demo.
- Every language announced must be tested with real sentences.

### Code
- Stack: Python 3.9+ · FastAPI · in-memory store | React 18 · TypeScript · Vite. Don't change it without Riyadh.
- Code, comments, commits and branch names in **English**. Host UI in **Arabic (RTL)**. Visitor replies in the visitor's language + Arabic translation.
- Small, working changes. **Run the tests before every PR:** `python -m pytest -q` (repo root).
- No secrets in Git: keys go in `.env` (see `.env.example`). Never commit `.env`.
- No files over 50 MB. Logos come from `08-Brand/final/` only; never use `08-Brand/references/` in the app.

### Git
- Branch: `feat/<teammate>-<feature>`, `fix/<teammate>-<bug>`, `test/<teammate>-<area>`
- Commit: short imperative English (`Add top-up button to alerts`)
- Flow: branch → test → PR → one review (another teammate, within 15 min) → **Hisham merges**
- `main` must always run the demo. Never push directly to `main`. Never force-push shared branches.

## 4. When to stop and ask the user
- The task needs a change in another owner's folder or a shared file.
- The contract seems wrong or incomplete.
- A feature isn't in the scenario, or would take more than ~1 hour.
- You find that another session already built (or is building) the same thing.
- Anything irreversible: deleting files, rewriting history, changing the stack.

## 5. End of every session
1. Tests pass; your branch is pushed and the PR is open (or merged).
2. Checklist ticked in your folder's README.
3. Tell the user: what's done, what's left, and anything the other teammates must know.
