// A name in the lock, or in a record, is a folder's only as the disk spells it.
// Many disks find one folder by several names: `MINE` for `mine`, or the two
// Unicode forms of `café`. okra may not act on a folder it finds that way.
//
//   bun parity/spelling.ts [--binary=FILE]
//
// On macOS it makes two APFS disk images, one that heeds case and one that does
// not, and detaches and deletes them; elsewhere it takes the scratch folder's disk.
import { spawnSync } from "node:child_process";
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join, resolve } from "node:path";

const binary = resolve(
  process.argv.find((a) => a.startsWith("--binary="))?.slice(9) ??
    join(import.meta.dir, "../bin/okra-ergo"),
);
const work = mkdtempSync(
  join(process.env.OKRA_PARITY_SCRATCH ?? "/tmp/opencode/linear-port", "spelling-"),
);
const run = (...command: string[]) =>
  spawnSync(command[0]!, command.slice(1), { encoding: "utf8" });

function put(path: string, text: string) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}
const text = (name: string, version: string) =>
  `---\nname: "${name}"\ndescription: d\n---\n${version}\n`;
/** The lock's hash of a skill that is one SKILL.md. */
const hashOf = (body: string) =>
  `sha256:${createHash("sha256")
    .update(`SKILL.md\0${Buffer.byteLength(body)}\0${body}`)
    .digest("hex")}`;

let failed = 0;
function report(name: string, good: number, of: number) {
  if (good !== of || of === 0) failed++;
  console.log(`${good === of && of > 0 ? "ok  " : "FAIL"} ${name}: ${good} of ${of}`);
}

const forms: [what: string, his: string, entry: string][] = [
  ["case", "mine", "MINE"],
  ["Unicode form", "caf\u00e9", "cafe\u0301"],
  ["Unicode form, the other way", "cafe\u0301", "caf\u00e9"],
];

function judge(volume: string, disk: string) {
  const home = join(disk, "home");
  const skills = join(home, "skills");
  const source = join(home, "source");
  const lock = join(skills, ".skill-lock.json");
  const env = { HOME: home, SKILLS_DIR: skills, PATH: "/usr/bin:/bin", TMPDIR: work };
  const okra = (...args: string[]) => {
    const done = spawnSync(binary, args, { env, cwd: home, encoding: "utf8" });
    return { status: done.status, said: done.stdout + done.stderr };
  };
  const held = () => Object.keys(JSON.parse(readFileSync(lock, "utf8")).skills);

  for (const [what, his, entry] of forms) {
    const own = text("his own", "his");
    const look = () =>
      JSON.stringify(
        readdirSync(skills)
          .filter((n) => n === his)
          .flatMap((n) => [
            n,
            lstatSync(join(skills, n)).ino,
            ...readdirSync(join(skills, n)).map((f) => [
              f,
              lstatSync(join(skills, n, f)).ino,
              readFileSync(join(skills, n, f), "utf8"),
            ]),
          ]),
      );
    const set = (hash?: string) => {
      rmSync(home, { recursive: true, force: true });
      put(join(skills, his, "SKILL.md"), own);
      put(join(source, entry, "SKILL.md"), "no name in front\n");
      const at = "2026-01-01T00:00:00.000Z";
      const e = { source: `local:${join(source, entry)}`, skillPath: "SKILL.md", hash };
      writeFileSync(
        lock,
        `${JSON.stringify({ version: 1, skills: hash ? { [entry]: { ...e, installedAt: at, updatedAt: at } } : {} })}\n`,
      );
      return look();
    };
    set();
    const one = existsSync(join(skills, entry));
    const hashes = [hashOf(own), "sha256:0"];
    const commands: [string, string[]][] = [
      ["the list", ["skills"]],
      ["update", ["skills", "update"]],
      ["update --force", ["skills", "update", "--force"]],
      ["update --dry-run", ["skills", "update", "--dry-run"]],
      ["add", ["skills", "add", join(source, entry)]],
      ["remove SRC", ["skills", "remove", join(source, entry)]],
      ["remove SRC, a folder of them", ["skills", "remove", source]],
    ];
    const title = `${volume}, ${what} (${one ? "one name" : "two names"})`;
    for (const [next, args] of commands) {
      let good = 0;
      for (const hash of hashes) {
        const was = set(hash);
        const done = okra(...args);
        const refused = done.said
          .split("\n")
          .some((l) => l.startsWith("Refused: ") && l.includes(JSON.stringify(entry)));
        if (done.status === 0 && look() === was && refused === one) good++;
      }
      report(`${title}: his folder stays, the entry is refused by ${next}`, good, hashes.length);
    }
    // Asked for by name, it is the folder's if it holds what the lock says.
    let good = 0;
    for (const hash of hashes) {
      const was = set(hash);
      const done = okra("skills", "remove", entry);
      const gone = !existsSync(join(skills, his));
      const proved = one && hash === hashes[0];
      if (done.status === 0 && held().length === 0 && (proved ? gone : look() === was)) good++;
    }
    report(
      `${title}: remove NAME takes the folder only if the lock proves it`,
      good,
      hashes.length,
    );

    // A record that names it: okra was killed when it had moved the folder in.
    good = 0;
    const record = (perm: number, body: string) =>
      [
        "place",
        `new folder ${perm} 0 - "."`,
        `new file ${perm & 0o666} ${Buffer.byteLength(body)} ${createHash("sha256").update(body).digest("hex")} "SKILL.md"`,
        JSON.stringify({
          version: 1,
          skills: {
            [entry]: {
              source: `local:${join(source, entry)}`,
              skillPath: "SKILL.md",
              hash: hashOf(body),
              installedAt: "",
              updatedAt: "",
            },
          },
        }),
        "",
      ].join("\n");
    for (const body of [own, "other"]) {
      const was = set();
      const area = join(skills, ".okra-staging");
      const room = join(area, `0-${"a".repeat(32)}`);
      mkdirSync(room, { recursive: true });
      for (const at of [area, room])
        run(
          "ln",
          "-s",
          `okra made ${at === area ? ".okra-staging" : room.slice(area.length + 1)} beside this link and removes it`,
          `${at}.mark`,
        );
      const perm = lstatSync(join(skills, his)).mode & 0o777;
      writeFileSync(join(room, "note"), record(perm, body));
      const first = okra("skills");
      const known = held().length === (one && body === own ? 1 : 0);
      const done = okra("skills", "update", "--force");
      if (first.status === 0 && done.status === 0 && known && look() === was) good++;
    }
    report(
      `${title}: a record is his folder's only if it proves the contents, and he keeps it`,
      good,
      2,
    );
  }
}

try {
  if (process.platform === "darwin")
    for (const [volume, fs] of [
      ["APFS that takes case for one", "APFS"],
      ["APFS that heeds case", "Case-sensitive APFS"],
    ] as const) {
      const image = join(work, `${fs}.dmg`);
      const at = join(work, fs);
      mkdirSync(at);
      const made = run(
        "hdiutil",
        "create",
        "-size",
        "64m",
        "-fs",
        fs,
        "-volname",
        "okra-spelling",
        image,
      );
      if (made.status !== 0) throw new Error(`hdiutil create: ${made.stderr}`);
      const attached = run("hdiutil", "attach", "-nobrowse", "-mountpoint", at, image);
      if (attached.status !== 0) throw new Error(`hdiutil attach: ${attached.stderr}`);
      try {
        judge(volume, at);
      } finally {
        const off = run("hdiutil", "detach", "-force", at);
        if (off.status !== 0) report(`detached ${volume}: ${off.stderr}`, 0, 1);
      }
    }
  else judge("this disk", work);
} finally {
  rmSync(work, { recursive: true, force: true });
}
console.log(`SPELLING EXIT: ${failed ? 1 : 0}`);
process.exit(failed ? 1 : 0);
