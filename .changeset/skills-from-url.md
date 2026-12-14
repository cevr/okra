---
"@cvr/okra": minor
---

`okra skills add <url>` installs a skill published as one Markdown file on a website (any http(s) URL not on github.com, such as `https://anoma.ly/hex/skill.md`): the file's front matter names the skill, it installs as `<name>/SKILL.md`, and its lock entry records the URL, so `update`, `list` and `remove` handle it as any other skill. A response that is not a skill file (HTML, no front matter, over 1 MiB, a non-2xx status) fails with one line and writes nothing.
