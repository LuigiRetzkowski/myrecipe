// One-off: pull the chosen Unsplash food photo down into public/recipe-default.jpg
// so the app doesn't depend on the unsplash.com CDN at runtime.
//
//   node scripts/download-default-photo.mjs
import { writeFile } from 'node:fs/promises'

const URL = 'https://images.unsplash.com/photo-1466637574441-749b8f19452f?auto=format&fit=crop&w=1200&q=80'
const OUT = 'public/recipe-default.jpg'

const res = await fetch(URL)
if (!res.ok) {
  console.error(`Failed: ${res.status} ${res.statusText}`)
  process.exit(1)
}
const buf = Buffer.from(await res.arrayBuffer())
await writeFile(OUT, buf)
console.log(`Saved ${OUT} (${(buf.length / 1024).toFixed(1)} KB)`)
