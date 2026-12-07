import Anthropic from '@anthropic-ai/sdk'
import { prisma } from '@/lib/prisma'
import { decryptSecret } from '@/lib/apiKeyCrypto'

// Returns an Anthropic client for this user: their own key from the settings
// page if they saved one, otherwise the server-wide ANTHROPIC_API_KEY if the
// operator set one. Returns null when neither exists, so callers can tell
// the user to add a key instead of failing with a cryptic error.
export async function getAnthropicForUser(userId: string): Promise<Anthropic | null> {
  const row = await prisma.userApiKey.findUnique({ where: { userId } })
  if (row) {
    try {
      return new Anthropic({ apiKey: decryptSecret(row.encryptedKey) })
    } catch (err) {
      console.error('Could not decrypt stored API key for user', userId, err)
      return null
    }
  }
  const fallback = process.env.ANTHROPIC_API_KEY
  return fallback ? new Anthropic({ apiKey: fallback }) : null
}

export const NO_API_KEY_MESSAGE: Record<string, string> = {
  de: 'Kein Claude-API-Key hinterlegt. Trag deinen Key unter Einstellungen → Claude-API-Key ein.',
  en: 'No Claude API key saved. Add your key under Settings → Claude API key.',
}

export const INVALID_API_KEY_MESSAGE: Record<string, string> = {
  de: 'Dein Claude-API-Key wurde abgelehnt. Prüfe ihn unter Einstellungen → Claude-API-Key.',
  en: 'Your Claude API key was rejected. Check it under Settings → Claude API key.',
}

export const RECIPE_IMPORT_PROMPT = `You are a recipe parser. The user will provide text or images of a recipe in any format — JSON, plain text, a scraped webpage, a list of ingredients, a foreign-language recipe, a cookbook page photo, or anything else. Your job is to extract a structured recipe and pass it to the save_recipe tool.

Rules:
- If servings cannot be determined, default to 2
- For each ingredient, extract a clean foodName, plus quantity and unit when present
- If the source already contains calorie/macro data for an ingredient, extract it into caloriesPerServing/proteinG/carbsG/fatG. Otherwise leave those fields null.
- Keep rawInput as the original ingredient text — but STRIP any trailing nutrition annotation the source may show next to it (e.g. ", 249,9 Kcal", "(100 cal)", " - 92 kcal"). rawInput must contain only the quantity and ingredient name.
- For instructions, write a numbered list in markdown format
- Do NOT invent tags. Leave the tags array empty. The user will pick their own tags from a curated list afterwards. (If — and only if — the source itself explicitly provides tags or category labels, copy those verbatim.)
- Only include description if the source explicitly contains one — do NOT invent or generate a description
- If a recipe cross-references another page (e.g. "Grundrezept S. 50"), include that reference verbatim in the instructions; do NOT fabricate the missing recipe.
- If confidence is low for any field, include it anyway with your best guess`
