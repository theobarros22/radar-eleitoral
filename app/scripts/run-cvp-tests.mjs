import { build } from "esbuild";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";

const tempDir = await mkdtemp(join(tmpdir(), "radar-cvp-"));
const outFile = join(tempDir, "cvp.test.mjs");

try {
  await build({
    entryPoints: [join(process.cwd(), "tests", "cvp.test.ts")],
    bundle: true,
    format: "esm",
    platform: "node",
    target: "node22",
    outfile: outFile,
    logLevel: "silent",
  });

  await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["--test", outFile], { stdio: "inherit" });
    child.on("exit", (code) => {
      if (code === 0) resolve(null);
      else reject(new Error(`CVP tests failed with exit code ${code}`));
    });
    child.on("error", reject);
  });
} finally {
  await rm(tempDir, { recursive: true, force: true });
}
