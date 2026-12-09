# What changed

A short log for the other brother: what was added or changed, when, and by whom. Newest first. One or two lines per entry, written so it makes sense without reading the code. The rules for writing entries are in CLAUDE.md.

## 2026-12-09 (Luigi)

- **Database connections capped.** Each server process now opens at most 2 (live) or 3 (local) database connections. Before, one local dev server could use up all 15 free Supabase connections and the live site showed "Application error".
- **Tab icon.** Browser tabs now show the MyRecipe fork-and-knife icon.
- **Uploader name always shown.** Accounts confirmed by email lost the name chosen at sign-up, so their recipes showed "von —". The name is now kept; the existing account was repaired.
- **Shared AI setup.** `CLAUDE.md` holds the rules for both our AIs, the AI may not read `.env` files, a commit hook rejects commits authored by an AI, and GitHub runs `npm run check` on every push. After pulling, run `npm install` once to switch the hook on.
- **Live on Vercel** at https://myrecipe-sigma.vercel.app. Every push to `main` deploys.
- **Repo is public, history cleaned.** Private email addresses were removed from the code and history, and the GitHub repo was recreated. Old clones and forks no longer match: clone fresh.
- **Edamam removed.** The unused Edamam settings are gone from the example env file.

## 2026-12-07 (Pedro)

- **Claude connector.** The app is an MCP server at `/api/mcp`; with a personal key from Settings, Claude can save and search recipes from a chat. New recipes are public by default.
- **Own Claude API key.** Each user stores their own Anthropic key in Settings (encrypted); AI import and nutrition use it.
- **Adjustable servings, nutrition on demand.** Portions can be scaled; nutrition values are only calculated when the button is pressed.
- **Step cards.** Instructions are shown as separate step cards.
- **Installable on phones.** "Add to Home screen" gives an app icon and a full-screen view.
- **Security and mobile review fixes**, and a README with setup for Windows, Supabase and Vercel.

## 2026-11-30 (Luigi)

- **Shopping list, comments and ratings**, saved and copied recipes, public and private recipes, export, default photo, first unit tests.

## 2026-05-02 (Luigi)

- **First working version.** Recipes with photos, tags, AI import, login.
