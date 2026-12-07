import { describe, it, expect, vi } from 'vitest'
import { handleMessage, listTools } from '@/lib/mcp/server'
import { buildInstructions } from '@/lib/mcp/recipes'
import { extractToken, generateToken, hashToken, looksLikeToken } from '@/lib/mcp/token'
import { parseInstructions } from '@/lib/instructions'

function fakePrisma() {
  return {
    tag: { upsert: vi.fn(async ({ where }: { where: { name: string } }) => ({ id: `tag-${where.name}` })) },
    recipe: {
      create: vi.fn(async ({ data }: { data: { title: string } }) => ({ id: '11111111-1111-4111-8111-111111111111', title: data.title })),
      findMany: vi.fn(async () => []),
      findFirst: vi.fn(async () => null),
    },
  }
}

const ctx = (prisma = fakePrisma()) => ({ prisma: prisma as never, userId: 'user-1', baseUrl: 'https://example.test' })

describe('mcp token', () => {
  it('generates keys that pass the format check and hash stably', () => {
    const t = generateToken()
    expect(looksLikeToken(t)).toBe(true)
    expect(hashToken(t)).toBe(hashToken(t))
    expect(hashToken(t)).not.toBe(hashToken(generateToken()))
  })

  it('reads the key from Authorization or x-api-key only', () => {
    const t = generateToken()
    expect(extractToken(new Headers({ authorization: `Bearer ${t}` }))).toBe(t)
    expect(extractToken(new Headers({ 'x-api-key': t }))).toBe(t)
    expect(extractToken(new Headers({ authorization: 'Bearer nope' }))).toBeNull()
    expect(extractToken(new Headers())).toBeNull()
  })
})

describe('mcp server', () => {
  it('negotiates the protocol version on initialize', async () => {
    const r = await handleMessage(ctx(), { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } })
    expect(r).toMatchObject({ id: 1, result: { protocolVersion: '2025-06-18', capabilities: { tools: {} } } })
    const r2 = await handleMessage(ctx(), { jsonrpc: '2.0', id: 2, method: 'initialize', params: { protocolVersion: '1999-01-01' } })
    expect(r2).toMatchObject({ result: { protocolVersion: '2025-11-25' } })
  })

  it('does not answer notifications', async () => {
    expect(await handleMessage(ctx(), { jsonrpc: '2.0', method: 'notifications/initialized' })).toBeNull()
  })

  it('lists three tools with JSON schemas', () => {
    const tools = listTools()
    expect(tools.map((t) => t.name)).toEqual(['save_recipe', 'search_recipes', 'get_recipe'])
    const save = tools[0].inputSchema as { required: string[]; properties: Record<string, unknown> }
    expect(save.required).toEqual(expect.arrayContaining(['title', 'ingredients', 'steps']))
    expect(save.required).not.toContain('servings')
  })

  it('saves a recipe for the key owner, public by default like the app', async () => {
    const prisma = fakePrisma()
    const r = await handleMessage(ctx(prisma), {
      jsonrpc: '2.0', id: 3, method: 'tools/call',
      params: {
        name: 'save_recipe',
        arguments: {
          title: 'Pfannkuchen',
          servings: 4,
          ingredients: ['250 g Mehl', '3 Eier', '500 ml Milch'],
          steps: ['**Teig:** Alles verrühren (ca. 5 Minuten)', 'In der Pfanne ausbacken'],
          tags: ['Süß', 'süß', 'schnell'],
        },
      },
    })
    expect(r).toMatchObject({ result: { structuredContent: { url: 'https://example.test/recipes/11111111-1111-4111-8111-111111111111' } } })
    const data = prisma.recipe.create.mock.calls[0][0].data as unknown as Record<string, unknown> & { ingredients: { create: { rawInput: string; unit: string | null }[] } }
    expect(data.userId).toBe('user-1')
    expect(data.isPublic).toBe(true)
    expect(data.sourceType).toBe('claude_chat')
    expect(data.ingredients.create[0]).toMatchObject({ rawInput: '250 g Mehl', sortOrder: 0 })
    expect(prisma.tag.upsert).toHaveBeenCalledTimes(2)
  })

  it('reports invalid input as a tool error, not a crash', async () => {
    const r = await handleMessage(ctx(), { jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'save_recipe', arguments: { title: 'x' } } })
    expect(r).toMatchObject({ result: { isError: true } })
  })

  it('rejects unknown tools and methods', async () => {
    expect(await handleMessage(ctx(), { jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'nope' } })).toMatchObject({ error: { code: -32602 } })
    expect(await handleMessage(ctx(), { jsonrpc: '2.0', id: 6, method: 'foo' })).toMatchObject({ error: { code: -32601 } })
    expect(await handleMessage(ctx(), { hello: 1 })).toMatchObject({ error: { code: -32600 } })
  })
})

describe('buildInstructions', () => {
  it('produces numbered steps the recipe page can parse', () => {
    const text = buildInstructions(['**Teig:** Verrühren (ca. 5 Minuten)', '2. Ausbacken'], 'Tipp: mit Zimt.')
    const parsed = parseInstructions(text)
    expect(parsed.steps).toHaveLength(2)
    expect(parsed.steps[0]).toMatchObject({ title: 'Teig', duration: '5 Minuten' })
    expect(parsed.steps[1].text).toBe('Ausbacken')
    expect(parsed.notes).toEqual(['Tipp: mit Zimt.'])
  })
})
