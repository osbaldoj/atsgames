import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
const read = (name) =>
  JSON.parse(readFileSync("arcade/" + name + ".json", "utf8"));
const folders = [...read("catalog").map((g) => g.source), ...read("releases")];
const tests = [
  "classics/test",
  "classics/numbers-test",
  "classics/cards-test",
  "qa/profile",
  "golf/guide-check",
  "qa/physics",
  "qa/golf",
  "qa/economy",
];
for (const name of folders) {
  for (const file of ["check", "test", "controls", "rooms"]) {
    const entry = name + "/" + file;
    if (existsSync("arcade/" + entry + ".ts")) tests.push(entry);
  }
}
for (const name of tests) {
  console.log("▶", name);
  const result = spawnSync(
    process.execPath,
    ["--import", "tsx", "arcade/" + name + ".ts"],
    { stdio: "inherit" },
  );
  if (result.status !== 0) process.exit(1);
}
console.log(tests.length, "simulation suites passed");
