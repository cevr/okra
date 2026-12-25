---
"@cvr/okra": patch
---

`okra repo clean` and `okra skills` remove only what okra can prove it made, and never through a link. A folder, file or link that okra did not record is left in place and named in a warning.

An interrupted `repo clean`, `skills add` or `skills update` is finished or cleaned up by the next run, the skills lock agrees with the folder after it, and `skills add` completes a half-installed skill that an earlier version left behind.
