import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { anthropic, RECIPE_IMPORT_PROMPT } from '@/lib/anthropic'
import type { ImportedRecipeDraft } from '@/types'

export const maxDuration = 60 // seconds — image processing can be slow

export async function POST(req: NextRequest) {
  try {
    return await handleImport(req)
  } catch (err) {
    console.error('AI import error:', err)
    // Anthropic SDK throws errors with a `status` property
    const status = (err as any)?.status
    if (status === 529 || status === 503) {
      return NextResponse.json({ error: 'Claude is overloaded right now — please try again in a moment.' }, { status: 503 })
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
  const importLanguage = (dbUser as any)?.importLanguage ?? 'original'
  const preferredLanguage = (dbUser as any)?.preferredLanguage ?? 'en'
  const preferredUnits = (dbUser as any)?.preferredUnits ?? 'metric'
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
    // One or more images — use Claude vision
    const formData = await req.formData()
    const files = formData.getAll('images') as File[]
    if (!files.length) return NextResponse.json({ error: 'No images provided' }, { status: 400 })

    // Build content blocks: all images first, then the instruction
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
        text: `${RECIPE_IMPORT_PROMPT}${extraInstructions}\n\nThe recipe is spread across ${files.length} image${files.length > 1 ? 's' : ''} above. Combine all the information you can see across all images into one complete recipe.`,
      },
    ]
  } else {
    // Text/JSON input
    const { raw } = await req.json()
    if (!raw || typeof raw !== 'string') {
      return NextResponse.json({ error: 'raw text is required' }, { status: 400 })
    }
    messageContent = [{ type: 'text', text: `${RECIPE_IMPORT_PROMPT}${extraInstructions}\n\n---\n\n${raw}` }]
  }

  const message = await anthropic.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 4096,
    messages: [{ role: 'user', content: messageContent as never }],
  })

  const content = message.content[0]
  if (content.type !== 'text') {
    return NextResponse.json({ error: 'Unexpected response from AI' }, { status: 500 })
  }

  try {
    // Try to extract JSON — Claude may wrap it in markdown fences or prose
    let text = content.text.trim()

    // Strip markdown code fences
    text = text.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '').trim()

    // If still not starting with {, find the first { and last }
    if (!text.startsWith('{')) {
      const start = text.indexOf('{')
      const end = text.lastIndexOf('}')
      if (start !== -1 && end !== -1) {
        text = text.slice(start, end + 1)
      }
    }

    if (!text) {
      return NextResponse.json(
        { error: 'AI returned an empty response — try again or use fewer/smaller images' },
        { status: 422 }
      )
    }

    const draft: ImportedRecipeDraft = JSON.parse(text)
    return NextResponse.json(draft)
  } catch {
    return NextResponse.json(
      { error: 'Could not parse AI response — try again or use clearer images' },
      { status: 422 }
    )
  }
}
