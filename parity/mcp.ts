// Builds Go because the contract is process-visible: `okra mcp` speaks the
// protocol alone on standard output, over the cache the command line reads.
// The law ToolsAnswerAsTheApi holds the answers in process; this holds the
// shipped command: its handshake, its tools and one call on a seeded cache.
//
//   bun parity/mcp.ts [--binary=PATH]
import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
const scratch = process.env.OKRA_PARITY_SCRATCH ?? "/tmp/opencode/okra-mcp";
await mkdir(scratch, { recursive: true });
const binary =
  process.argv.find((a) => a.startsWith("--binary="))?.slice(9) ??
  join(root, "bin/okra-ergo-parity");
const home = await mkdtemp(join(scratch, "mcp-"));
const path = ".cache/repo/npm/left-pad/default";
const stamp = "2026-01-01T00:00:00.000Z";
await mkdir(join(home, path), { recursive: true });
await writeFile(
  join(home, ".cache/repo/metadata.json"),
  JSON.stringify({
    version: 1,
    repos: [
      {
        spec: { registry: "npm", name: "left-pad" },
        fetchedAt: stamp,
        lastAccessedAt: stamp,
        sizeBytes: 10,
        path,
      },
    ],
  }),
);
const okra = (args: string[], input = "") => {
  // The deadline stops only a hung server, which then fails the status check.
  const r = spawnSync(binary, args, {
    cwd: home,
    input,
    encoding: "utf8",
    timeout: 60_000,
    env: {
      PATH: process.env.PATH ?? "/usr/bin:/bin",
      HOME: ".",
      NO_COLOR: "1",
      OKRA_PARITY_ORIGIN: "http://127.0.0.1:9",
    },
  });
  if (r.status !== 0 || r.stderr !== "")
    throw new Error(`okra ${args.join(" ")}: status ${r.status} ${r.signal}: ${r.stderr}`);
  return r.stdout;
};
const ask = (id: number, method: string, params: object) => ({
  jsonrpc: "2.0",
  id,
  method,
  params,
});
const session = [
  ask(1, "initialize", {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "parity", version: "1" },
  }),
  { jsonrpc: "2.0", method: "notifications/initialized" },
  ask(2, "tools/list", {}),
  ask(3, "tools/call", { name: "path", arguments: { spec: "npm:left-pad" } }),
  ask(4, "tools/call", { name: "path", arguments: { spec: "npm:absent" } }),
];
const out = okra(["mcp"], session.map((m) => `${JSON.stringify(m)}\n`).join(""));
const answers = new Map(
  out
    .trimEnd()
    .split("\n")
    .map((line) => JSON.parse(line))
    .map((m) => [m.id, m]),
);
const same = (what: string, got: unknown, want: unknown) => {
  if (JSON.stringify(got) !== JSON.stringify(want))
    throw new Error(
      `mcp mismatch: ${what}\n got ${JSON.stringify(got)}\nwant ${JSON.stringify(want)}`,
    );
};
same("answered ids", [...answers.keys()], [1, 2, 3, 4]);
same("server name", answers.get(1).result.serverInfo.name, "okra");
same(
  "tools",
  answers.get(2).result.tools.map((t: { name: string }) => t.name),
  ["fetch", "list", "remove", "clean", "path"],
);
const text = (id: number) => answers.get(id).result.content[0].text;
same(
  "path as the command line prints it",
  JSON.parse(text(3)),
  okra(["repo", "path", "npm:left-pad"]).trimEnd(),
);
same("an absent repository is a tool error", answers.get(4).result.isError, true);
console.log("MCP EXIT: 0 (handshake, 5 tools, 2 calls)");
