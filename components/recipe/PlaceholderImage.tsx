// Hand-drawn-style SVG fallbacks for recipe cards without a photo. All four
// stay in a square viewBox so they slot into the same aspect ratio as a real
// photo. Strokes use brand tokens so they auto-update if the palette changes.

type Variant = 'herb' | 'pot' | 'mortar' | 'card'

export default function PlaceholderImage({ variant, size = 96 }: { variant: Variant; size?: number }) {
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      xmlns="http://www.w3.org/2000/svg"
      style={{ display: 'block' }}
    >
      {variant === 'herb' && <Herb />}
      {variant === 'pot' && <Pot />}
      {variant === 'mortar' && <Mortar />}
      {variant === 'card' && <RecipeCardMark />}
    </svg>
  )
}

function Herb() {
  return (
    <g stroke="var(--accent)" strokeWidth={1.5} fill="none" strokeLinecap="round">
      {/* Stem */}
      <path d="M50 88 Q49 60 51 32 Q52 18 50 12" />
      {/* Leaves alternating left/right */}
      <ellipse cx="42" cy="78" rx="7" ry="3" transform="rotate(-30 42 78)" />
      <ellipse cx="59" cy="66" rx="7" ry="3" transform="rotate(30 59 66)" />
      <ellipse cx="41" cy="54" rx="6.5" ry="3" transform="rotate(-30 41 54)" />
      <ellipse cx="58" cy="42" rx="5.5" ry="2.5" transform="rotate(30 58 42)" />
      <ellipse cx="42" cy="30" rx="4.5" ry="2" transform="rotate(-30 42 30)" />
      <ellipse cx="50" cy="18" rx="3.5" ry="1.8" />
    </g>
  )
}

function Pot() {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      {/* Steam wisps */}
      <g stroke="var(--text-muted)" strokeWidth={1.6} opacity={0.7}>
        <path d="M35 28 Q38 21 35 14 Q33 9 36 5" />
        <path d="M50 25 Q53 18 50 11 Q48 6 51 2" />
        <path d="M65 28 Q68 21 65 14 Q63 9 66 5" />
      </g>
      {/* Pot body + lid */}
      <g stroke="var(--text-secondary)" strokeWidth={2}>
        <line x1="20" y1="42" x2="80" y2="42" />
        <path d="M48 38 L52 38 L52 35 L48 35 Z" fill="var(--text-secondary)" />
        <path d="M25 42 L25 76 Q25 86 35 86 L65 86 Q75 86 75 76 L75 42" />
        {/* Side handles */}
        <path d="M22 50 L15 50" />
        <path d="M78 50 L85 50" />
      </g>
    </g>
  )
}

function Mortar() {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      {/* Pestle (terracotta) */}
      <line x1="30" y1="22" x2="55" y2="55" stroke="var(--secondary)" strokeWidth={4} />
      <circle cx="55" cy="55" r="4.5" fill="var(--secondary)" stroke="none" />
      {/* Mortar bowl */}
      <path
        d="M22 60 Q22 82 50 82 Q78 82 78 60 L73 60 Q73 76 50 76 Q27 76 27 60 Z"
        fill="var(--accent-subtle)"
        stroke="var(--accent)"
        strokeWidth={2}
      />
      {/* Sprig in mortar */}
      <path d="M48 55 Q47 50 49 45" stroke="var(--accent)" strokeWidth={1.5} />
      <ellipse cx="46" cy="50" rx="2.5" ry="1.2" stroke="var(--accent)" strokeWidth={1.2} transform="rotate(-30 46 50)" />
    </g>
  )
}

function RecipeCardMark() {
  return (
    <g>
      {/* Slightly tilted card */}
      <g transform="rotate(-3 50 50)">
        <rect
          x="22"
          y="22"
          width="56"
          height="56"
          rx="4"
          fill="white"
          stroke="var(--border-strong)"
          strokeWidth={1.5}
        />
        {/* Title rule */}
        <line x1="29" y1="34" x2="58" y2="34" stroke="var(--accent)" strokeWidth={1.8} />
        {/* Handwriting wavy lines */}
        <g stroke="var(--text-muted)" strokeWidth={1} fill="none" strokeLinecap="round">
          <path d="M29 44 q3 -2 6 0 t6 0 t6 0 t6 0 t6 0" />
          <path d="M29 52 q3 -2 6 0 t6 0 t6 0 t6 0" />
          <path d="M29 60 q3 -2 6 0 t6 0 t6 0 t6 0 t6 0 t6 0" />
          <path d="M29 68 q3 -2 6 0 t6 0" />
        </g>
        {/* Tiny leaf in the corner */}
        <path
          d="M68 70 q-3 -3 0 -6 q3 3 0 6 z"
          fill="var(--accent)"
          stroke="none"
        />
      </g>
    </g>
  )
}

export type { Variant as PlaceholderVariant }
