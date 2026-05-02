import Link from 'next/link'
import Image from 'next/image'
import { Clock, Users } from 'lucide-react'
import { sumMacros } from '@/lib/utils'
import type { RecipeSummary } from '@/types'

export default function RecipeCard({ recipe }: { recipe: RecipeSummary }) {
  const { perServing } = sumMacros(recipe.ingredients, recipe.servings)
  const totalTime = (recipe.prepTimeMins ?? 0) + (recipe.cookTimeMins ?? 0)

  return (
    <Link href={`/recipes/${recipe.id}`} className="group block">
      <div
        className="rounded-2xl border overflow-hidden transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md"
        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }}
      >
        <div className="relative aspect-[4/3] bg-gray-100">
          {recipe.photoUrl ? (
            <Image
              src={recipe.photoUrl}
              alt={recipe.title}
              fill
              className="object-cover"
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-4xl" style={{ backgroundColor: 'var(--bg-surface)' }}>
              🍽️
            </div>
          )}
          {recipe.difficulty && (
            <span
              className="absolute top-2 right-2 px-2 py-0.5 rounded-full text-xs font-medium text-white capitalize"
              style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}
            >
              {recipe.difficulty}
            </span>
          )}
        </div>

        <div className="p-4">
          <h3 className="font-semibold text-base leading-snug truncate" style={{ color: 'var(--text-primary)' }}>
            {recipe.title}
          </h3>

          {recipe.description && (
            <p className="text-sm mt-1 line-clamp-2" style={{ color: 'var(--text-secondary)' }}>
              {recipe.description}
            </p>
          )}

          <div className="flex items-center gap-3 mt-3 text-xs" style={{ color: 'var(--text-muted)' }}>
            <span className="flex items-center gap-1">
              <Users size={12} /> {recipe.servings} servings
            </span>
            {totalTime > 0 && (
              <span className="flex items-center gap-1">
                <Clock size={12} /> {totalTime} min
              </span>
            )}
          </div>

          {recipe.ingredients.length > 0 && (
            <div className="flex gap-2 mt-3 flex-wrap">
              {[
                { label: `${Math.round(perServing.calories)} kcal`, color: 'var(--macro-calories)' },
                { label: `${Math.round(perServing.protein)}g protein`, color: 'var(--macro-protein)' },
                { label: `${Math.round(perServing.carbs)}g carbs`, color: 'var(--macro-carbs)' },
              ].map((m) => (
                <span
                  key={m.label}
                  className="text-xs px-2 py-0.5 rounded-full font-medium"
                  style={{ backgroundColor: `${m.color}20`, color: m.color }}
                >
                  {m.label}
                </span>
              ))}
            </div>
          )}

          {recipe.recipeTags.length > 0 && (
            <div className="flex gap-1.5 mt-2 flex-wrap">
              {recipe.recipeTags.slice(0, 3).map(({ tag }) => (
                <span
                  key={tag.id}
                  className="text-xs px-2 py-0.5 rounded-full"
                  style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)' }}
                >
                  {tag.name.toUpperCase()}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </Link>
  )
}
