# Masrofy (`masrofy`) — Project Rules

## Single Project Memory (`PROJECT_CONTEXT.md`)
- At the start of every new conversation: read `PROJECT_CONTEXT.md` in the project root first. Do NOT scan the whole project.
- Open only the files needed for the requested change, using `PROJECT_CONTEXT.md` to locate them.
- After every completed change: update `PROJECT_CONTEXT.md` (add a 1–2 line Changelog entry and update affected sections) without being asked.
- If `PROJECT_CONTEXT.md` does not match the actual code, fix it and notify the user.
- Keep `PROJECT_CONTEXT.md` concise (<= 150 lines); summarize only, do not duplicate old explanations or code.

## Hardware & Build Safety
- **NO LOCAL BUILDS:** Never run `gradlew`, `npm run build`, or local compilers/bundlers. Verify with `node --test __tests__/smartFinancialQuery.test.mjs` and `@babel/parser`, then push to `main` (only when asked) to build APK via GitHub Actions.
- **NO AUTO-DOWNLOADS:** Do not download GitHub Actions APK artifacts to disk unless explicitly asked; provide the GitHub Actions run link.
