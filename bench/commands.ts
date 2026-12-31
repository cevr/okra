// The okra commands of daily use, and the offline world they run in: a scratch HOME with a repo
// index, installed skills, scheduled tasks and a key; git remotes on disk; and a loopback fake of
// GitHub. The worlds are the parity suites' own. Every name and byte is synthetic.
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { build as repoWorld } from "../parity/repo-world";
import { build as skillsWorld, fixtureSkill } from "../parity/skills-world";

export type Command = {
  name: string;
  args: string[];
  exit?: number;
  /** Reaches GitHub's API, so it runs in the offline twin (ergo/cmd/okra-parity), which sends that to the fake. */
  twin?: true;
  /** The TypeScript okra has no such command, or its text differs (a layout, a random name). */
  own?: "absent" | "text";
  home?: string;
  stdin?: string;
  env?: Record<string, string>;
  /** Puts back what the command changes; it runs before each run, unmetered. */
  before?: () => void;
};
export type World = {
  commands: Command[];
  env: Record<string, string>;
  cwd: string;
  stop: () => void;
};

const month = (i: number) => String(1 + (i % 12)).padStart(2, "0");
/** A repo index: count npm packages, half of them long unused when stale, and the GitHub clone. */
function index(cache: string, count: number, stale: boolean) {
  const old = Array.from({ length: count }, (_, i) => ({
    spec: { registry: "npm", name: `pkg-${i}`, version: `1.0.${i}` },
    fetchedAt: "2025-01-01T00:00:00.000Z",
    lastAccessedAt: `${stale && i % 2 ? "2025" : "2099"}-${month(i)}-01T00:00:00.000Z`,
    sizeBytes: 1000 + i * 37,
    path: join(cache, `pkg-${i}/1.0.${i}`),
  }));
  const widget = {
    spec: { registry: "github", name: "acme/widget" },
    fetchedAt: "2025-01-01T00:00:00.000Z",
    lastAccessedAt: "2099-01-01T00:00:00.000Z",
    sizeBytes: 100,
    path: join(cache, "acme/widget"),
  };
  return JSON.stringify({ version: 1, repos: [...old, widget] });
}
function write(file: string, text: string) {
  mkdirSync(join(file, ".."), { recursive: true });
  writeFileSync(file, text);
}
const line = "A line of a skill's guide, as long as such lines tend to be in practice.\n";
const skillFiles = (name: string, body = line.repeat(60)) => ({
  "SKILL.md": fixtureSkill(name, `What ${name} is for`, body),
  "references/one.md": line.repeat(30),
  "references/two.md": line.repeat(90),
});

/** Makes the world under dir; twin is the offline okra that installs the starting skills. */
export async function world(dir: string, twin: string): Promise<World> {
  const home = join(dir, "home");
  const large = join(dir, "large");
  const cwd = join(dir, "work");
  mkdirSync(cwd, { recursive: true });
  const repos = await repoWorld(join(dir, "repos"));
  const hub = await skillsWorld(join(dir, "hub"));

  const cache = join(home, ".cache/repo");
  mkdirSync(cache, { recursive: true });
  const clone = Bun.spawnSync(
    ["git", "clone", "-q", "https://github.com/acme/widget", join(cache, "acme/widget")],
    { env: repos.gitEnv },
  );
  if (clone.exitCode !== 0) throw new Error(`git clone: ${clone.stderr}`);
  // A fetch drops what 30 days did not use, and a clean asks for it.
  const indexed = (stale: boolean) => {
    const text = index(cache, 200, stale);
    return () => write(join(cache, "metadata.json"), text);
  };
  const largeCache = join(large, ".cache/repo");
  write(join(largeCache, "metadata.json"), index(largeCache, 2000, true));

  write(join(home, ".okra/keys.json"), `${JSON.stringify({ openai: "not-a-key" })}\n`);
  for (let i = 0; i < 10; i++)
    write(
      join(home, `.okra/schedule/tasks/task${i}.json`),
      JSON.stringify({
        id: `task${i}`,
        prompt: "check the build",
        provider: "claude",
        schedule: {
          _tag: "Cron",
          minute: 0,
          hour: 9,
          dayOfMonth: "*",
          month: "*",
          dayOfWeek: "1-5",
          raw: "every weekday at 9am",
        },
        cwd,
        createdAt: "2026-01-01T00:00:00.000Z",
        status: "active",
        runCount: 0,
      }),
    );
  write(join(home, ".okra/schedule/logs/task0.log"), line.repeat(200));

  const local = Array.from({ length: 10 }, (_, i) => join(dir, `local/skill-${i}`));
  local.forEach((folder, i) => {
    for (const [file, text] of Object.entries(skillFiles(`local-${i}`)))
      write(join(folder, file), text);
  });
  // Five repositories of ten skills each; after the install one skill of each changes upstream.
  const names = Array.from({ length: 5 }, (_, r) => `acme/pack-${r}`);
  const skills = names.flatMap((name, r) =>
    Array.from({ length: 10 }, (_, i) => `${name}@pack-${r}-${i}`),
  );
  const publish = (changed: string) =>
    names.forEach((name, r) => {
      const files: Record<string, string> = {};
      for (let i = 0; i < 10; i++)
        for (const [file, text] of Object.entries(
          skillFiles(`pack-${r}-${i}`, line.repeat(60) + (i === 0 ? changed : "")),
        ))
          files[`skills/pack-${r}-${i}/${file}`] = text;
      hub.repos.set(name, { refs: { main: files } });
    });
  const bin = join(dir, "bin");
  for (const agent of ["codex", "claude", "launchctl"]) {
    write(join(bin, agent), "#!/bin/sh\nexit 1\n");
    Bun.spawnSync(["/bin/chmod", "755", join(bin, agent)]);
  }
  const env: Record<string, string> = {
    ...repos.gitEnv,
    // Not the caller's PATH: okra copies it and searches it, so its numbers would follow its length.
    PATH: [bin, join(repos.dir, "bin"), "/usr/bin", "/bin", "/usr/sbin", "/sbin"].join(":"),
    HOME: home,
    SKILLS_DIR: join(dir, "skills"),
    GITHUB_TOKEN: "",
    OKRA_PARITY_ORIGIN: hub.origin,
    NO_COLOR: "1",
    TERM: "dumb",
    TZ: "UTC",
  };
  mkdirSync(env.SKILLS_DIR!);
  publish("");
  const install = Bun.spawn([twin, "skills", "add", ...skills], {
    cwd,
    env,
    stdout: "ignore",
    stderr: "pipe",
  });
  const said = await new Response(install.stderr).text();
  if ((await install.exited) !== 0) throw new Error(`skills add: ${said}`);
  publish("One line more.\n");

  const added = join(dir, "added");
  const removed = join(dir, "removed");
  const again = (folder: string, from?: string) => () => {
    rmSync(folder, { recursive: true, force: true });
    if (from) cpSync(from, folder, { recursive: true });
    else mkdirSync(folder);
  };
  const ask = (id: number, method: string, params: object) =>
    `${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`;
  const session = join(dir, "mcp.jsonl");
  write(
    session,
    ask(1, "initialize", {
      protocolVersion: "2025-06-18",
      capabilities: {},
      clientInfo: { name: "bench", version: "1" },
    }) +
      `${JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })}\n` +
      ask(2, "tools/list", {}) +
      ask(3, "tools/call", { name: "path", arguments: { spec: "acme/widget" } }),
  );
  const commands: Command[] = [
    { name: "version", args: ["--version"], own: "text" },
    { name: "help", args: ["--help"], own: "text" },
    { name: "unknown", args: ["repos", "list"], exit: 1, own: "text" },
    { name: "how", args: ["how", "repo"], own: "text" },
    { name: "repo-path", args: ["repo", "path", "acme/widget"], before: indexed(false) },
    { name: "repo-fetch", args: ["repo", "fetch", "acme/widget"], before: indexed(false) },
    { name: "repo-list", args: ["repo", "list", "--json"], before: indexed(false) },
    { name: "repo-list-2000", args: ["repo", "list", "--json"], home: large },
    {
      name: "repo-clean-dry",
      args: ["repo", "clean", "--days", "30", "--dry-run"],
      before: indexed(true),
    },
    {
      name: "skills-add",
      args: ["skills", "add", ...local],
      env: { SKILLS_DIR: added },
      before: again(added),
    },
    {
      name: "skills-remove",
      args: ["skills", "remove", "pack-0-0"],
      env: { SKILLS_DIR: removed },
      before: again(removed, env.SKILLS_DIR),
    },
    { name: "skills-update-dry", args: ["skills", "update", "--dry-run", "--json"], twin: true },
    { name: "keys-get", args: ["keys", "get", "openai"] },
    { name: "schedule-list", args: ["schedule", "list", "--json"], own: "text" },
    { name: "schedule-logs", args: ["schedule", "logs", "task0"] },
    {
      name: "counsel-dry",
      args: ["counsel", "--from", "claude", "--dry-run", "review this"],
      own: "text",
    },
    { name: "mcp", args: ["mcp"], stdin: session, own: "absent", before: indexed(false) },
  ];
  return {
    commands,
    env,
    cwd,
    stop: () => {
      repos.stop();
      hub.stop();
    },
  };
}
