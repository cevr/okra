# @cvr/okra

## 0.16.1

### Patch Changes

- [`80791c7`](https://github.com/cevr/okra/commit/80791c7e1346476c487ceb2bd5bde7306faf539e) - `okra repo clean` and `okra skills` remove only what okra can prove it made, and never through a link. A folder, file or link that okra did not record is left in place and named in a warning.

  An interrupted `repo clean`, `skills add` or `skills update` is finished or cleaned up by the next run, the skills lock agrees with the folder after it, and `skills add` completes a half-installed skill that an earlier version left behind.

## 0.16.0

### Minor Changes

- [#35](https://github.com/cevr/okra/pull/35) [`b4efe86`](https://github.com/cevr/okra/commit/b4efe862141ff78ad88045fa1d012019ada1258d) Thanks [@cevr](https://github.com/cevr)! - `okra mcp` offers the repo cache to an agent as Model Context Protocol tools on standard input and output: `fetch`, `list`, `remove`, `clean` and `path`. `okra repo` is unchanged.

- [`6a2905b`](https://github.com/cevr/okra/commit/6a2905b271d27555216e368cbba880973a8ffb65) Thanks [@cevr](https://github.com/cevr)! - `okra skills add <url>` installs a skill published as one Markdown file on a website (any http(s) URL not on github.com, such as `https://anoma.ly/hex/skill.md`): the file's front matter names the skill, it installs as `<name>/SKILL.md`, and its lock entry records the URL, so `update`, `list` and `remove` handle it as any other skill. A response that is not a skill file (HTML, no front matter, over 1 MiB, a non-2xx status) fails with one line and writes nothing.

### Patch Changes

- [#34](https://github.com/cevr/okra/pull/34) [`741f896`](https://github.com/cevr/okra/commit/741f8968eace0a37615004d142137bba9627bc25) Thanks [@cevr](https://github.com/cevr)! - Build with a current Ergo compiler. No command changes.

## 0.15.0

### Minor Changes

- [#31](https://github.com/cevr/okra/pull/31) [`29159f3`](https://github.com/cevr/okra/commit/29159f33e52c60a1d094ba638d5dae04313cf826) Thanks [@cevr](https://github.com/cevr)! - `okra image --antigravity` generates through Antigravity (`agy`) on the Google AI plan: one sandboxed print-mode turn whose only allowed act is its image tool, the JPEG copied to the asked path and the conversation deleted.

## 0.14.0

### Minor Changes

- [#29](https://github.com/cevr/okra/pull/29) [`1f59cde`](https://github.com/cevr/okra/commit/1f59cde1d088db7a684f42d6ecd05f52fadb7dfa) Thanks [@cevr](https://github.com/cevr)! - `okra` is now a native binary built with [Ergo](https://github.com/cevr/ergo) instead of a Bun program. The package holds a small `sh` launcher and one binary per platform. It has no postinstall step and needs no Bun or Node to run.

  What you will notice:

  - Supported platforms are macOS and Linux on arm64 and x64. On any other platform the launcher prints one line and exits 1.
  - Cancelling the `okra skills add` picker (Escape, Ctrl-C or Ctrl-D) exits with status 1 and prints `[CANCELLED] no skills chosen`. Before, it exited 130. With no terminal on standard input, it fails with `[NOT_INTERACTIVE]` and status 1.
  - The `skills add` picker is a plain multi-select with no "Select All" entry. Skills that are already installed are shown as `name (installed)`.
  - Help and usage-error text use a new layout. Failures still exit 1.
  - `--wizard`, `--completions` and `--log-level` are gone.

### Patch Changes

- [`c30423b`](https://github.com/cevr/okra/commit/c30423b307a5477b43e1b2a74232bc2927f545e9) Thanks [@cevr](https://github.com/cevr)! - Fix `okra skills update` hanging on skills from very large repositories: a skill's files now load only the git trees on its own path instead of walking the whole repository one request at a time, and discovery falls back to directory listings. Every GitHub request (gh or HTTP) now times out after 30 seconds, and gh runs with prompts disabled.

## 0.13.2

### Patch Changes

- [`2b5ab5f`](https://github.com/cevr/okra/commit/2b5ab5f2751e4ea37aad7a88d45fa6c860185873) Thanks [@cevr](https://github.com/cevr)! - Fix GitHub skill installs and updates to prefer real skill copies and include the contents of repository symlinks, including directory references. Reject dangling, escaping, and cyclic links before changing installed files, and repair existing lock entries pointing at symlinked copies.

## 0.13.1

### Patch Changes

- [`7d377b7`](https://github.com/cevr/okra/commit/7d377b7f3126934f9a36907a5648f64853257f79) Thanks [@cevr](https://github.com/cevr)! - Update the CLI to Effect 4.1.2 and its explicit crypto services. Existing skills lock hashes and counsel output directory names are preserved; no lockfile migration or configuration changes are needed.

## 0.13.0

### Minor Changes

- [`a4dddf4`](https://github.com/cevr/okra/commit/a4dddf446019ec3db091fa8536b7dc78e50412b5) Thanks [@cevr](https://github.com/cevr)! - Record installed skill content hashes and protect local edits during updates. Report skipped skills as modified, add --force to overwrite them, and backfill legacy lock entries without rewriting unchanged files.

## 0.12.2

### Patch Changes

- [`0f8e4ea`](https://github.com/cevr/okra/commit/0f8e4ea2e0acc7cb6bcdcd2d15d87e95163aa4cc) Thanks [@cevr](https://github.com/cevr)! - Counsel's `--deep` Claude route now runs Opus at max effort instead of Fable. Both Claude profiles use the `opus` alias; deep differs by effort alone.

- [`6b57994`](https://github.com/cevr/okra/commit/6b57994080992eab7986f1db1a2480d98ae53eb4) Thanks [@cevr](https://github.com/cevr)! - Preserve binary skill assets byte for byte when adding or updating skills from GitHub or local folders. Compare file bytes during update so binary changes are detected without corrupting fonts or images.

## 0.12.1

### Patch Changes

- [`7509269`](https://github.com/cevr/okra/commit/75092695deb70226514ceb1c380580d5d8813a13) Thanks [@cevr](https://github.com/cevr)! - Move to Effect 4.0.0 (`effect`, `@effect/platform-bun`, `@effect/ai-openai`). The CLI, HTTP, AI and process modules now import from `effect/<module>` instead of `effect/unstable/<module>`.

## 0.12.0

### Minor Changes

- [`5584716`](https://github.com/cevr/okra/commit/5584716d76a6b9ed41dab4d5bae0235bbe5faec4) Thanks [@cevr](https://github.com/cevr)! - Counsel and `okra image` now use the newest GPT Sol model that the Codex account can use, instead of a pinned model, so a new Sol release needs no okra release. models.dev gives the release order (cached in `~/.okra/models.json` for a day), and the Codex CLI's model list filters it. When Codex rejects a model for a ChatGPT account, the command retries with the next older candidate, down to `gpt-6-sol`. The image default changes from `gpt-5.5` to the newest usable GPT Sol.

- [`46ad091`](https://github.com/cevr/okra/commit/46ad09130f6e85a6668c7dd2e95105fdb457192d) Thanks [@cevr](https://github.com/cevr)! - Counsel now writes `manifest.json` into each run directory, with a new `model` field. It names the model that answered: the fallback model after a Codex model rejection, and the concrete Claude model behind the `opus` or `fable` alias. The manifest also carries the run `status` and, for a failed run, the `failure` reason. `--dry-run` shows the requested model in its invocation preview.

- [`a8b9248`](https://github.com/cevr/okra/commit/a8b92489daa984d24c413f0edbb5714993fdf6f6) Thanks [@cevr](https://github.com/cevr)! - Remove the `--image-model` flag from `okra image`. The Codex backend always replaces the image tool's model with its own (`gpt-image-2-codex`), so the flag had no effect there, and the paid API route already rejected it. To use Flare or Sunburst, pass `--model gpt-image-2.5-flare` or `--model gpt-image-2.5-sunburst`, which uses the OpenAI Images API.

### Patch Changes

- [`c666534`](https://github.com/cevr/okra/commit/c666534fc66816ef157505ea85f9c075e1dc481a) Thanks [@cevr](https://github.com/cevr)! - Counsel now fails when the other agent does not answer, even when that agent exits 0. A Codex usage limit (`turn.failed`) and a Claude API error (`is_error` result, such as a 529 overload or a usage limit) now give exit code 1, print the reason on stderr, and record it as `failure` in the run manifest. Before, counsel exited 0 with an empty `codex.md`, or wrote the Claude error text into `claude.md` as if it were the answer.

- [`f15e342`](https://github.com/cevr/okra/commit/f15e342ef8ba278e5b474cdb463d7c2f5e35157d) Thanks [@cevr](https://github.com/cevr)! - `okra image` on the Codex route now asks for the `--size` in the prompt, because the Codex backend ignores the image tool's size setting. Portrait and landscape sizes now come back exact. When the result still differs (a square comes back as 1254x1254), okra prints a note on stderr and points to an OpenAI image model for an exact size.

## 0.11.0

### Minor Changes

- [`be43d14`](https://github.com/cevr/okra/commit/be43d14fadae018417def5a726988b622cb9cc0a) Thanks [@cevr](https://github.com/cevr)! - `okra skills update --json` prints one JSON report on stdout: `outdated` skills with their lock source, skill path, and whether the source moved; `failed` skills with their source and reason; and the `unchanged` count. With `--dry-run` it reports what would change; without it, what changed.

## 0.10.0

### Minor Changes

- [`60b8672`](https://github.com/cevr/okra/commit/60b8672681283dc311cf6320caac98c0429c1a7e) Thanks [@cevr](https://github.com/cevr)! - `okra skills` records local sources under `$HOME` as `local:~/path` and expands `~` on update, so one skill lock works across machines. `okra skills update` now reports a missing local source as a failure instead of deleting the installed skill and its lock entry.

- [`62f2071`](https://github.com/cevr/okra/commit/62f20716ff686c168c770def30228c3e6ffcb30c) Thanks [@cevr](https://github.com/cevr)! - `okra skills update --dry-run` checks every skill against its source without writing skill files or the lock. It prints the outdated skill names on stdout, one per line, for scripts.

## 0.9.3

### Patch Changes

- [`1f672cf`](https://github.com/cevr/okra/commit/1f672cf40cc148e2830f28888ecfb57ba4258527) Thanks [@cevr](https://github.com/cevr)! - Use GPT-6 Sol for Codex counsel runs, with medium reasoning for standard runs and max reasoning for deep runs.

## 0.9.2

### Patch Changes

- [`951c977`](https://github.com/cevr/okra/commit/951c977942583b94f6f82eb55215ed42c612a6fe) Thanks [@cevr](https://github.com/cevr)! - Use GPT-6 Astra for all Codex counsel runs, with medium reasoning for standard runs and max reasoning for deep runs.

## 0.9.1

### Patch Changes

- [`fb8377c`](https://github.com/cevr/okra/commit/fb8377cd63bd0156beb658a0a04b8aafb94d2e8a) Thanks [@cevr](https://github.com/cevr)! - Route deep Codex counsel runs to GPT-6 Astra with xhigh reasoning effort.

## 0.9.0

### Minor Changes

- [`a7ea4ac`](https://github.com/cevr/okra/commit/a7ea4acfcebd83ffc81d9aa195a7cf17cad1acf6) Thanks [@cevr](https://github.com/cevr)! - Update all dependencies and migrate to Effect 4 RC. Preserve optional CLI boolean flags.

  Use GPT Image 2.5 Flare for the default ChatGPT subscription image tool. Add `--image-model` to select Sunburst on that route. Support both models through the paid Images API, including `xhigh` and `max` quality and custom response sizes. Update the image guide and add CLI integration tests.

### Patch Changes

- [`a8899d8`](https://github.com/cevr/okra/commit/a8899d87719f8b5e87e2c07a83de559f9b914e8d) Thanks [@cevr](https://github.com/cevr)! - Keep skill progress on one live terminal line. Print each completed result once. Prevent large skill lists and spinner ticks from filling terminal history. Serialize progress writes and preserve the cursor when progress ends.

## 0.8.1

### Patch Changes

- [#11](https://github.com/cevr/okra/pull/11) [`6cda1dc`](https://github.com/cevr/okra/commit/6cda1dcdfa28385530ca3cd0f1267d7ac77b040f) Thanks [@cevr](https://github.com/cevr)! - Make `okra` available after a global Bun install and report the package version from the source entry point.

## 0.8.0

### Minor Changes

- [`93870d1`](https://github.com/cevr/okra/commit/93870d1293b58fbec291bab65cf4403713f675bb) Thanks [@cevr](https://github.com/cevr)! - Remove the `brain` and `research` domains. `okra brain` and `okra research`
  (with their skills, tests, fixtures, and the `__ASSET_ROOT__` compile-time
  asset root they required) are gone; the toolkit now covers schedule, counsel,
  repo, skills, image, keys, and how.

## 0.7.0

### Minor Changes

- [`5d8c06b`](https://github.com/cevr/okra/commit/5d8c06b02d9c8830542adad6dc3cebc3b70f7d24) Thanks [@cevr](https://github.com/cevr)! - Add `okra how` — progressive-disclosure docs served from the binary. `okra how`
  lists every topic with a one-line summary; `okra how <topic>` prints the full
  guide (the embedded `skills/*/SKILL.md` body); `okra how brain` advertises the
  `brain-*` subtopics. The new `skills/okra` skill is a thin table of contents
  that points agents at the command instead of carrying the full docs.

### Patch Changes

- [`0bcc569`](https://github.com/cevr/okra/commit/0bcc569c1edcaa7819139668678b701bc88b3502) Thanks [@cevr](https://github.com/cevr)! - Route process, stdio and crypto access through Effect platform services, and
  replace ternaries, `new` Schema construction and ignored-failure catches with
  their idiomatic Effect equivalents.

## 0.6.2

### Patch Changes

- [`6a6a1fe`](https://github.com/cevr/okra/commit/6a6a1fe6a21fdf1c4046ff9b4bd50a17df8904b4) Thanks [@cevr](https://github.com/cevr)! - Show installed skills as disabled choices when adding from a collection.
  Keep unchanged skills visible after an update check completes.

## 0.6.1

### Patch Changes

- [`f7235c3`](https://github.com/cevr/okra/commit/f7235c363a8dba33798fca9186fcb0abda1e30fe) Thanks [@cevr](https://github.com/cevr)! - Deduplicate provider-specific copies of the same skill during GitHub repository discovery.

  `okra skills add owner/repo` now presents each installable skill once and prefers the portable root layout, then `.agents/skills`, when repositories publish mirrored variants for multiple agent harnesses.

## 0.6.0

### Minor Changes

- [`3d09082`](https://github.com/cevr/okra/commit/3d09082fd25935bdcdd3eb90a97e7dd793e33664) Thanks [@cevr](https://github.com/cevr)! - Update `okra counsel` to select explicit models for standard and deep runs.

  - Claude standard runs use Opus 4.8 at medium effort; `--deep` uses Fable at max effort.
  - Codex runs use GPT-5.6 SOL at medium effort; `--deep` raises reasoning effort to xhigh.

- [`ac17603`](https://github.com/cevr/okra/commit/ac17603ad21ef11e5e83c93999c1880daba180f4) Thanks [@cevr](https://github.com/cevr)! - Add the `okra image` command with two backends and a shared, multi-provider key store.

  - **Dual backend, chosen by `--model`.** GPT-image / DALL·E models (`gpt-image-1.5`, `gpt-image-1`, `gpt-image-1-mini`, `dall-e-*`) route to the metered OpenAI Images API (`POST /images/generations`); every other model (default `gpt-5.5`) streams through the ChatGPT codex backend, reusing the `codex login` OAuth token. No separate `--backend` flag — the model id decides.
  - **OpenAI image controls.** New optional flags surfaced for the OpenAI path: `--quality` (auto/low/medium/high), `--background` (auto/transparent/opaque), and `--n` (image count). They're ignored by the codex backend, which prints a note when they're passed.
  - **Shared key store (`~/.okra/keys.json`).** A new generic, cross-domain `KeyStoreService` (in `src/shared/`) persists API keys by provider name as a flat JSON map (`{ "openai": "sk-..." }`), created `0600`. Resolution precedence is **env var > stored key**. Store the OpenAI key with `okra image set-key <key>` or `okra image set-key --stdin` (the latter keeps the key out of shell history). `set-key` merges into the existing map, so future providers can share the same file.

- [`b411f0c`](https://github.com/cevr/okra/commit/b411f0cae357e9ac98a74003bc4141b6a45286a6) Thanks [@cevr](https://github.com/cevr)! - `okra image` gains `--fidelity` for high-fidelity edits.

  When editing with a GPT image model, `--fidelity high` makes the model preserve the source image's detail and features — notably faces — instead of the default `low`. It maps to the OpenAI `/images/edits` `input_fidelity` field.

  `--fidelity` is edits-only and model-gated:

  - Requires the edit route (a `--ref` source); `--fidelity` on a plain generation → `INVALID_INPUT` ("only applies when editing").
  - Supported on `gpt-image-1` / `gpt-image-1.5` only — `gpt-image-1-mini` → `INVALID_INPUT`.
  - On the codex backend → `INVALID_INPUT` (use an OpenAI image model).

  Omitting `--fidelity` leaves the API default (`low`) in place.

- [`cbb84c2`](https://github.com/cevr/okra/commit/cbb84c2bb35c4054751c50ab5938373733f81a7e) Thanks [@cevr](https://github.com/cevr)! - `okra image` gains `--edit` and `--mask` for pixel-level image editing (OpenAI GPT image models).

  On a GPT image model (`gpt-image-1.5`, `gpt-image-1`, `gpt-image-1-mini`), `--ref <path>` is the **source image to edit** and routes to the OpenAI `/images/edits` endpoint, returning an edited version of the source. `--edit` is an explicit opt-in to the same behavior; `--mask <path>` supplies a PNG whose transparent areas mark where the edit applies. Multiple `--ref` are sent as up to 16 source images.

  Routing is reconciled from the model + flags:

  - **codex** (default) + `--ref` → style reference (unchanged); codex + `--edit`/`--mask` → `INVALID_INPUT` (codex has no pixel-edit primitive — use `--model gpt-image-1.5`).
  - **OpenAI** + any input image → `/images/edits`. `--edit`/`--mask` without `--ref` → `INVALID_INPUT` (needs a source). `dall-e-*` + `--ref` → `INVALID_INPUT` (not edit-capable).

  Editing requires an OpenAI API key (`OPENAI_API_KEY` or `okra keys set openai`), like the other OpenAI image paths.

- [`c735a49`](https://github.com/cevr/okra/commit/c735a49782ba4a8a833d0ef5143ac62910897e8a) Thanks [@cevr](https://github.com/cevr)! - `okra image` gains `--ref <path>` for style/composition references.

  Pass `--ref` (repeatable) to condition generation on one or more reference images — the model produces a **new** image guided by the reference's style, palette, and composition, without editing the reference itself. References are attached as input images to the codex backend via the Responses API's `input_image` content. Supported types: png, jpg, jpeg, webp, gif.

  On the **codex** backend `--ref` is a style reference (a new image is generated). On an **OpenAI image model** (`gpt-image-*`) `--ref` is the source image to edit and routes to `/images/edits` (see the `--edit`/`--mask` changeset).

- [`153b928`](https://github.com/cevr/okra/commit/153b928567ae707ae51e5be1e52f08ad53f97485) Thanks [@cevr](https://github.com/cevr)! - Add the `okra keys` command and multi-image output for `okra image`.

  - **`okra keys` — centralized API-key management.** A new top-level command over the shared `KeyStoreService`: `okra keys set <provider> [<key>] [--stdin]`, `okra keys list` (prints provider **names** only, never values), `okra keys get <provider>` (a masked presence check — shows `sk-pr…1234 (stored)` or `(env OPENAI_API_KEY)`, exits 1 with `NOT_FOUND` when unset), and `okra keys rm <provider>`. `set` merges into `~/.okra/keys.json` (0600), so providers don't clobber each other. The key store gained `list`, `remove`, and `describe` methods alongside `resolve`/`store`.
  - **Removed `okra image set-key`.** Key management is now centralized in `okra keys` — store the OpenAI key with `okra keys set openai <key>` (or `--stdin`). Resolution precedence is unchanged: env `OPENAI_API_KEY` > stored key.
  - **`--n` writes every image.** The OpenAI Images path now returns all generated images instead of just the first. With `--n > 1`, files are suffixed before the extension (`out.png` → `out-1.png`, `out-2.png`, …); a single image keeps the bare path. stdout lists every saved path, one per line. The codex backend always produces exactly one image.

### Patch Changes

- [`f290e34`](https://github.com/cevr/okra/commit/f290e34faef81bf05a8279e69c271e1bf9ff4a26) Thanks [@cevr](https://github.com/cevr)! - `okra image` (OpenAI backends) now surfaces the API's real error message.

  A non-2xx response from `/images/generations` or `/images/edits` previously collapsed to an opaque `non 2xx status code (400 ...)`. The OpenAI error body (`{ "error": { "message": "..." } }`) is now read and included, so failures like `Billing hard limit has been reached.` or a rejected prompt reach the user directly (with the HTTP status). 401/403 still map to `AUTH_EXPIRED` but now carry the API's reason too.

## 0.5.0

### Minor Changes

- [`de2a07c`](https://github.com/cevr/okra/commit/de2a07c17c1a6ffccf954a4bd1e1040aa5ee7f9f) Thanks [@cevr](https://github.com/cevr)! - Align with `project-scaffolding` skill spec: full Effect v4 idioms with strict tsgo diagnostics.

  - Route all `process.env` access through `Config.option(Config.string(...)).asEffect()` so env reads honor the ambient `ConfigProvider` (enables `ConfigProvider.layer(...)` / `Effect.provideService` injection in tests instead of mutating `process.env`).
  - Replace `new Date()` with `Clock.currentTimeMillis` / `DateTime.now` across `src/`; threading explicit `nowMs` into pure modules (`Schedule.parse`, `StopEvaluator.evaluate`, `formatRelativeTime`, `generateSlug`).
  - Convert remaining `async function` blocks to `Effect.fn` with `Effect.tryPromise({ try: () => proc.exited })` shape.
  - Migrate tests to `effect-bun-test` patterns: `it.scoped` + `FileSystem.makeTempDirectoryScoped`, `it.scopedLive` where production code uses the real Clock, `ConfigProvider.fromEnv({ env })` for env injection.
  - Refactor 4 high-complexity functions inline (`Schedule.parseSync`, `ExperimentLog.reconstructFromEvents`, `Loop.run`, `init` handler, `brain extract.extractConversations`) without raising the `complexity: 20` lint ceiling.
  - `lefthook.yml`: collapse pre-commit to a single `parallel: true` stage (`lint+fmt && typecheck && build && test` chained).
  - `.oxlintrc.json`: disable `no-underscore-dangle`, `consistent-return`, and three noisy `typescript/no-unnecessary-*` rules.
  - `tsconfig.json`: enable all Effect diagnostics at error severity except `effectMapFlatten`, `missedPipeableOpportunity`, `strictBooleanExpressions`, `unnecessaryPipe`, `unnecessaryPipeChain`; tests override only `strictEffectProvide`; scripts override every rule off.

- [`f3e8ddb`](https://github.com/cevr/okra/commit/f3e8ddb5e698e1a859afc59cb29b859ea82ab6b9) Thanks [@cevr](https://github.com/cevr)! - **skills:** auto-recover `skillPath` when an upstream skill moves within its source repo.

  When `okra skills update` 404s fetching a skill's directory (e.g. `mattpocock/skills` moved `handoff` from `skills/in-progress/` to `skills/productivity/`), the updater now falls back to `discoverSkills` on the repo, matches by leaf dirname, refetches from the new location, and rewrites the lock entry's `skillPath` in the batched lock write. Surfaces as a new `moved` status in the per-skill progress UI.

## 0.4.0

### Minor Changes

- [`e0e52e4`](https://github.com/cevr/okra/commit/e0e52e45449a621c4e2a779897ea1063a89f9673) Thanks [@cevr](https://github.com/cevr)! - Skills add: live per-skill progress UI

  `okra skills add` now renders the same live spinner-per-skill progress UI as `okra skills update`. After discovery and any selection prompts complete, all installations run in parallel under a progress display showing pending → installing → installed/failed. In non-TTY environments, terminal statuses print inline as they complete.

  The progress controller (`src/skills/lib/progress.ts`) was made fully testable by injecting `tty` and `write` overrides via `MakeOptions`, with tests covering both TTY and non-TTY rendering paths, ANSI escape sequences, and ticker fiber lifecycle.

- [`881d551`](https://github.com/cevr/okra/commit/881d5514c3bc029836dd1a302d75a3acf91378f6) Thanks [@cevr](https://github.com/cevr)! - Skills update: live per-skill progress UI

  `okra skills update` now renders a live progress line per skill with a spinner while updating, and updates each line in place as results come in instead of printing a batched summary at the end. Each skill shows pending → updating → updated/unchanged/removed/failed with a status glyph and color.

  In non-TTY environments (CI, piped output), it falls back to printing each terminal status inline as it completes — preserving scriptable output.

- [`a1421e7`](https://github.com/cevr/okra/commit/a1421e73d2e3175223da9d291d028b8f44c3da06) Thanks [@cevr](https://github.com/cevr)! - Skills CLI: variadic args, aliases, multi-select prompt

  - `okra skills add` and `okra skills remove` now accept multiple sources/names in one invocation (e.g. `okra skills add owner/a owner/b ./local`).
  - Aliases: `add` ↔ `i` ↔ `install`, `remove` ↔ `rm` ↔ `uninstall`.
  - When a repo or local folder contains multiple skills, an interactive multi-select prompt lets you choose which to install (single-skill paths still install directly).
  - Dropped the redundant `--skill/-s` flag (the existing `owner/repo@skill` syntax already covers it).

  Internal: bumped `effect` and `@effect/platform-bun` from `4.0.0-beta.31` to `4.0.0-beta.60`. Includes the `ServiceMap` → `Context` rename across all service definitions and a few smaller v4 beta API fixes (`FileSystem.File.Info.mtime` is now `Option<Date>`).

### Patch Changes

- [`7283211`](https://github.com/cevr/okra/commit/72832117e4545677ef8e75a4a09b0150334b5df2) Thanks [@cevr](https://github.com/cevr)! - Dev tooling: switch from `tsc` + `@effect/language-service` to `tsgo` (`@typescript/native-preview`) + `@effect/tsgo`.

  `tsgo` runs the Effect Language Service plugin natively at the CLI, which surfaced pre-existing diagnostic warnings the old toolchain silently dropped. As part of the swap:

  - Replaced raw `node:fs` / `node:path` usage with Effect platform services (`FileSystem`, `Path`) across research services/commands, brain daemon state, and `shared/executable` — removing the need for `@effect-diagnostics nodeBuiltinImport:off` pragmas in production code.
  - Replaced `JSON.parse` / `JSON.stringify` with `Schema.fromJsonString` across CLI `--json` output, state files, and tests.
  - Converted `SkillLock.addMany` / `updateMany` to `Effect.fn` form.
  - Replaced `instanceof ResearchError` with a `_tag` discriminator check.
  - Refactored `SkillStore.readDir` so `FileSystem | Path` requirements bubble through the type system rather than being provided mid-pipeline.
  - Globally disabled `strictBooleanExpressions` (style preference, not correctness).

  Runtime behavior is unchanged. This is a build/dev-tooling commit.

## 0.3.0

### Minor Changes

- [`182920b`](https://github.com/cevr/okra/commit/182920b8deb25e2b1c6f8f080904de21307cfebe) Thanks [@cevr](https://github.com/cevr)! - Add skills and repo as okra subcommands
  - `okra skills` — manage AI agent skills from GitHub repos (add, search, remove, update)
  - `okra repo` — multi-registry source code cache manager (fetch, list, remove, clean, path)
  - All domains now use command-level layer provision via `Command.provide`
  - FetchHttpClient added to global platform layer
  - Unified error handling with centralized `tapCause` in main.ts

## 0.2.0

### Minor Changes

- [`84d6c39`](https://github.com/cevr/okra/commit/84d6c39b95883767bf7c8f37fd8e201351fee796) Thanks [@cevr](https://github.com/cevr)! - Switch agent invocations to streaming JSON output for crash resilience
  - Counsel: claude uses `--output-format stream-json`, codex uses `--json`
  - Research: codex uses `--json`, extracts agent message from JSONL events
  - Both providers now write `events.jsonl` with incremental events, postprocessed to `.md`
  - Simplified InvocationRunner: spawn directly to `Bun.file()`, deleted fragile JS stream bridge
  - Added `extractCodexMessage` and `extractClaudeMessage` using Schema-decoded JSONL parsing via `Bun.JSONL.parse`
  - Added `eventsFile` to counsel `RunManifest` for raw event access
  - Added `--color never` to all codex invocations for clean machine-consumed output
