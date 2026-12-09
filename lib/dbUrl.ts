// Supabase's free pooler hands out only 15 database connections in total, and
// Prisma would by default open several per server process (about twice the
// number of CPU cores). One local dev server could take all of them and
// lock the live site out. This caps what each process may open, unless the
// connection string already sets its own `connection_limit`.
export function limitConnections(url: string | undefined, limit: number): string | undefined {
  if (!url) return url
  if (/[?&]connection_limit=/.test(url)) return url
  return `${url}${url.includes('?') ? '&' : '?'}connection_limit=${limit}`
}
