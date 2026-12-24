# Measurements

Written by `ergo/measure.sh`; do not edit. The original is okra's last TypeScript
commit (c30423b) on Bun 1.4.4; the Ergo program is this tree's `bin/okra-ergo`.
Times and memory are medians of 20 runs, the two programs taking turns.
Peak memory is `/usr/bin/time -l`'s maximum resident set size. MB is 1,000,000 bytes.

Host: Darwin arm64, Apple M4 Pro, 12 cores.
Load average (1, 5, 15 min) before 16.37 35.89 35.42, after 13.06 33.56 34.60.

| Measure                                         |                              TypeScript on Bun |     Ergo | Original / Ergo |
| ----------------------------------------------- | ---------------------------------------------: | -------: | --------------: |
| Installed size                                  | 168.3 MB (Bun 88.7, sources and packages 79.6) |  10.1 MB |           16.6x |
| Start (`--help`), wall time                     |                                       258.0 ms |   8.6 ms |           30.0x |
| Start (`--help`), peak memory                   |                                       124.0 MB |  12.1 MB |           10.3x |
| `repo list --json`, 2,000 packages, wall time   |                                       276.9 ms |  51.6 ms |            5.4x |
| `repo list --json`, 2,000 packages, peak memory |                                       131.1 MB |  64.3 MB |            2.0x |
| `skills add DIR...`, 50 skills, wall time       |                                       289.0 ms | 192.2 ms |            1.5x |
| `skills add DIR...`, 50 skills, peak memory     |                                       137.9 MB |  15.4 MB |            8.9x |
