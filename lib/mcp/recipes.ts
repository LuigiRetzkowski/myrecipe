import { z } from 'zod'
import type { PrismaClient } from '@prisma/client'
import { splitIngredient, stripTrailingNutrition } from '@/lib/utils'

// The recipe tools that the Claude connector offers. Claude already has the
// recipe in the chat, so it hands it over fully structured and the app just
// stores it: no extra AI call, no cost.

export const SaveRecipeInput = z.object({
  title: z.string().trim().min(1).max(200).describe('Name of the recipe'),
  description: z.string().trim().max(2000).optional().describe('One or two sentences about the dish'),
  servings: z.number().int().min(1).max(100).default(2).describe('Number of servings the amounts are for'),
  prepTimeMins: z.number().int().min(0).max(10000).optional().describe('Preparation time in minutes'),
  cookTimeMins: z.number().int().min(0).max(10000).optional().describe('Cooking/baking time in minutes'),
  difficulty: z.enum(['easy', 'medium', 'hard']).optional(),
  ingredients: z.array(z.string().trim().min(1).max(300)).min(1).max(100)
    .describe('One entry per ingredient, amount first, e.g. "200 g Mehl", "2 EL Olivenöl", "1 Prise Salz"'),
  steps: z.array(z.string().trim().min(1).max(3000)).min(1).max(60)
    .describe('One entry per step, without numbering. Optionally start with a short bold title, e.g. "**Teig kneten:** Alles 5 Minuten kneten (ca. 5 Minuten)"'),
  notes: z.string().trim().max(3000).optional().describe('Tips or variations shown below the steps'),
  tags: z.array(z.string().trim().min(1).max(40)).max(15).optional().describe('Short tags like "vegetarisch", "pasta", "schnell"'),
  sourceUrl: z.string().url().max(2000).optional().describe('Link to the original recipe, if there is one'),
  isPublic: z.boolean().default(true).describe('Visible to other app users, like every new recipe in the app. Set false only if the user wants it private'),
})

export const SearchRecipesInput = z.object({
  query: z.string().trim().max(200).optional().describe('Text to look for in the recipe title; leave out to list the newest recipes'),
  limit: z.number().int().min(1).max(30).default(10),
})

export const GetRecipeInput = z.object({
  id: z.string().uuid().describe('Recipe id from search_recipes or save_recipe'),
})

export function buildInstructions(steps: string[], notes?: string): string {
  const numbered = steps
    .map((s) => s.replace(/^\s*\d+[.)]\s+/, '').replace(/\s*\n\s*/g, ' ').trim())
    .map((s, i) => `${i + 1}. ${s}`)
    .join('\n')
  return notes?.trim() ? `${numbered}\n\n${notes.trim()}` : numbered
}

function extractUnit(rawInput: string): string | null {
  const { quantity } = splitIngredient(rawInput)
  const match = quantity.match(/[a-zA-ZäöüÄÖÜß½]+/)
  return match ? match[0] : null
}

type Ctx = { prisma: PrismaClient; userId: string; baseUrl: string }

export async function saveRecipe(ctx: Ctx, input: z.infer<typeof SaveRecipeInput>) {
  const tagNames = [...new Set((input.tags ?? []).map((t) => t.toLowerCase()))]
  const tagIds = await Promise.all(
    tagNames.map(async (name) => {
      const tag = await ctx.prisma.tag.upsert({ where: { name }, create: { name }, update: {} })
      return { tagId: tag.id }
    })
  )

  const recipe = await ctx.prisma.recipe.create({
    data: {
      userId: ctx.userId,
      title: input.title,
      description: input.description ?? null,
      servings: input.servings,
      prepTimeMins: input.prepTimeMins ?? null,
      cookTimeMins: input.cookTimeMins ?? null,
      difficulty: input.difficulty ?? null,
      instructions: buildInstructions(input.steps, input.notes),
      sourceUrl: input.sourceUrl ?? null,
      sourceType: 'claude_chat',
      isPublic: input.isPublic,
      ingredients: {
        create: input.ingredients.map((line, i) => {
          const rawInput = stripTrailingNutrition(line)
          return { rawInput, sortOrder: i, unit: extractUnit(rawInput) }
        }),
      },
      recipeTags: { create: tagIds },
    },
    select: { id: true, title: true },
  })

  const url = `${ctx.baseUrl}/recipes/${recipe.id}`
  return {
    text: `Gespeichert: "${recipe.title}" (${input.ingredients.length} Zutaten, ${input.steps.length} Schritte, ${input.isPublic ? 'öffentlich' : 'privat'}). Ansehen: ${url}`,
    structured: { id: recipe.id, title: recipe.title, url },
  }
}

export async function searchRecipes(ctx: Ctx, input: z.infer<typeof SearchRecipesInput>) {
  const recipes = await ctx.prisma.recipe.findMany({
    where: {
      userId: ctx.userId,
      ...(input.query ? { title: { contains: input.query, mode: 'insensitive' as const } } : {}),
    },
    select: { id: true, title: true, ratingAvg: true, createdAt: true },
    orderBy: { createdAt: 'desc' },
    take: input.limit,
  })
  const items = recipes.map((r) => ({
    id: r.id,
    title: r.title,
    rating: r.ratingAvg,
    createdAt: r.createdAt.toISOString().slice(0, 10),
    url: `${ctx.baseUrl}/recipes/${r.id}`,
  }))
  const text = items.length
    ? items.map((r) => `- ${r.title} (id: ${r.id}${r.rating ? `, ${r.rating.toFixed(1)} Sterne` : ''})`).join('\n')
    : 'Keine passenden Rezepte gefunden.'
  return { text, structured: { recipes: items } }
}

export async function getRecipe(ctx: Ctx, input: z.infer<typeof GetRecipeInput>) {
  const r = await ctx.prisma.recipe.findFirst({
    where: { id: input.id, userId: ctx.userId },
    include: {
      ingredients: { orderBy: { sortOrder: 'asc' }, select: { rawInput: true } },
      recipeTags: { include: { tag: { select: { name: true } } } },
    },
  })
  if (!r) return null
  const lines = [
    `# ${r.title}`,
    r.description ?? '',
    `Portionen: ${r.servings}` +
      (r.prepTimeMins ? ` · Vorbereitung: ${r.prepTimeMins} min` : '') +
      (r.cookTimeMins ? ` · Kochen: ${r.cookTimeMins} min` : ''),
    r.recipeTags.length ? `Tags: ${r.recipeTags.map((t) => t.tag.name).join(', ')}` : '',
    '',
    '## Zutaten',
    ...r.ingredients.map((i) => `- ${i.rawInput}`),
    '',
    '## Zubereitung',
    r.instructions ?? '',
    '',
    `Link: ${ctx.baseUrl}/recipes/${r.id}`,
  ]
  return { text: lines.filter((l, i, a) => l !== '' || a[i - 1] !== '').join('\n').trim() }
}
