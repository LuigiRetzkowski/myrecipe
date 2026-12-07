import type { MetadataRoute } from 'next'

// Web app manifest: lets phones install MyRecipe to the home screen and open
// it full-screen like a native app (Chrome / Samsung Internet: "Add to home
// screen" / "Install app").
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'MyRecipe',
    short_name: 'MyRecipe',
    description: 'Deine Rezeptsammlung',
    start_url: '/library',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#FBFAF6',
    theme_color: '#3F8A4C',
    lang: 'de',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
