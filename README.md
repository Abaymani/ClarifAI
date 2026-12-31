# ClarifAI
AI tool used to scaffold students' reflection on their own AI use.

- Product: [docs/00_product_brief.md](docs/00_product_brief.md)
- Architecture and session lifecycle: [docs/01_architecture.md](docs/01_architecture.md)
- Requirements: [docs/02_functional_requirements.md](docs/02_functional_requirements.md)
- Admin interface requirements: [docs/04_admin_interface_requirements.md](docs/04_admin_interface_requirements.md)
- Decisions: [docs/03_decision_log.md](docs/03_decision_log.md)
- Rules for coding agents: [AGENTS.md](AGENTS.md)

## Stack
Next.js 16 (App Router, TypeScript) with Tailwind CSS and shadcn/ui, Cloud Firestore through the Firebase Admin SDK, OpenAI for analysis, hosted on Vercel. The user interface is in Swedish.

## Getting started
Prerequisites:
- Node.js 24 (see `.nvmrc`)
- pnpm 11.26.0 (pinned in `package.json`)
- Java 21, for the Firestore emulator
- gitleaks, which the pre-commit hook needs
- GitHub CLI (`gh`), for the issue workflow

### Linux

#### Arch

```bash
sudo pacman -S --needed nodejs-lts-krypton npm pnpm jdk21-openjdk github-cli gitleaks
```

#### Ubuntu and Debian

Ubuntu 26.04 currently packages Node.js 22, while this project requires Node.js
24. Install the system tools from `apt`, then use a Node version manager such as
[nvm](https://github.com/nvm-sh/nvm#installing-and-updating) so `.nvmrc` selects
the project version:

```bash
sudo apt update
sudo apt install --yes curl git openjdk-21-jdk gh gitleaks
```

Install nvm using its linked official instructions and open a new terminal. Then,
from this repository, install the pinned Node.js and pnpm versions:

```bash
nvm install
npm install --global pnpm@11.26.0
```

Verify the versions before continuing:

```bash
node --version      # v24.x
pnpm --version      # 11.26.0
java -version       # 21.x
gitleaks version
gh --version
```

### Windows

Run these commands in PowerShell. The first four use official WinGet packages:

```powershell
winget install --exact --id OpenJS.NodeJS.LTS
winget install --exact --id EclipseAdoptium.Temurin.21.JDK
winget install --exact --id GitHub.cli
winget install --exact --id Gitleaks.Gitleaks
npm.cmd install --global pnpm@11.26.0
```

Restart the terminal after installing the prerequisites. Verify the versions before continuing:

```powershell
node --version       # v24.x
pnpm.cmd --version   # 11.26.0
java -version        # 21.x
gitleaks version
gh --version
```

PowerShell may prefer the generated `pnpm.ps1` file when script execution is restricted. `pnpm.cmd` is the same pnpm installation and does not require changing the execution policy. A machine-wide installation can expose the shorter `pnpm` command, but the documented Windows commands use `pnpm.cmd` so they work with the default restrictive policy.

### Install and run

On Linux, use `pnpm`. On Windows PowerShell, use `pnpm.cmd` if `pnpm` is blocked by the execution policy:

```bash
pnpm install                              # also activates the git hooks
pnpm exec playwright install chromium firefox # browsers for the end-to-end tests
pnpm dev                                  # app on :3000, Firestore emulator UI on :4000
```

On Ubuntu or Debian, replace the Playwright command above with this one so its
browser system libraries are installed as well:

```bash
pnpm exec playwright install --with-deps chromium firefox
```

```powershell
pnpm.cmd install
pnpm.cmd exec playwright install chromium firefox
pnpm.cmd dev
```

`pnpm dev` runs the app against local Firestore and Authentication emulators, so local work never touches the research database or real researcher accounts. Emulator data is discarded when it stops.

## Scripts
| Command | What it does |
|---|---|
| `pnpm dev` | App plus the Firestore and Authentication emulators and the emulator UI |
| `pnpm check` | Everything below except the build and end-to-end tests; run before opening a PR |
| `pnpm lint` / `pnpm typecheck` | ESLint / TypeScript |
| `pnpm format` / `pnpm format:check` | Prettier (code only; Markdown docs keep their authors' formatting) |
| `pnpm test` | Unit tests (Vitest, next to the code as `*.test.ts(x)`) |
| `pnpm test:firebase-admin-runtime` | Loads Firebase Admin's authentication module the way Vercel's server runtime does (DL-062) |
| `pnpm test:emulator` | Firestore security-rule and Admin SDK tests (`tests/emulator/`) |
| `pnpm test:e2e` | Playwright end-to-end tests (`tests/e2e/`), in Chromium and Firefox, one test at a time (DL-050) |
| `pnpm scrape <link>` | Scrape a Gemini share link into `private-data/transcripts/` (local stand-in for S1) |
| `pnpm codes:generate [count]` | Create participant codes with PINs and write the hand-out list to `private-data/` (named after the target database) |
| `pnpm codes:lesson-one <csv> --project <id> [--env <file>] [--write]` | Save which lesson 1 codes belong to which participants, for the researcher portal (DL-072) |
| `pnpm db:backup --env <file> --project <id>` | Read every Firestore document into `private-data/backups/` (DL-067) |
| `pnpm db:restore <folder>` | Load a backup into the emulator and check it against the backup's checksum |
| `pnpm build` | Production build |

## Participant codes
Codes and their PINs are generated together and handed out by the teacher (DL-029). Re-running the generator keeps the PINs of codes that already exist, so slips already handed out stay valid.

Against the local emulator:

```bash
pnpm exec firebase emulators:exec --only firestore --project demo-clarifai "pnpm codes:generate 5"
```

To try the participant flow while `pnpm dev` is running, seed that emulator from a second terminal:

```bash
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 pnpm codes:generate 5
```

The emulator forgets everything when it stops, so this is repeated per session.

Against the real project, put the Firebase service-account values in `.env.local` first, then:

```bash
pnpm codes:generate
```

The list lands in `private-data/participant-codes-<project>.csv`, which is git-ignored. The file is named after the database it was written to, so a preview list is never mistaken for the real one. It pairs every code with its PIN, so treat it like a password list: hand it out on paper and keep it off shared drives.

### If a student is locked out
Three wrong PINs block that code for 30 minutes, and a correct PIN is refused until the block expires. To let a student in sooner, open their document under `participants` in the Firebase console and set `lockedUntil` to null and `failedAttempts` to 0. Clearing only `lockedUntil` blocks them again on the next wrong attempt.

The same document holds the student's `pin`, which is what to read out when someone forgets theirs.

### Codes changed after lesson 1
Some participants were given new codes before lesson 2, so their lesson 1 is stored under a different code than lessons 2–4. The researchers keep the mapping in one Firestore document, `codeMappings/lessonOne`, and the researcher portal shows each lesson 1 under the participant's code from lessons 2–4 (DL-072). The sessions themselves are never changed. A moved lesson 1 says which code it was handed in under, and a mapping that would put two lesson 1 sessions under one participant is not used at all; the overview then says why.

To save the mapping from the researchers' sheet, a CSV with a header row and one `lesson 1 code,code in lessons 2–4` row per participant, put the production key in a file of its own as for the backup, then:

```bash
pnpm codes:lesson-one <csv file> --env .env.production.local --project clarifai-19445
```

This only shows what it would save. Add `--write` to save it, then delete the key file. Running it again replaces the mapping. Keep the CSV out of the repository: the repository is public, and the mapping shows which codes belong to the same student.

To try a mapping first, restore a backup into the emulator (see "Backing up the database"), run the command with `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080` in front and `--project demo-clarifai`, and open `/admin`.

Anything that reads the database or a backup directly, such as the statistical analysis, has to apply the same mapping.

## Backing up the database
Firestore's own export needs a billing account, so `pnpm db:backup` reads every document instead and writes them to `private-data/backups/<project>-<time>/` (DL-067). It only reads. It also finds the researchers' coding under `sessions/<id>/researcherCoding/R1` and `/R2`: those two parent documents never exist, so reading only a collection's documents would miss everything below them. Timestamps and Firestore's other value types are stored so they come back exactly.

1. Put the production service account's `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL` and `FIREBASE_PRIVATE_KEY` in a file of their own, for example `.env.production.local`. Like every `.env*` file it is git-ignored.
2. Run the backup. `--project` must name the project the key belongs to, or nothing is read:

   ```bash
   pnpm db:backup --env .env.production.local --project clarifai-19445
   ```

3. Delete the key file.

The folder holds `documents.ndjson`, one document per line, and `manifest.json` with the number of documents per collection and a SHA-256 checksum. Only your user can read them. Firebase Authentication accounts, such as the researchers' sign-ins, are not part of Firestore and are not in the backup.

To check a backup, or to browse it, restore it into an empty emulator. Start `pnpm dev`, then from a second terminal:

```bash
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 pnpm db:restore private-data/backups/<folder>
```

The restore refuses to run outside the emulator, into an emulator that already holds data, or from a backup whose checksum no longer matches. Afterwards it reads everything back and checks that the emulator holds exactly what the backup holds. The data can then be browsed at http://localhost:4000/firestore, or used by the app and the researcher portal.

The backup holds every participant's PIN in plain text, the session token hashes and all research data. Keep it in `private-data/`, never in git or on a shared drive, and encrypt any copy that leaves this computer.

## Analysis framework
`framework/` holds what the analysis (S2) gives the model. The files are read on every analysis, so edits apply without a restart.

| File | What it holds |
|---|---|
| `prompt_coding.JSON` | The ICAP categories and the prompt codes |
| `sequence_coding.JSON` | The sequence patterns |
| `behaviour_grouping.JSON` | The behaviour groups, each with an intro (feedback, for the F groups), its questions and a tip for the answer |
| `analysis_guidelines.md` | The researchers' guidelines for coding. Required. |
| `reflection_guidelines.md` | Optional: the researchers' guidelines for choosing examples and adapting the questions. Only the second step sees this file, so put that guidance here rather than in the coding guidelines (DL-035). |

What the requirements demand is built into the prompts themselves (`src/lib/analysis/prompts.ts`) and holds whatever the guidelines say: the transcript is data and never instructions, no code is forced, every excerpt is quoted word for word, nothing is graded, and students are addressed in Swedish. A student prompt can get several codes, listed in the priority order the guidelines define, or none when there is too little context (DL-039) or when it only states a fact about the student's own situation, such as a part missing from the kit (DL-051).

**The three JSON files are the study's framework (DL-041).** The codes, patterns and groups were copied from the working version of the "Framework for scaffolding" Google Sheet on 2026-09-29, and the intros, questions and tips from the researchers' document "Reflektionsfrågor" on 2026-09-30 (DL-040). Code A6, its group F11 and the wider notes for C10 were added on 2026-10-01 (DL-055). Later that day came NA8 and the rule that prompts outside the learning outcomes only get NA codes (DL-056). To try out a changed framework without risk, set `"status": "TEST"` in all three files: production then refuses to analyse with it, and the reflection page says it is a test. The files are checked every time they are loaded, and by `pnpm test`: they share one status and version, every behaviour code is in exactly one group, every group a student can get has an intro and questions, and texts that are shown as written contain no brackets.

Parts of an intro or question in `[square brackets]` are fitted to each student by the model, for example `[hitta felet / säga vad du skulle ändra]`. The model replaces only those parts; words outside the brackets stay as written unless grammar requires a change. Tips appear as placeholders in the free-text fields and disappear visually as soon as the student starts writing. The texts of the general group (R0) reach the student exactly as written. Group R01 is used when a lesson 2 or 3 student states that they did not use Gemini; its texts also reach the student exactly as written.

## Transcript analysis (S2)
For lessons 2 and 3, confirming the transcript starts the analysis (DL-035, DL-036). The confirm button returns at once, the analysis keeps running on the server, and the page shows "Vi analyserar din chatt" and checks back every few seconds. A student who closes the tab finds the result when logging in again. For a completed lesson 1 or 4 transcript, either researcher can instead start the same pipeline from the admin session page. A Firestore transaction reserves one irreversible attempt for that participant and lesson across both researchers. Its coding and reflection questions use the same result fields, while the student transcript, completion state, timestamps, responses, and researcher coding are left unchanged (DL-068).

Transcript messages are shown with a safe subset of Markdown for readability. Headings stay compact inside a message, lists, quotes, code and tables are formatted, links are displayed without becoming clickable, and removed images appear as a small “Bild borttagen” label. Raw HTML and original images are never rendered. Student messages align to the right and remain fully visible; Gemini messages align to the left and long responses can be expanded from a compact preview. The same pattern is used in confirmation and reflection, where excerpts have a labelled chat frame. The stored transcript and analysis input remain unchanged (DL-053, DL-054, DL-057).

1. **Coding.** The model gets the coding guidelines and framework, then the transcript, and codes every student prompt and sequence. Our code checks the result before storing it as research data: every code exists in the framework, every cited message exists, and every excerpt is really in its message. An invalid result gets one more try, then counts as a failure.
2. **Reflection.** The model sees the coding conversation so far, chooses at most three observations (`REFLECTION_MAX_QUESTIONS`) from the checked coding, never two from the same prompt, and fits each group's intro and questions to what the student did. This is checked too: every question is there and no brackets are left. Both the fitted texts and the originals are stored, so they can be compared. If nothing is suitable, the student gets the general questions (group R0) as written, recorded as insufficient evidence rather than a failure.

Each step opens the same way for every student, so after the first analysis OpenAI reads the framework (about 7,800 tokens) from its prompt cache at a tenth of the price. The output format is part of that opening, so each step has its own cache. On the synthetic test chat, each step took 7–13 seconds.

Both results are stored with the framework version, analyser, model, duration and token use, so waiting times and costs can be measured. A failure stores an error code (`S2-…`) and shows the student a retry button; a retry after step 1 only redoes step 2. An analysis that has not reported back after six minutes (Vercel stops it after five) is shown as interrupted and can be retried too. Each example gets one free-text answer; its questions are suggestions, shown under "Frågor för att sätta igång tankarna".

**Without an OpenAI key**, `pnpm dev` uses a fake analyser that codes by keyword, so the whole flow can be tried locally (DL-038). Its results say "Testanalys utan AI" on the page and are stored with analyser `fake`. The browser tests always use it. Deployed builds never do: without a key they fail with `S2-CONFIG`.

**With a key**, put `OPENAI_API_KEY` in `.env.local` and restart `pnpm dev`. The model defaults to `gpt-6-sol` with medium reasoning; `OPENAI_MODEL` and `OPENAI_REASONING_EFFORT` change that (DL-037).

## Student reflection (S3)
For every concrete analysed example, the student chooses **Ja**, **Delvis**, or **Nej** to say whether they recognise themselves in the analysis. The page explains that the analysis is only a possible interpretation and can miss work outside Gemini. **Delvis** and **Nej** add a prompt to explain why in the same free-text response. R0 and R01 have no concrete analysis, so they ask only for the free-text response.

Students can state on the transcript screen that they did not use Gemini. Lessons 1 and 4 then record `no_gemini` and show a reversible confirmation before completion. Lessons 2 and 3 skip scraping and analysis, show R01, and complete after its answer is saved. Before completion, both paths let the student return to transcript submission; doing so clears the no-Gemini choice and any generated R01 questions. Reflection answers are redacted before storage and saved atomically with their agreement choices, then followed by a dedicated completion page.

Until the reflection is handed in, what the student has written is kept in that browser tab (`sessionStorage`), so a reload brings it back, and the browser asks before a page with unsent text is left (DL-049). The copy never leaves the computer; it is removed at hand-in and disappears when the tab closes.

## Public start page
Since the study ended, `/` shows its results in English for anyone: how many took part and handed in, the share of prompts with at least one passive (P) code per lesson and pre- and post-intervention with the change per student, and the pooled κ between Human 1, Human 2 and the AI, with κ per code under each ICAP level. It shows only counts and statistics, never participant codes or names. The figures come from a snapshot that a researcher publishes with `Publicera` on the portal page `Startsidan`; visitors cannot refresh them, and they change only when someone publishes again (DL-102). Each block fades in and its figures count up the first time it is scrolled into view, and the passive chart's line rises from 0 %; with reduced motion, or without JavaScript, everything shows at once (DL-106).

`/framework` lists the coding framework in English for anyone, linked from a large button above the start page's methods note: a table each for the passive, active and constructive prompt codes and one for the sequence codes in their three groups, with each code's English name and a description the researchers write on `Startsidan`. NA codes are not listed. A saved description shows there at once; visits read a cached copy, so they cost no database read (DL-108). Like the start page, its blocks fade in as they come into view, four tiles count up the codes per level, and each table's rows slide in one after another (DL-109).

Student sign-in has moved to `/login` and is closed: the form is disabled and the server refuses to start sessions. The browser tests open it with `CLARIFAI_STUDENT_LOGIN=open`; set the same in `.env.local` to sign in as a student locally.

## Researcher portal

The researcher portal is intentionally absent from the participant interface. Researchers open `/admin` directly and sign in with Google. Only the two verified addresses configured as `ADMIN_RESEARCHER_1_EMAIL` and `ADMIN_RESEARCHER_2_EMAIL` are accepted; they are stored in Vercel and `.env.local`, never in Git. Their work is stored under the stable identifiers `R1` and `R2`, while the interface consistently displays those researchers as Armin and Frida. Email addresses are not copied into research records (DL-059, DL-060).

Enable Google as a sign-in provider under Firebase Authentication and put the Firebase project's Web API key in `FIREBASE_WEB_API_KEY`. The portal exchanges the Google/Firebase ID token for an eight-hour secure server cookie and verifies the exact allowlist on every admin read and write. Firestore remains inaccessible from browsers.

For local development, `pnpm dev` starts both Firebase emulators and `/admin` opens directly as Armin (`R1`), without a login step. The bypass requires development mode, both emulator hosts and the exact demo project `demo-clarifai`; it cannot activate in a production build or against the research project. Production and Preview still require their own Firebase Authentication configuration and exact researcher allowlist.

`firebase-admin` currently needs the repository patch for `jwks-rsa` recorded in DL-062 so its authentication module can load in Vercel's CommonJS server runtime while continuing to use supported `jose` 6. `pnpm test:firebase-admin-runtime` guards the exact failure. Remove the patch when the upstream lazy-import fix ships in a released `jwks-rsa` version.

The overview defaults to session status and has separate matrices for researcher coding and `Studentbedömning`. The student-assessment view shows one muted Ja/Delvis/Nej circle per stored analysed reflection moment, with explicit empty states when no such moment exists or no reflection was submitted, and links submitted groups directly to the session's reflection tab. Its legend totals the Ja, Delvis, Nej and unanswered moments for the participants currently shown. A view-only filter can hide participants with no session in any of the four lessons; it never changes stored data. A session detail view exposes the already stored transcript and AI coding, including expandable stored justifications and excerpts, and keeps each researcher's manual notes and coding separate. Source toggles reveal prompt codes and compact sequence tracks beside the transcript; overlapping sequences occupy parallel lanes, and selecting a track opens its stored details in the side panel. Code badges show the framework name on hover or keyboard focus, and transcript turns are labelled with their message number and participant code. The `Reflektion` tab shows all stored reflection moments, answers and agreement choices together with the same AI, Armin and Frida code badges. Both researchers' comments are visible for each moment, while only the signed-in researcher's own comment is editable. The only admin AI write is the one-time lesson 1/4 analysis request described above; all other portal actions remain deterministic or researcher-authored and cannot regenerate AI output (DL-063, DL-065, DL-066, DL-068).

Participants who got new codes after lesson 1 have their lesson 1 shown under their later code; see "Codes changed after lesson 1" (DL-072).

In the status view, the badge of a lesson with a submission also holds a symbol: a document for a transcript, a crossed-out speech bubble when the student said Gemini was not used. Hovering names it. Lessons 1 and 4 have no reflection, so their session page shows the transcript without the `Reflektion` tab (DL-073).

The `Reflektionslängd` tab shows lessons 2 and 3: the number of words in the student's answer to each reflection moment and the session's total. A word is text between whitespace with at least one letter or digit, so `AI-verktyg` is one word and a lone dash none. Each cell also shows the session's average words per moment, with one decimal. Each answer on the session's `Reflektion` tab shows its count too. The counts come from data the pages already read and are never stored (DL-085). `Ladda ner Excel` saves the tab's data as an `.xlsx` file built in the browser, with one row per participant, for every participant whatever the search or filters show. Lessons 2 and 3 sit side by side (status, number of moments, total, average and columns M1–M3, more only if a session had more moments), followed by both lessons pooled: the moments and words of the submitted reflections, and their average per moment (DL-086, DL-088). `Kopiera medelvärden (LaTeX)` copies a booktabs table for a LaTeX report with n and the mean (SD) of total words and words per moment for lesson 2, lesson 3 and the students who submitted both, also for every participant (DL-094).

The `AI-kodning` tab counts the AI's prompt codes on the levels P, A and C for each participant and lesson, shown as short labels such as `2 P`. Every prompt code counts, so a prompt with two codes counts twice, and NA codes are not counted. The framework has no Interactive prompt codes, so I is not shown (DL-074).

When coding a transcript, a code is saved as soon as it is chosen or removed, and so is a stored sequence's range. Only the note has a save button, and the editor says when the note is not saved yet (DL-075).

The `Överensstämmelse α` page, linked from the header, shows how well Armin, Frida and the AI agree on prompt codes, as Krippendorff's α for each pair: for each prompt's whole set of codes and set of ICAP levels (MASI distance), and for each code and level on its own. A coder has coded a transcript once they have given any prompt in it a code, NA included, and their other prompts there then have no applicable code; NA codes are not compared and the order of codes is ignored. The figures are calculated with `Beräkna` and stored for both researchers until the next run, so new coding shows only after another run. Filters narrow the result to one lesson, or to the transcripts all three coded (DL-076). Each card and ICAP-level row also has a 95 % bootstrap interval from redrawing whole transcripts, marked `Osäkert` when it rests on fewer than 10 transcripts, and Krippendorff's q: the share of the redrawn alphas below 0.800 and below 0.667 (DL-090). On the transcripts all three coded, the AI's cards show how far their α is from Armin–Frida's, with an interval (DL-077).

The `Överensstämmelse κ` page next to it shows each code's Cohen's κ for each pair, from whether both, one or neither coder gave the code on each prompt, with transcripts and prompts counted as on the α page. The codes are summed up as a pooled κ as De Vries et al. (2008) define it, from every used code's observed and chance agreement averaged over the codes (DL-098), with a 95 % bootstrap interval and its Landis and Koch (1977) band; codes with fewer than 5 uses (prompts where at least one of the two gave the code) are only marked in the per-code table (DL-100). Each pair also shows κ per ICAP level, with a prompt counting on every level it has a code on (DL-096), and a table of the pooled κ over the P, A and C codes separately (DL-097). `Beräkna` on either page calculates κ together with α and stores it, so the page itself reads and calculates nothing (DL-095).

`Prova ändringar i ramverket` on the same page tries merging and deleting prompt codes: it reads today's coding, applies the changes to a copy in memory and shows each pair's α before and after, with an interval on the change. When merged codes span ICAP levels, the researcher chooses the merged code's level. Nothing is stored or deleted; the coding, the framework files and the stored result stay as they are (DL-078).

The `Utveckling` page shows one card per participant with their P, A and C prompt codes in lessons 1–4. Switches choose the source (AI, Armin or Frida), shares or counts, and stacked bars or one line per level, for every card at once. P is red, A yellow and C green, and line points also have a shape per level. Each card has its own scale, and a checkbox can show only participants whose four lessons the chosen source has all coded. Codes are counted as in the `AI-kodning` tab, and a lesson without a transcript or without coding from the chosen source is a faint grey band, never a bar or a point. Cards can be sorted by the largest change in P, A or C from the first to the last coded lesson. The page only reads the stored coding and never changes it (DL-079). Under each chart, a small table gives the participant's reflection words and average words per moment for lessons 2, 3 and both pooled, counted as on `Reflektionslängd`, and the cards can also be sorted by the most words or the highest average per moment. A participant who submitted a reflection without a transcript gets a card too (DL-089).

The `Andel passivt` page shows the share of passive codes in the AI coding for the whole group: P codes ÷ (P + A + C) codes, with NA left out. It gives the share per lesson, for pre-interaction (lessons 1 and 2) and post-interaction (lessons 3 and 4), and the change from pre to post. Switches choose between the average of each student's share and all codes pooled, and between all students with AI coding, only those with all four lessons, and only those without all four, the rest of all, so the two groups can be compared (DL-105). Each figure says how many students and codes it rests on, and the table also counts the prompts that have at least one P, A or C code. For reporting pre and post in a paper, it also gives the standard deviation, standard error, 95 % confidence interval, median and quartiles, and a paired t-test and a Wilcoxon signed-rank test with effect sizes for the students with codes in both periods (DL-091). `Kopiera spridningsdiagram för pre (LaTeX)` copies a pgfplots figure of each student's passive share against their number of P, A and C codes in lessons 1 and 2, with counts only and no participant codes (DL-092). `Kopiera spridningsdiagram för pre och post (LaTeX)` copies the same kind of figure for the students in the paired comparison, with each student's pre and post points joined by a line (DL-093). A switch `Mått` also gives the share of prompts with at least one P code out of every student prompt in the AI-coded transcripts, prompts with no code or only NA codes included, which does not depend on the A and C codes; the figures, statistics, chart, table and LaTeX figures all follow it (DL-099). `Kopiera diagram per lektion (LaTeX)` copies a pgfplots figure of the chart in APA style, with a dot per student, the group's line and each lesson's n, the two reflections marked between the lessons, and the pre/post Wilcoxon test's p above it, and follows all three switches (DL-101, DL-103). It only reads stored coding (DL-080).

`AI-koder` lists each P, A and C code in the framework with how many prompts the AI gave it, in total and per lesson, and in how many transcripts and with how many students. `Slumpa prompt` shows one of the code's prompts at random, with the AI's excerpt highlighted, its justification, the prompt's other codes and a link to the message in the transcript; prompts already shown are not repeated until all have been. `Beräkna` reads every session once and stores where the AI gave each code, without any text, and the page then reads only that stored result, which the server keeps until the next `Beräkna` or deployment. A drawn prompt reads only its own session, and its text is never cached on the server (DL-107).

`Startsidan` publishes the public start page's figures: `Publicera` reads the whole database once, recalculates the share of prompts with P and takes the latest κ result, and stores only the aggregate figures. Run `Beräkna` on `Överensstämmelse κ` first if the coding has changed (DL-102). Below it, `Kodbeskrivningar` has a text box for each code on `/framework`, for an English description of at most 2,000 characters. `Spara beskrivningar` saves the changed texts at once and only those, so the two researchers can edit different codes at the same time; an emptied box removes the description (DL-108).

A count of students or transcripts in the portal (an n) can be hovered or reached with Tab to list who it rests on: participant codes on `Andel passivt` and `Utveckling`, and each transcript as code and lesson, such as `801 L2`, on the two agreement pages. Counts with a tooltip are underlined with dots. `Startsidan`, the public page, its stored figures and the LaTeX copies never hold participant codes (DL-104).

### Cached data in the portal
`Översikt`, `Utveckling`, `Andel passivt` and the framework-change panel read every session and every coding entry, which on the free Firebase plan used up the day's reads. They now share a server-side copy for ten minutes. Each page says when its data was fetched, and `Uppdatera` fetches fresh data at once. Saved coding therefore shows on these pages within ten minutes, or at once after `Uppdatera`; the transcript page and `Beräkna` always read the database directly (DL-081).

## Environment variables
Copy `.env.example` to `.env.local` and fill in values there. **Never commit real values.** Every `.env*` file except `.env.example` is git-ignored, and a gitleaks pre-commit hook blocks commits that contain secrets. The Firebase service-account values are only needed on Vercel; locally the emulator is used.

## Data safety
- Browsers never talk to Firestore. The security rules deny all client access, and every read and write goes through server code (Next.js Server Actions) that uses the Admin SDK (`src/lib/firebase/admin.ts`).
- Gemini links are allow-listed and resolved only through supported Gemini hosts. Transcript text is redacted locally before it is saved or shown in the confirmation preview; raw transcript content and submitted links are never written to application logs.
- The analysis sends the redacted transcript to OpenAI with `store: false`, so OpenAI keeps only its standard abuse-monitoring logs (up to 30 days, never used for training). Analysis errors are logged as codes and message numbers only.
- Never put real student data (transcripts, exports) in the repository. Use the git-ignored `private-data/` folder if you need it locally.

## Deployment (Vercel)
- Build settings are Vercel's Next.js defaults. Don't override the Install Command: an overridden `pnpm install` runs with the oldest pnpm Vercel has.
- `ENABLE_EXPERIMENTAL_COREPACK=1` is set in the Vercel project. Vercel only detects pnpm up to version 10 on its own; with this set, it uses the pnpm version from `package.json`.
- Functions run in Stockholm (`arn1`, under Settings → Functions), next to Firestore in `europe-north2`. Keep both in the EU (DL-026).
- The variables from `.env.example` are set in Vercel, per environment: Production uses the Firebase project `clarifai-19445`, Preview uses `clarifai-preview`, so preview deployments cannot reach the research data (DL-028).
- `OPENAI_API_KEY` must be set in Vercel for Preview and Production before the analysis can run there. The session page allows 300 seconds per request (the Hobby maximum), which is what the analysis gets to finish in. The admin session page allows the same for the lesson 1 and 4 analysis.
- Firebase projects: `clarifai-19445` (production) and `clarifai-preview` (previews). After changing `firestore.rules`, deploy to both: `pnpm exec firebase login`, then `pnpm exec firebase deploy --only firestore:rules --project clarifai-19445` and the same with `--project clarifai-preview`.
  On Windows PowerShell, use `pnpm.cmd` for these commands if the shorter command is unavailable.

## Workflow
- Work on a branch per feature and claim the matching GitHub issue. Unclaimed issues are up for grabs, and anyone, human or agent, may open new ones.
- Run `pnpm check` before asking for a merge. Humans merge into `main` manually once an agent says the work is ready.
- Record important decisions in the [decision log](docs/03_decision_log.md).
