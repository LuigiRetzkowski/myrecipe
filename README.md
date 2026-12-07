# MyRecipe

Rezeptsammlung für PC und Handy: Rezepte speichern, per Foto oder Text mit KI importieren, Portionen umrechnen, bewerten, Einkaufsliste.

Stack: Next.js 15, React 19, TypeScript, Tailwind, Prisma, Supabase (Datenbank, Login, Fotos), gehostet auf Vercel.

## Lokal starten (Windows / PowerShell)

1. `npm.cmd install`
2. Datei `.env` im Projektordner anlegen (wird nicht ins Git übernommen):
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://<projekt>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_...
   DATABASE_URL="postgresql://postgres.<projekt>:<passwort>@<region>.pooler.supabase.com:5432/postgres"
   API_KEY_ENCRYPTION_SECRET=<zufälliger Wert, nie mehr ändern>
   ```
   Zufallswert erzeugen: `[Convert]::ToBase64String((1..32 | % { Get-Random -Max 256 }))`
3. Tabellen anlegen bzw. aktualisieren: `npx.cmd prisma db push`
4. Starten: `npm.cmd run dev` und http://localhost:3000 öffnen

## Online (Vercel)

Jeder Push auf `main` wird automatisch auf Vercel veröffentlicht. Dort sind dieselben Variablen hinterlegt, nur `DATABASE_URL` nutzt den Transaction Pooler (Port 6543) mit `?pgbouncer=true`.

## KI-Funktionen

Jeder Nutzer hinterlegt unter **Einstellungen → Claude-API-Key** seinen eigenen Anthropic-Key. Er wird verschlüsselt gespeichert. Rezept-Import nutzt Claude Sonnet, Nährwerte (nur per Button) Claude Haiku in einem Aufruf.

## Claude-Connector (Rezepte aus dem Chat speichern)

Die App ist unter `/api/mcp` ein MCP-Server. Jeder Nutzer erzeugt unter **Einstellungen → Claude-Connector** einen persönlichen Schlüssel (`mrk_…`, gespeichert wird nur ein Hash) und fügt ihn in claude.ai als eigenen Connector ein: URL `https://<app>/api/mcp`, Request-Header `authorization` = `Bearer mrk_…`. Werkzeuge: `save_recipe`, `search_recipes`, `get_recipe`. Kein KI-Aufruf auf dem Server, also keine Kosten.

Nach dem Update einmal `npx.cmd prisma db push` ausführen (neue Tabelle `user_mcp_tokens`) und für die Tabelle RLS aktivieren.

## Prüfen

`npm.cmd run check` führt Typecheck, Lint und Tests aus.
