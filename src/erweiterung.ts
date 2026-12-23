// Extension point. The public edition registers nothing here; the build of an edition passed on
// privately (tools/build.mjs --edition) replaces this file with that edition's module.
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

export const AUSGABE = "";
export const HINWEISE = "";

export function erweitern(_server: McpServer): void {
  // nothing to add in the public edition
}
