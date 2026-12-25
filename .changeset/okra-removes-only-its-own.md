---
"@cvr/okra": patch
---

`okra repo clean` and `okra skills` remove only what okra can prove it made, and never through a link. A folder, file or link that okra did not record is left in place and named in a warning.

An interrupted `repo clean`, `skills add` or `skills update` is finished or cleaned up by the next run, and the skills lock agrees with the folder after it. If you changed a skill's folder in between, even only a file's mode, it is yours: okra leaves it and names it.

A lock entry whose name is not one folder name, such as `..` or `a/b`, is refused and named. `skills remove NAME` takes it out of the lock. The same goes for an entry that finds a folder only because the disk ignores case or Unicode form, such as `MINE` for the folder `mine`: `skills update` no longer overwrites that folder.

`skills add` never replaces a skill folder that okra did not install: it leaves the folder, names it and prints the command that removes it. `skills remove NAME` still removes such a folder and says it was not in the lock; `skills remove PATH` leaves it. This includes a half skill that a stopped `skills add` of an earlier version left behind: remove it by name, then add it again.
