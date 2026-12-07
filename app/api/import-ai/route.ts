import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { getAnthropicForUser, RECIPE_IMPORT_PROMPT, NO_API_KEY_MESSAGE, INVALID_API_KEY_MESSAGE } from '@/lib/anthropic'
import { stripTrailingNutrition } from '@/lib/utils'
import type { ImportedRecipeDraft } from '@/types'

export const maxDuration = 60 // seconds — image processing can be slow

// Tool schema — Claude is forced to emit `save_recipe` so we get already-parsed,
// schema-valid JSON instead of having to extract it from prose.
const RECIPE_TOOL = {
  name: 'save_recipe',
  description: 'Save the recipe extracted from the input.',
  input_schema: {
    type: 'object' as const,
    properties: {
      title: { type: 'string' },
      description: { type: ['string', 'null'] },
      servings: { type: 'integer', default: 2 },
      prepTimeMins: { type: ['integer', 'null'] },
      cookTimeMins: { type: ['integer', 'null'] },
      difficulty: { type: ['string', 'null'], enum: ['easy', 'medium', 'hard', null] },
      sourceUrl: { type: ['string', 'null'] },
      instructions: { type: ['string', 'null'] },
      tags: { type: 'array', items: { type: 'string' } },
      ingredients: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            rawInput: { type: 'string' },
            foodName: { type: ['string', 'null'] },
            quantity: { type: ['number', 'null'] },
            unit: { type: ['string', 'null'] },
            caloriesPerServing: { type: ['number', 'null'] },
            proteinG: { type: ['number', 'null'] },
            carbsG: { type: ['number', 'null'] },
            fatG: { type: ['number', 'null'] },
          },
          required: ['rawInput'],
        },
      },
    },
    required: ['title', 'servings', 'ingredients'],
  },
}

export async function POST(req: NextRequest) {
  try {
    return await handleImport(req)
  } catch (err) {
    console.error('AI import error:', err)
    const status = (err as { status?: number })?.status
    if (status === 529 || status === 503) {
      return NextResponse.json({ error: 'Claude is overloaded right now — please try again in a moment.' }, { status: 503 })
    }
    if (status === 401) {
      return NextResponse.json({ error: INVALID_API_KEY_MESSAGE.de }, { status: 400 })
    }
    if (status === 429) {
      return NextResponse.json({ error: 'Rate limit reached — please wait a moment and try again.' }, { status: 429 })
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unexpected server error' },
      { status: 500 }
    )
  }
}

async function handleImport(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const dbUser = await prisma.user.findUnique({ where: { id: user.id } })
  const importLanguage = dbUser?.importLanguage ?? 'original'
  const preferredLanguage = dbUser?.preferredLanguage ?? 'de'
  const preferredUnits = dbUser?.preferredUnits ?? 'metric'

  const anthropic = await getAnthropicForUser(user.id)
  if (!anthropic) {
    return NextResponse.json(
      { error: NO_API_KEY_MESSAGE[preferredLanguage] ?? NO_API_KEY_MESSAGE.en },
      { status: 400 }
    )
  }
  const LANGUAGE_NAMES: Record<string, string> = { en: 'English', de: 'German' }
  const piece = preferredLanguage === 'de' ? 'Stück' : 'pcs'
  const unitInstruction = preferredUnits === 'metric'
    ? `\n- Use metric units (g for weight, ml for volume). Convert: 1 cup→240ml, 1 oz→28g. Keep TL (Teelöffel) and EL (Esslöffel) as-is — do NOT convert them to ml. For countable items with no natural unit (eggs, apples, cloves of garlic), write '${piece}' as the unit in rawInput (e.g. "4 ${piece} Eier") and set unit to "${piece}".`
    : `\n- Use imperial units (oz for weight, cups/tbsp/tsp for volume). Keep TL and EL as-is. For countable items with no natural unit, write '${piece}' as the unit in rawInput and set unit to "${piece}".`

  const foodNameInstruction = importLanguage === 'profile'
    ? `\n- Translate foodName to ${LANGUAGE_NAMES[preferredLanguage] ?? 'English'}`
    : '\n- Keep foodName in the original language of the recipe'
  const translateInstruction = importLanguage === 'profile'
    ? `\n- Translate the title, description, and instructions to ${LANGUAGE_NAMES[preferredLanguage] ?? 'English'}`
    : '\n- Keep the title, description, and instructions in the original language of the source — do NOT translate them to English'
  const extraInstructions = unitInstruction + foodNameInstruction + translateInstruction

  const contentType = req.headers.get('content-type') ?? ''
  let messageContent: Array<{ type: string; text?: string; source?: object }>

  if (contentType.includes('multipart/form-data')) {
    const formData = await req.formData()
    const files = formData.getAll('images') as File[]
    if (!files.length) return NextResponse.json({ error: 'No images provided' }, { status: 400 })

    const imageBlocks = await Promise.all(
      files.map(async (file) => {
        const buffer = await file.arrayBuffer()
        const base64 = Buffer.from(buffer).toString('base64')
        const mediaType = (file.type || 'image/jpeg') as 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp'
        return { type: 'image', source: { type: 'base64', media_type: mediaType, data: base64 } }
      })
    )

    messageContent = [
      ...imageBlocks,
      {
        type: 'text',
        text: `${RECIPE_IMPORT_PROMPT}${extraInstructions}\n\nThe recipe is spread across ${files.length} image${files.length > 1 ? 's' : ''} above. Combine all the information you can see across all images into one complete recipe. Call the save_recipe tool with the result.`,
      },
    ]
  } else {
    const { raw } = await req.json()
    if (!raw || typeof raw !== 'string') {
      return NextResponse.json({ error: 'raw text is required' }, { status: 400 })
    }
    messageContent = [{
      type: 'text',
      text: `${RECIPE_IMPORT_PROMPT}${extraInstructions}\n\nCall the save_recipe tool with the result.\n\n---\n\n${raw}`,
    }]
  }

  const message = await anthropic.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 8192,
    tools: [RECIPE_TOOL],
    tool_choice: { type: 'tool', name: 'save_recipe' },
    messages: [{ role: 'user', content: messageContent as never }],
  })

  // With tool_choice forcing save_recipe, the response must contain a tool_use block.
  const toolUse = message.content.find((c) => c.type === 'tool_use')
  if (!toolUse || toolUse.type !== 'tool_use' || toolUse.name !== 'save_recipe') {
    console.error('AI import: no save_recipe tool_use in response', {
      stopReason: message.stop_reason,
      contentTypes: message.content.map((c) => c.type),
    })
    return NextResponse.json(
      { error: 'AI did not return a structured recipe — try again or use clearer images' },
      { status: 422 }
    )
  }

  if (message.stop_reason === 'max_tokens') {
    console.warn('AI import: hit max_tokens — output may be truncated')
  }

  const draft = toolUse.input as ImportedRecipeDraft
  if (Array.isArray(draft.ingredients)) {
    draft.ingredients = draft.ingredients.map((ing) => ({
      ...ing,
      rawInput: stripTrailingNutrition(ing.rawInput ?? ''),
      foodName: ing.foodName ? stripTrailingNutrition(ing.foodName) : ing.foodName,
    }))
  }
  return NextResponse.json(draft)
}
