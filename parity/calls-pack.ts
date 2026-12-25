// The rule pack of parity/removals.ts: it reports nothing, and writes the facts
// that `ergo lint` hands it, one file a package, into the folder it is given.
//   ergo lint DIR/... --rules MANIFEST
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const input = readFileSync(0);
const end = input.indexOf("\n");
const [name, version] = input.subarray(0, end).toString().split(" ");
const request = JSON.parse(input.subarray(end + 1).toString()) as {
  id: string;
  rules: { name: string }[];
  snapshot: { semantic: { revision: string } };
};
writeFileSync(
  join(process.argv[2]!, `${crypto.randomUUID()}.json`),
  JSON.stringify(request.snapshot),
);
const answer = Buffer.from(
  JSON.stringify({
    id: request.id,
    revision: request.snapshot.semantic.revision,
    rules: request.rules.map((rule) => ({ name: rule.name, status: "completed", findings: [] })),
  }),
);
process.stdout.write(`${name} ${version} ${answer.length}\n`);
process.stdout.write(answer);
