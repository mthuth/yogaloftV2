#!/usr/bin/env node
import { spawnSync } from "node:child_process";

const steps = [
  {
    name: "Unit and route tests",
    command: "npm",
    args: ["test"]
  },
  {
    name: "TypeScript build",
    command: "npm",
    args: ["run", "build"]
  },
  {
    name: "Unstaged whitespace and patch sanity",
    command: "git",
    args: ["diff", "--check"]
  },
  {
    name: "Staged whitespace and patch sanity",
    command: "git",
    args: ["diff", "--cached", "--check"]
  }
];

for (const step of steps) {
  console.log(`\n==> ${step.name}`);
  const result = spawnSync(step.command, step.args, {
    cwd: process.cwd(),
    env: process.env,
    stdio: "inherit"
  });

  if (result.status !== 0) {
    console.error(`\nQuality gate failed: ${step.name}`);
    process.exit(result.status || 1);
  }
}

console.log("\nQuality gate passed.");
