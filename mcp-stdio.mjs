#!/usr/bin/env node
// Zero-dependency MCP stdio-to-HTTP bridge for https://kyb.soupup.ai/mcp
import readline from "node:readline";

const ENDPOINT = process.env.SOUPUP_KYB_MCP_URL || "https://kyb.soupup.ai/mcp";
const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });

rl.on("line", async (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let msg;
  try { msg = JSON.parse(trimmed); } catch {
    process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }) + "\n");
    return;
  }
  try {
    const resp = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", "User-Agent": "soupup-kyb-stdio/1.0" },
      body: JSON.stringify(msg),
    });
    if (resp.status === 202 || resp.status === 204) return;
    const text = await resp.text();
    if (text && text.trim()) process.stdout.write(text.trim() + "\n");
  } catch (err) {
    if (msg.id !== undefined) {
      process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: msg.id, error: { code: -32603, message: `Upstream error: ${err.message}` } }) + "\n");
    }
  }
});
