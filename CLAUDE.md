# MyRecipe

Recipe collection for desktop and phone, built by two brothers (Luigi and Pedro), each working with their own AI assistant. This file is the shared rulebook for those assistants: if a rule should apply to both developers, it belongs here, not in a personal memory.

## Stack

Next.js 15 (App Router, Turbopack), React 19, TypeScript, Tailwind, Prisma, Supabase (Postgres, auth, photo storage), hosted on Vercel. The UI is German/English (`lib/i18n.ts`); the README is German; code and comments are English.

## Commands

The developers use Windows PowerShell, where `npm` and `npx` must be written `npm.cmd` and `npx.cmd`.

- `npm run dev`: start locally on http://localhost:3000
- `npm run check`: typecheck, lint and unit tests. Run it after every code change and before every commit; do not commit if it fails.
- `npx prisma db push`: apply `prisma/schema.prisma` to the database. There are no migration files.

## How we work

- Both developers commit straight to `main`. No feature branches or pull requests unless the developer asks for one.
- Every push to `main` goes live on Vercel, so `main` must always pass `npm run check`.
- Pull with rebase (`git pull --rebase`) before pushing. Never force-push `main`.
- Keep commits small and focused, with a plain-English subject line.

## Change log

`CHANGELOG.md` is how each brother learns what the other one (and his AI) changed. Update it in the same commit as the change.

- Add an entry for anything a user can see, anything that changes how we work or deploy, and anything the other developer must do (for example "run `npx prisma db push`").
- Skip pure refactors, formatting, test-only changes and typo fixes.
- Put the entry at the top, under a heading `## YYYY-MM-DD (Luigi)` or `(Pedro)`; reuse today's heading if it already exists.
- One or two lines per entry: a bold name for the feature, then what it does or what was wrong, in plain words without code details.
- Never rewrite or delete older entries.

## Commit authorship

The human developer is the author of every commit, never the AI.

- Before the first commit of a session, run `git config user.name` and `git config user.email`. If the identity is missing, is an AI identity (for example `Claude <noreply@anthropic.com>`), or has an email address as the name, set it for this repository to the developer you are working for:
  - Luigi: `Luigi Retzkowski <LuigiRetzkowski@users.noreply.github.com>`
  - Pedro: `Pedro R. <56825499+PedroRetzko@users.noreply.github.com>`
- If you cannot tell which developer you are working for, ask.
- Use only these GitHub no-reply addresses; never put a private email address in a commit or in code.
- The AI may appear only as a `Co-Authored-By:` line at the end of the commit message.
- A pre-commit hook in `.githooks/` rejects commits authored by an AI identity. Do not bypass it with `--no-verify`.

## Secrets and personal data

- The repository is public. Never commit keys, tokens, connection strings, the Supabase project ID, email addresses or local file paths.
- Real values live in `.env` and `.env.local`, which are gitignored. Do not read or print them; `.env.local.example` lists the variable names.
- A new environment variable must be added to `.env.local.example` (placeholder only) and to the README.
- Do not set `ANTHROPIC_API_KEY` on Vercel: it is a fallback that would let every signed-up user spend the owners' credits.

## Architecture rules

- Local development uses the same Supabase database as the live site, and the free pooler allows only 15 connections in total. Stop a dev server you started when you are done, and never run test data or destructive scripts against it without asking.
- All database access goes through Prisma on the server (`lib/prisma.ts`). The Supabase client is used only for login and photo storage.
- Row Level Security is enabled on every table with no policies, so the public Supabase key can read nothing. Enable RLS on every new table as well.
- Every API route under `app/api/` checks the logged-in user first and returns 401 otherwise. Only `app/api/mcp` authenticates differently, with a personal `mrk_` key of which only the hash is stored.
- AI features use the user's own Anthropic key, stored encrypted (`lib/apiKeyCrypto.ts`, `lib/anthropic.ts`). `API_KEY_ENCRYPTION_SECRET` must never change.
- Unit tests live in `tests/unit/` (Vitest). Add or update tests when changing logic in `lib/`.
