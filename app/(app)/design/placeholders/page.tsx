// Quick comparison sheet for the four photo-fallback options. Visit
// /design/placeholders, look at all four side-by-side in the actual recipe-card
// frame, then tell me which one to ship as default.

const PHOTO_OPTIONS = [
  {
    id: 'bowl',
    label: 'Buddha Bowl (bunt, gesund)',
    blurb: 'Bunte Schüssel mit Gemüse, Korn, Avocado. Aussagekräftig "Essen", aber suggeriert eher Salat-/Bowl-Rezepte.',
    url: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80',
    credit: 'Anna Pelzer / Unsplash',
  },
  {
    id: 'board',
    label: 'Holzbrett mit Zutaten (rustikal)',
    blurb: 'Top-down auf hölzernem Schneidebrett mit Kräutern, Knoblauch, Olivenöl. Sehr neutral, on-brand mit der warmen Cremfarbe.',
    url: 'https://images.unsplash.com/photo-1466637574441-749b8f19452f?auto=format&fit=crop&w=800&q=80',
    credit: 'Unsplash',
  },
  {
    id: 'pasta',
    label: 'Pasta-Teller (mediterran)',
    blurb: 'Top-down Pasta mit Kräutern auf dunklem Untergrund. Suggeriert ein bisschen "italienisch", warm.',
    url: 'https://images.unsplash.com/photo-1473093295043-cdd812d0e601?auto=format&fit=crop&w=800&q=80',
    credit: 'Eaters Collective / Unsplash',
  },
  {
    id: 'bread',
    label: 'Brot & Zutaten (gemütlich)',
    blurb: 'Brot, Mehl, Eier — Bäckerei-Stilleben. Suggeriert backen / Gebäck.',
    url: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=800&q=80',
    credit: 'Monika Grabkowska / Unsplash',
  },
]

export default function PlaceholderPreviewPage() {
  return (
    <div className="max-w-4xl mx-auto">
      <h1 className="font-display text-3xl font-semibold tracking-tight mb-2" style={{ color: 'var(--text-primary)' }}>
        Recipe-Card Default-Foto
      </h1>
      <p className="text-sm mb-8" style={{ color: 'var(--text-secondary)' }}>
        Vier Kandidaten als Default-Bild für Rezepte ohne Foto. Pick eines und ich verdrahte es als Fallback in der RecipeCard.
        Falls keins passt, sag mir einen Suchbegriff oder lade dein eigenes Foto unter <code>public/recipe-default.jpg</code>.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        {PHOTO_OPTIONS.map(({ id, label, blurb, url, credit }) => (
          <div
            key={id}
            className="card-organic border overflow-hidden"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)' }}
          >
            <div className="relative aspect-[4/3]" style={{ backgroundColor: 'var(--bg-surface)' }}>
              {/* Plain img on purpose — Unsplash hotlinking; no next.config change for the preview. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt={label} className="w-full h-full object-cover" />
            </div>
            <div className="p-4">
              <p className="font-display text-lg font-semibold mb-1" style={{ color: 'var(--text-primary)' }}>
                {label}
                <span className="ml-2 text-xs font-normal" style={{ color: 'var(--text-muted)' }}>({id})</span>
              </p>
              <p className="text-sm mb-1" style={{ color: 'var(--text-secondary)' }}>
                {blurb}
              </p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{credit}</p>
            </div>
          </div>
        ))}
      </div>

      <p className="text-xs mt-8" style={{ color: 'var(--text-muted)' }}>
        Tipp: alle Unsplash-Fotos sind kostenlos kommerziell nutzbar (Unsplash License). Beim Final-Wiring lade ich das gewählte Foto in <code>public/</code>,
        damit du nicht von einem Drittanbieter-CDN abhängst.
      </p>
    </div>
  )
}
