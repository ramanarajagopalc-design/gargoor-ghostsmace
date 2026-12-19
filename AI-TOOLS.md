# AI tools we used — build tools, in-product AI, and what AI did not do

## AI tools used to build the project

- **Lovable** — the AI full-stack platform we used to build and iterate the app's pages and UI, connected to this GitHub repository (every change made in Lovable is committed here, which is why the commit history shows the build process). The app is deployed from it at https://gargoorghosts-mace.lovable.app.
- **Z.ai (GLM coding agent)** — used as a verification and documentation assistant: auditing the repository against every claim before submission (diffing each final export, re-running the test suite, capturing the screenshots in `docs/proof/` from the app running locally), and drafting this repo's judge-facing documentation (JUDGES.md, README.md, EXISTING-SOLUTIONS.md, pitch deck).

## AI inside the product (separate from build tools)

- **Photo verification + Ghost Guide run on server-side AI**: the app checks proof photos against strict rules (`PHOTO_RULES` in `src/lib/custom-ai.server.ts`) and answers fishers' questions. Requests go first to a built-in model through the Lovable AI Gateway (Google Gemini), fall back to free OpenRouter models, and finally to a user-configured provider key entered in-app at `/ai-settings` — keys are never stored server-side. When no AI provider is reachable, Ghost Guide falls back to an offline FAQ so the feature degrades honestly instead of breaking.

## What AI did not do

The product idea, the fishermen and fish-seller interviews, the community feedback that set our priorities (offline reporting, anonymous by default, Simple view for elders), the design decisions, and the domain research are ours. AI-generated content was always checked against the actual code — every claim in JUDGES.md was verified against the repository before submission, and the Vitest suite (36 passing tests) is the machine-checkable part of that promise.
