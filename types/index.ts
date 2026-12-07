import type { Recipe, Ingredient, Tag, User } from '@prisma/client'

export type { Recipe, Ingredient, Tag, User }

export type RecipeSummary = Pick<
  Recipe,
  'id' | 'title' | 'description' | 'photoUrl' | 'servings' | 'prepTimeMins' | 'cookTimeMins' | 'difficulty' | 'ratingAvg' | 'ratingCount' | 'isPublic' | 'userId' | 'createdAt'
> & {
  ingredients: Pick<Ingredient, 'caloriesPerServing' | 'proteinG' | 'carbsG' | 'fatG'>[]
  recipeTags: Array<{ tag: Pick<Tag, 'id' | 'name'> }>
  user?: Pick<User, 'id' | 'displayName'>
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

// Curated tags drawn from common cooking sites (AllRecipes, Chefkoch,
// NYT Cooking, Epicurious): diet, style, cuisine, meal, dish-type. Kept
// language-neutral (English) since stored values are shared across users.
export const PRESET_TAGS = [
  // Diet
  'healthy',
  'fitness',
  'high-protein',
  'low-carb',
  'keto',
  'vegetarian',
  'vegan',
  'gluten-free',
  'dairy-free',
  // Style
  'quick',
  'easy',
  'meal-prep',
  'one-pot',
  'slow-cooker',
  'baking',
  'comfort food',
  'hearty',
  'budget',
  'kid-friendly',
  'bulk-cooking',
  // Cuisine
  'italian',
  'asian',
  'mexican',
  'mediterranean',
  'indian',
  'thai',
  'french',
  'american',
  'german',
  'greek',
  // Meal
  'breakfast',
  'lunch',
  'dinner',
  'dessert',
  'snack',
  'appetizer',
  'vorspeise',
  'hauptgericht',
  'nachspeise',
  // Dish type
  'soup',
  'salad',
  'salat',
  'pasta',
  'pizza',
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
  claude_chat: 'Claude-Chat',
  manual: 'Manual',
}
