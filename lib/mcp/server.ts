import { z } from 'zod'
import type { PrismaClient } from '@prisma/client'
import {
  SaveRecipeInput, SearchRecipesInput, GetRecipeInput,
  saveRecipe, searchRecipes, getRecipe,
} from './recipes'

// A small, stateless MCP server (Streamable HTTP transport, JSON responses
// only, no sessions). That is all claude.ai needs to call tools, and it runs
// fine as a normal Vercel function without long-lived connections.

export const SUPPORTED_PROTOCOL_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05']
const SERVER_INFO = { name: 'myrecipe', title: 'Rezepte-App', version: '1.0.0' }

const INSTRUCTIONS =
  'Rezepte-App des Nutzers. Wenn der Nutzer ein Rezept aus dem Chat speichern/importieren möchte, ' +
  'rufe save_recipe mit dem vollständigen Rezept auf (alle Zutaten mit Mengen, alle Schritte). ' +
  'Verwende die Sprache des Rezepts im Chat. Mit search_recipes und get_recipe kannst du gespeicherte Rezepte finden und lesen.'

export type McpContext = { prisma: PrismaClient; userId: string; baseUrl: string }

type ToolDef = {
  name: string
  title: string
  description: string
  input: z.ZodType
  annotations: Record<string, boolean | string>
  run: (ctx: McpContext, args: never) => Promise<{ text: string; structured?: Record<string, unknown> } | null>
}

const TOOLS: ToolDef[] = [
  {
    name: 'save_recipe',
    title: 'Rezept speichern',
    description:
      'Saves a recipe into the user\'s recipe app. Use it when the user wants to keep, save or import a recipe from this conversation. ' +
      'Pass the complete recipe: every ingredient with its amount and every step.',
    input: SaveRecipeInput,
    annotations: { title: 'Rezept speichern', readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    run: saveRecipe as ToolDef['run'],
  },
  {
    name: 'search_recipes',
    title: 'Rezepte suchen',
    description: 'Lists the user\'s saved recipes, newest first, optionally filtered by a word in the title.',
    input: SearchRecipesInput,
    annotations: { title: 'Rezepte suchen', readOnlyHint: true, openWorldHint: false },
    run: searchRecipes as ToolDef['run'],
  },
  {
    name: 'get_recipe',
    title: 'Rezept ansehen',
    description: 'Returns one saved recipe with ingredients and steps.',
    input: GetRecipeInput,
    annotations: { title: 'Rezept ansehen', readOnlyHint: true, openWorldHint: false },
    run: getRecipe as ToolDef['run'],
  },
]

function inputSchema(schema: z.ZodType) {
  const json = z.toJSONSchema(schema, { io: 'input' }) as Record<string, unknown>
  delete json.$schema
  return json
}

export function listTools() {
  return TOOLS.map((t) => ({
    name: t.name,
    title: t.title,
    description: t.description,
    inputSchema: inputSchema(t.input),
    annotations: t.annotations,
  }))
}

type JsonRpcId = string | number
type JsonRpcRequest = { jsonrpc: '2.0'; id?: JsonRpcId | null; method: string; params?: Record<string, unknown> }

const rpcError = (id: JsonRpcId | null, code: number, message: string) =>
  ({ jsonrpc: '2.0' as const, id, error: { code, message } })
const rpcResult = (id: JsonRpcId, result: unknown) => ({ jsonrpc: '2.0' as const, id, result })

function toolError(text: string) {
  return { content: [{ type: 'text', text }], isError: true }
}

async function callTool(ctx: McpContext, params: Record<string, unknown> | undefined) {
  const tool = TOOLS.find((t) => t.name === params?.name)
  if (!tool) return null
  const parsed = tool.input.safeParse(params?.arguments ?? {})
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.') || 'input'}: ${i.message}`).join('; ')
    return toolError(`Ungültige Eingabe: ${issues}`)
  }
  try {
    const out = await tool.run(ctx, parsed.data as never)
    if (!out) return toolError('Rezept nicht gefunden.')
    return {
      content: [{ type: 'text', text: out.text }],
      ...(out.structured ? { structuredContent: out.structured } : {}),
    }
  } catch (err) {
    console.error('[mcp] tool failed', tool.name, err)
    return toolError('Das hat leider nicht geklappt (Serverfehler). Bitte später nochmal versuchen.')
  }
}

// Handles one JSON-RPC message. Returns null for notifications (no reply).
export async function handleMessage(ctx: McpContext, msg: unknown) {
  if (!msg || typeof msg !== 'object' || (msg as JsonRpcRequest).jsonrpc !== '2.0' || typeof (msg as JsonRpcRequest).method !== 'string') {
    return rpcError(null, -32600, 'Invalid Request')
  }
  const req = msg as JsonRpcRequest
  const isNotification = req.id === undefined || req.id === null
  if (isNotification) return null
  const id = req.id as JsonRpcId

  switch (req.method) {
    case 'initialize': {
      const requested = req.params?.protocolVersion
      const protocolVersion = typeof requested === 'string' && SUPPORTED_PROTOCOL_VERSIONS.includes(requested)
        ? requested
        : SUPPORTED_PROTOCOL_VERSIONS[0]
      return rpcResult(id, {
        protocolVersion,
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVER_INFO,
        instructions: INSTRUCTIONS,
      })
    }
    case 'ping':
      return rpcResult(id, {})
    case 'tools/list':
      return rpcResult(id, { tools: listTools() })
    case 'tools/call': {
      const result = await callTool(ctx, req.params)
      if (!result) return rpcError(id, -32602, `Unknown tool: ${String(req.params?.name)}`)
      return rpcResult(id, result)
    }
    case 'resources/list':
      return rpcResult(id, { resources: [] })
    case 'prompts/list':
      return rpcResult(id, { prompts: [] })
    default:
      return rpcError(id, -32601, `Method not found: ${req.method}`)
  }
}
