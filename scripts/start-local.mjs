import { spawn } from "node:child_process";
import { mkdirSync, openSync, closeSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = fileURLToPath(new URL("../", import.meta.url));
const url = "http://localhost:3011";
async function running() {
  try {
    const response = await fetch(`${url}/api/cxa/session`, { signal: AbortSignal.timeout(1000) });
    const result = await response.json();
    return response.ok && typeof result.demoEnabled === "boolean";
  } catch { return false; }
}
if (await running()) {
  console.log(`App is already running at ${url}`);
} else {
  if (!existsSync(path.join(root, ".next/BUILD_ID"))) throw new Error("Run npm run build first.");
  const data = path.join(root, ".data");
  mkdirSync(data, { recursive: true, mode: 0o700 });
  const log = openSync(path.join(data, "server.log"), "a", 0o600);
  const child = spawn(process.execPath, [path.join(root, "node_modules/next/dist/bin/next"), "start", "--port", "3011"], {
    cwd: root, detached: true, stdio: ["ignore", log, log],
  });
  child.on("error", error => { console.error(error.message); process.exitCode = 1; });
  child.unref();
  closeSync(log);
  writeFileSync(path.join(data, "server.pid"), String(child.pid), { mode: 0o600 });
  let ready = false;
  for (let attempt = 0; attempt < 30; attempt++) {
    if (await running()) { ready = true; break; }
    await new Promise(resolve => setTimeout(resolve, 300));
  }
  if (!ready) throw new Error("The app did not start. See .data/server.log.");
  console.log(`App is running in the background at ${url}`);
}
