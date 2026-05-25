#!/usr/bin/env node
/**
 * MCP Server Starter Template
 *
 * Fork this. Rename. Replace `SERVICE_*` and the two example tools with yours.
 * Build with `npm run build`, install in any MCP client.
 *
 * Pattern shown:
 *   - Single API key from env
 *   - Generic `api()` helper that handles GET + POST + auth header
 *   - Two tools: one read (no required input), one with zod-validated args
 *   - Stdio transport, stderr-only logging (stdout reserved for MCP protocol)
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

// ============================================================
// 1) CONFIG — replace SERVICE_API_KEY with your service's env var
// ============================================================
const SERVICE_API_KEY = process.env.SERVICE_API_KEY;
const SERVICE_BASE_URL = "https://api.example.com/v1"; // ← change

if (!SERVICE_API_KEY) {
  console.error("SERVICE_API_KEY env var is required");
  process.exit(1);
}

// ============================================================
// 2) API HELPER — common pattern, handles auth + JSON + errors
// ============================================================
async function api(
  path: string,
  init: { method?: string; body?: unknown } = {}
): Promise<unknown> {
  const method = init.method ?? "GET";
  const headers: Record<string, string> = {
    Authorization: `Bearer ${SERVICE_API_KEY}`,
    Accept: "application/json",
  };
  let body: BodyInit | undefined;
  if (init.body !== undefined) {
    body = JSON.stringify(init.body);
    headers["Content-Type"] = "application/json";
  }
  const res = await fetch(`${SERVICE_BASE_URL}${path}`, { method, headers, body });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`${method} ${path}: ${res.status} ${text.slice(0, 400)}`);
  }
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    return { raw: text };
  }
}

function ok(payload: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(payload, null, 2) }] };
}

// ============================================================
// 3) SERVER + TOOLS — register each tool with title + description + zod schema
// ============================================================
const server = new McpServer({
  name: "mcp-server-starter", // ← change
  version: "0.1.0",
});

// Example 1: read tool with no required input
server.registerTool(
  "list_items",
  {
    title: "List items",
    description: "List all items on the account. Demonstrates a parameterless tool.",
    inputSchema: {},
  },
  async () => {
    const data = await api("/items");
    return ok(data);
  }
);

// Example 2: write tool with zod-validated input
server.registerTool(
  "create_item",
  {
    title: "Create an item",
    description:
      "Create one item. Demonstrates a tool with required + optional inputs validated by zod.",
    inputSchema: {
      name: z.string().min(1).max(200).describe("Item name"),
      description: z.string().optional().describe("Optional description"),
      tags: z.array(z.string()).optional().describe("Optional tags array"),
    },
  },
  async (args) => {
    const data = await api("/items", { method: "POST", body: args });
    return ok(data);
  }
);

// ============================================================
// 4) START — stdio transport. Stderr-only logging (stdout = MCP frames).
// ============================================================
const transport = new StdioServerTransport();
await server.connect(transport);
console.error("mcp-server-starter running on stdio");
