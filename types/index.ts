import type { Recipe, Ingredient, Tag, User } from '@prisma/client'

export type { Recipe, Ingredient, Tag, User }

export type RecipeWithDetails = Recipe & {
  ingredients: Ingredient[]
  recipeTags: Array<{ tag: Tag }>
}

export type RecipeSummary = Pick<
  Recipe,
  'id' | 'title' | 'description' | 'photoUrl' | 'servings' | 'prepTimeMins' | 'cookTimeMins' | 'difficulty' | 'createdAt'
> & {
  ingredients: Pick<Ingredient, 'caloriesPerServing' | 'proteinG' | 'carbsG' | 'fatG'>[]
  recipeTags: Array<{ tag: Pick<Tag, 'id' | 'name'> }>
}

export interface ImportedRecipeDraft {
  title: string
  description?: string | null
  servings: number
  prepTimeMins?: number | null
  cookTimeMins?: number | null
  difficulty?: 'easy' | 'medium' | 'hard' | null
  sourceUrl?: string | null
  instructions?: string | null
  tags: string[]
  ingredients: Array<{
    rawInput: string
    foodName?: string
    quantity?: number | null
    unit?: string | null
    caloriesPerServing?: number | null
    proteinG?: number | null
    carbsG?: number | null
    fatG?: number | null
  }>
}

export interface MacroSummary {
  calories: number
  protein: number
  carbs: number
  fat: number
  fiber: number
}

export const PRESET_TAGS = [
  'healthy',
  'high-protein',
  'low-carb',
  'keto',
  'vegetarian',
  'vegan',
  'quick',
  'meal-prep',
  'comfort food',
  'budget',
  'italian',
  'asian',
  'mexican',
  'mediterranean',
  'breakfast',
  'lunch',
  'dinner',
  'dessert',
  'snack',
  'bulk-cooking',
] as const

export const DIFFICULTY_LABELS: Record<string, string> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
}

export const SOURCE_TYPE_LABELS: Record<string, string> = {
  youtube: 'YouTube',
  tiktok: 'TikTok',
  website: 'Website',
  book: 'Cookbook',
  ai_import: 'AI Import',
  manual: 'Manual',
}
