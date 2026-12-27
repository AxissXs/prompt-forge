/**
 * Minimal MCP (Model Context Protocol) client over HTTP.
 *
 * Performs the standard handshake (initialize → notifications/initialized
 * → tools/list) with JSON-RPC 2.0 and returns the server's tool list.
 * Works with streamable-HTTP MCP servers that allow browser CORS; servers
 * that don't will surface a clear network error in the UI.
 */
export type McpTool = { name: string; description?: string };

type RpcResult = { result?: unknown; error?: { message?: string } };

async function rpc(
  url: string,
  token: string | undefined,
  sessionId: string | null,
  payload: Record<string, unknown>,
): Promise<{ data: RpcResult; sessionId: string | null }> {
  const headers: Record<string, string> = {
    "content-type": "application/json",
    accept: "application/json, text/event-stream",
  };
  if (token?.trim()) headers.authorization = `Bearer ${token.trim()}`;
  if (sessionId) headers["mcp-session-id"] = sessionId;

  let res: Response;
  try {
    res = await fetch(url, { method: "POST", headers, body: JSON.stringify(payload) });
  } catch (e) {
    throw new Error(
      `Could not reach the MCP server at ${url} (${e instanceof Error ? e.message : "network error"}). The server may not allow browser CORS.`,
    );
  }
  const newSession = res.headers.get("mcp-session-id") ?? sessionId;
  const text = await res.text();
  if (!res.ok && res.status !== 202) {
    throw new Error(`MCP server responded ${res.status}: ${text.slice(0, 200)}`);
  }
  if (!text.trim()) return { data: {}, sessionId: newSession };

  // Streamable HTTP servers may answer with SSE (`data: {...}` lines).
  const looksSse = text.includes("\n") && /(^|\n)data:/.test(text);
  const candidates = looksSse
    ? text.split("\n").filter((l) => l.startsWith("data:")).map((l) => l.slice(5).trim()).filter(Boolean)
    : [text];
  let last: RpcResult = {};
  for (const c of candidates) {
    try {
      last = JSON.parse(c) as RpcResult;
      if (last.result !== undefined || last.error) break;
    } catch { /* keep scanning */ }
  }
  return { data: last, sessionId: newSession };
}

export async function mcpListTools(serverUrl: string, token?: string): Promise<McpTool[]> {
  const url = serverUrl.trim();
  if (!url) throw new Error("Enter an MCP server URL first.");
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("That doesn't look like a valid URL.");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("MCP server URL must be http(s).");
  }

  const init = await rpc(url, token, null, {
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: {
      protocolVersion: "2024-11-05",
      capabilities: {},
      clientInfo: { name: "prompt-forge", version: "2.1.0" },
    },
  });
  if (init.data.error) throw new Error(`Initialize failed: ${init.data.error.message ?? "unknown error"}`);

  // Notification (no response expected) — best effort, some servers 202/empty.
  try {
    await rpc(url, token, init.sessionId, { jsonrpc: "2.0", method: "notifications/initialized" });
  } catch { /* tools/list below is the real test */ }

  const list = await rpc(url, token, init.sessionId, {
    jsonrpc: "2.0",
    id: 2,
    method: "tools/list",
    params: {},
  });
  if (list.data.error) throw new Error(`tools/list failed: ${list.data.error.message ?? "unknown error"}`);
  const tools = (list.data.result as { tools?: unknown })?.tools;
  if (!Array.isArray(tools)) return [];
  return tools
    .filter((t): t is Record<string, unknown> => !!t && typeof t === "object")
    .map((t) => ({
      name: String(t.name ?? "unnamed-tool"),
      description: typeof t.description === "string" ? t.description : undefined,
    }));
}
