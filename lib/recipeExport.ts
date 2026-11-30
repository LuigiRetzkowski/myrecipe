// Pure helpers for exporting recipes to portable formats. No I/O — callers
// decide where the string goes (clipboard, download, print pipeline).

import { splitIngredient } from '@/lib/utils'

interface ExportableIngredient {
  rawInput: string
  unit: string | null
  caloriesPerServing: number | null
  proteinG: number | null
  carbsG: number | null
  fatG: number | null
  sortOrder: number
}

interface ExportableRecipe {
  id: string
  title: string
  description: string | null
  servings: number
  prepTimeMins: number | null
  cookTimeMins: number | null
  difficulty: string | null
  sourceUrl: string | null
  sourceType: string | null
  instructions: string | null
  isPublic: boolean
  createdAt: Date | string
  ingredients: ExportableIngredient[]
  recipeTags: Array<{ tag: { name: string } }>
  photos?: Array<{ url: string; sortOrder: number }>
}

export function recipeToMarkdown(recipe: ExportableRecipe): string {
  const lines: string[] = []
  lines.push(`# ${recipe.title}`)
  lines.push('')
  if (recipe.description) {
    lines.push(recipe.description)
    lines.push('')
  }

  const meta: string[] = []
  meta.push(`**${recipe.servings}** servings`)
  if (recipe.prepTimeMins) meta.push(`**Prep**: ${recipe.prepTimeMins} min`)
  if (recipe.cookTimeMins) meta.push(`**Cook**: ${recipe.cookTimeMins} min`)
  if (recipe.difficulty) meta.push(`**Difficulty**: ${recipe.difficulty}`)
  lines.push(meta.join(' · '))
  lines.push('')

  if (recipe.sourceUrl) {
    lines.push(`**Source**: ${recipe.sourceUrl}`)
    lines.push('')
  }

  const tagNames = recipe.recipeTags.map((rt) => rt.tag.name)
  if (tagNames.length > 0) {
    lines.push(`**Tags**: ${tagNames.join(', ')}`)
    lines.push('')
  }

  lines.push('## Ingredients')
  lines.push('')
  const sortedIngs = [...recipe.ingredients].sort((a, b) => a.sortOrder - b.sortOrder)
  for (const ing of sortedIngs) {
    const { quantity, name } = splitIngredient(ing.rawInput)
    const line = quantity ? `- ${quantity} ${name}` : `- ${name}`
    lines.push(line)
  }
  lines.push('')

  if (recipe.instructions) {
    lines.push('## Instructions')
    lines.push('')
    lines.push(recipe.instructions)
    lines.push('')
  }

  return lines.join('\n').trim() + '\n'
}

// Stable JSON shape with a version field so future imports can branch on it.
export const EXPORT_VERSION = 1

export function recipeToJsonObject(recipe: ExportableRecipe) {
  return {
    title: recipe.title,
    description: recipe.description,
    servings: recipe.servings,
    prepTimeMins: recipe.prepTimeMins,
    cookTimeMins: recipe.cookTimeMins,
    difficulty: recipe.difficulty,
    sourceUrl: recipe.sourceUrl,
    sourceType: recipe.sourceType,
    instructions: recipe.instructions,
    isPublic: recipe.isPublic,
    createdAt: typeof recipe.createdAt === 'string' ? recipe.createdAt : recipe.createdAt.toISOString(),
    tags: recipe.recipeTags.map((rt) => rt.tag.name),
    ingredients: [...recipe.ingredients]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((ing) => ({
        rawInput: ing.rawInput,
        unit: ing.unit,
        caloriesPerServing: ing.caloriesPerServing,
        proteinG: ing.proteinG,
        carbsG: ing.carbsG,
        fatG: ing.fatG,
      })),
    photos: recipe.photos?.map((p) => p.url) ?? [],
  }
}

export function recipeToSingleExport(recipe: ExportableRecipe) {
  return {
    version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    recipe: recipeToJsonObject(recipe),
  }
}

export function recipesToBulkExport(recipes: ExportableRecipe[]) {
  return {
    version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    recipeCount: recipes.length,
    recipes: recipes.map(recipeToJsonObject),
  }
}

export function slugifyFilename(title: string): string {
  return title
    .toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'recipe'
}
