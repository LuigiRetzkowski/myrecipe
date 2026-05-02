'use client'

import { useState } from 'react'
import Image from 'next/image'
import { ChevronLeft, ChevronRight } from 'lucide-react'

interface Photo {
  id: string
  url: string
}

export default function PhotoGallery({ photos, title }: { photos: Photo[]; title: string }) {
  const [current, setCurrent] = useState(0)

  if (photos.length === 1) {
    return (
      <div className="relative w-full aspect-[16/9] rounded-2xl overflow-hidden mb-6 border" style={{ borderColor: 'var(--border)' }}>
        <Image src={photos[0].url} alt={title} fill className="object-cover" priority />
      </div>
    )
  }

  return (
    <div className="mb-6 space-y-2">
      {/* Main photo */}
      <div className="relative w-full aspect-[16/9] rounded-2xl overflow-hidden border" style={{ borderColor: 'var(--border)' }}>
        <Image src={photos[current].url} alt={`${title} — photo ${current + 1}`} fill className="object-cover" priority />

        {/* Nav arrows */}
        <button
          onClick={() => setCurrent((c) => (c - 1 + photos.length) % photos.length)}
          className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center transition-colors"
          style={{ backgroundColor: 'rgba(0,0,0,0.45)', color: 'white' }}
        >
          <ChevronLeft size={18} />
        </button>
        <button
          onClick={() => setCurrent((c) => (c + 1) % photos.length)}
          className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center transition-colors"
          style={{ backgroundColor: 'rgba(0,0,0,0.45)', color: 'white' }}
        >
          <ChevronRight size={18} />
        </button>

        {/* Counter */}
        <span
          className="absolute bottom-3 right-3 px-2 py-1 rounded-full text-xs text-white"
          style={{ backgroundColor: 'rgba(0,0,0,0.45)' }}
        >
          {current + 1} / {photos.length}
        </span>
      </div>

      {/* Thumbnail strip */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {photos.map((photo, i) => (
          <button
            key={photo.id}
            onClick={() => setCurrent(i)}
            className="relative flex-shrink-0 w-16 h-16 rounded-lg overflow-hidden border-2 transition-all"
            style={{ borderColor: i === current ? 'var(--accent)' : 'transparent' }}
          >
            <Image src={photo.url} alt="" fill className="object-cover" />
          </button>
        ))}
      </div>
    </div>
  )
}
