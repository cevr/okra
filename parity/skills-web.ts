// Skills from a website: `okra skills add <url>` of a Markdown skill file,
// and update, list and remove of what it installed. The TypeScript CLI had
// no such source, so there is no frozen record: this suite states the
// contract itself. Every page is the loopback fake's (skills-world /web/),
// every name synthetic; no case reaches a real site or the owner's skills.
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, readdir, writeFile } from "node:fs/promises";
import { join, resolve as resolvePath } from "node:path";
import { build, fixtureSkill, fixtureToken, seed, type World } from "./skills-world";

const root = resolvePath(import.meta.dir, "..");
const scratch = process.env.OKRA_PARITY_SCRATCH ?? "/tmp/opencode/linear-port";
await mkdir(scratch, { recursive: true });
const binary =
  process.argv.find((a) => a.startsWith("--binary="))?.slice(9) ??
  join(root, "bin/okra-ergo-parity");
const world: World = await build(await mkdtemp(join(scratch, "skills-web-world-")));
seed(world);
const dir = await mkdtemp(join(scratch, "skills-web-"));
const skillsDir = join(dir, "skills");
const web = (path: string) => `${world.origin}/web/${path}`;

async function okra(...args: string[]) {
  const child = Bun.spawn([binary, ...args], {
    cwd: dir,
    stdout: "pipe",
    stderr: "pipe",
    timeout: 120_000,
    env: {
      PATH: `${world.bin}:/usr/bin:/bin`,
      HOME: ".",
      NO_COLOR: "1",
      TERM: "dumb",
      FAKE_GH: "unauthed",
      OKRA_PARITY_ORIGIN: world.origin,
      SKILLS_DIR: "skills",
      GITHUB_TOKEN: fixtureToken,
    },
  });
  const [out, err, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  return { out, err, code };
}

let checks = 0;
function expect(ok: boolean, what: string, detail?: unknown) {
  if (!ok) throw new Error(`${what}${detail === undefined ? "" : `: ${JSON.stringify(detail)}`}`);
  checks++;
}
const text = (path: string) => readFile(join(skillsDir, path), "utf8").catch(() => undefined);
const lock = async () => JSON.parse((await text(".skill-lock.json")) ?? '{"skills":{}}').skills;
const tree = async () => (await readdir(skillsDir).catch(() => [] as string[])).sort();
// The lock's hash of a one-file skill: skills.Hash over SKILL.md.
const hashOf = (body: string) =>
  `sha256:${createHash("sha256")
    .update(`SKILL.md\0${Buffer.byteLength(body)}\0${body}`)
    .digest("hex")}`;
const report = (out: string) => JSON.parse(out);

const hex = fixtureSkill("Hex", "A skill published as one file");
const kit = fixtureSkill("kit", "A second web skill");
world.pages.set("hex/skill.md", { body: hex });
world.pages.set("kit.md", { body: kit, type: "text/plain" });
world.pages.set("page.html", { body: "<!doctype html><title>Hex</title>", type: "text/html" });
world.pages.set("plain.md", { body: "# Just Markdown\n\nNo front matter.\n" });
world.pages.set("big.md", { body: fixtureSkill("big", "Too large", "x".repeat(1_048_576)) });
world.pages.set("down.md", { body: "unavailable", status: 503 });
world.pages.set("escape.md", { body: fixtureSkill("../../escape", "Tries a path") });

try {
  // add from a URL: <frontmatter name>/SKILL.md and a lock entry whose source is the URL.
  let r = await okra("skills", "add", web("hex/skill.md"));
  expect(r.code === 0 && r.out.includes("1 installed"), "add from a URL installs", r);
  expect((await text("hex/SKILL.md")) === hex, "the file is the page's bytes");
  let l = await lock();
  expect(
    JSON.stringify(Object.keys(l.hex).sort()) ===
      JSON.stringify(["hash", "installedAt", "skillPath", "source", "updatedAt"]) &&
      l.hex.source === web("hex/skill.md") &&
      l.hex.skillPath === "SKILL.md" &&
      l.hex.hash === hashOf(hex),
    "the lock entry names the URL",
    l.hex,
  );

  // A response that is not a skill file fails with one line and writes nothing.
  const before = { tree: await tree(), lock: await text(".skill-lock.json") };
  for (const [page, says] of [
    ["page.html", "HTML page"],
    ["plain.md", "no front matter"],
    ["big.md", "larger than 1048576 bytes"],
    ["down.md", "HTTP 503"],
    ["missing.md", "HTTP 404"],
  ] as const) {
    r = await okra("skills", "add", web(page));
    const lines = r.err.trimEnd().split("\n");
    expect(
      lines.length === 1 &&
        lines[0]!.startsWith(`  Failed: ${web(page)}: `) &&
        lines[0]!.includes(says),
      `add of ${page} fails with one line`,
      r,
    );
    expect(
      JSON.stringify({ tree: await tree(), lock: await text(".skill-lock.json") }) ===
        JSON.stringify(before),
      `add of ${page} writes nothing`,
    );
  }

  // The name is a folder name: no path separators reach the skills folder.
  r = await okra("skills", "add", web("escape.md"));
  expect(
    r.code === 0 && (await text("escape/SKILL.md")) !== undefined,
    "a path name stays inside",
    r,
  );
  expect(!(await readdir(dir)).includes("escape"), "nothing is written outside the skills folder");
  await okra("skills", "remove", "escape");

  // A GitHub tree URL still takes the GitHub path.
  r = await okra("skills", "add", "https://github.com/acme/tools/tree/main/skills/alpha");
  l = await lock();
  expect(
    r.code === 0 &&
      l.alpha?.source === "acme/tools#main" &&
      l.alpha?.skillPath === "skills/alpha/SKILL.md",
    "a github tree URL installs from GitHub",
    { r, alpha: l.alpha },
  );
  expect((await text("alpha/refs/notes.md")) === "notes\n", "with the whole skill folder");

  r = await okra("skills", "add", web("kit.md"));
  expect(
    r.code === 0 && (await text("kit/SKILL.md")) === kit,
    "a text/plain skill file installs",
    r,
  );

  // update: unchanged.
  r = await okra("skills", "update", "--dry-run", "--json");
  let rep = report(r.out);
  expect(r.code === 0 && rep.unchanged === 3 && rep.outdated.length === 0, "update: unchanged", r);

  // update: outdated, then rewritten.
  const hex2 = fixtureSkill("Hex", "A skill published as one file, revised");
  world.pages.set("hex/skill.md", { body: hex2 });
  r = await okra("skills", "update", "--dry-run", "--json");
  rep = report(r.out);
  expect(
    rep.outdated.length === 1 &&
      rep.outdated[0].name === "hex" &&
      rep.outdated[0].source === web("hex/skill.md") &&
      rep.unchanged === 2,
    "update --dry-run: outdated",
    rep,
  );
  expect((await text("hex/SKILL.md")) === hex, "a dry run writes nothing");
  r = await okra("skills", "update", "--json");
  rep = report(r.out);
  l = await lock();
  expect(
    rep.outdated.length === 1 &&
      (await text("hex/SKILL.md")) === hex2 &&
      l.hex.hash === hashOf(hex2),
    "update: rewritten, the lock's hash follows",
    rep,
  );

  // update: modified, left alone without --force.
  await writeFile(join(skillsDir, "hex/SKILL.md"), `${hex2}local edit\n`);
  world.pages.set("hex/skill.md", { body: hex });
  r = await okra("skills", "update", "--json");
  rep = report(r.out);
  expect(
    rep.modified.length === 1 &&
      rep.modified[0].name === "hex" &&
      (await text("hex/SKILL.md")) === `${hex2}local edit\n`,
    "update: a local edit is modified and kept",
    rep,
  );
  r = await okra("skills", "update", "--force", "--json");
  expect((await text("hex/SKILL.md")) === hex, "--force overwrites it", r);

  // update: failed with the reason; one failed web skill never stops the others.
  const kit2 = fixtureSkill("kit", "A second web skill, revised");
  world.pages.set("hex/skill.md", { body: "gone", status: 500 });
  world.pages.set("kit.md", { body: kit2, type: "text/plain" });
  r = await okra("skills", "update", "--json");
  rep = report(r.out);
  expect(
    rep.failed.length === 1 &&
      rep.failed[0].name === "hex" &&
      rep.failed[0].reason.includes("HTTP 500") &&
      rep.outdated.some((o: { name: string }) => o.name === "kit") &&
      (await text("kit/SKILL.md")) === kit2 &&
      (await text("hex/SKILL.md")) === hex,
    "update: a failed fetch is failed, the others update",
    rep,
  );
  world.pages.set("hex/skill.md", { body: "<html></html>", type: "text/html" });
  r = await okra("skills", "update", "--dry-run", "--json");
  rep = report(r.out);
  expect(
    rep.failed.length === 1 && rep.failed[0].reason.includes("HTML page"),
    "update: a page that is no longer a skill file is failed",
    rep,
  );

  // list and remove.
  r = await okra("skills");
  expect(
    r.code === 0 && r.out.includes("3 skill(s) managed") && r.out.includes("  Hex\n"),
    "list shows it",
    r,
  );
  r = await okra("skills", "remove", "hex");
  l = await lock();
  expect(
    r.code === 0 &&
      (await text("hex/SKILL.md")) === undefined &&
      l.hex === undefined &&
      l.kit !== undefined,
    "remove takes the folder and the lock entry",
    r,
  );
  expect(world.leaks.length === 0, "no credential reached a website", world.leaks);
} finally {
  world.stop();
}
console.log(`SKILLS WEB EXIT: 0 (${checks} checks)`);
