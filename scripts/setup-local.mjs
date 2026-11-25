import { randomBytes } from 'node:crypto';
import { existsSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const file = fileURLToPath(new URL('../.env.local', import.meta.url));
if (!existsSync(file)) {
  writeFileSync(file, `CXA_DEMO_MODE=true\nCXA_ADMIN_PASSWORD=cxa-demo-2026\nCXA_SESSION_SECRET=${randomBytes(32).toString('hex')}\nCXA_SECURE_COOKIE=false\n`, { mode: 0o600 });
  console.log('Local demo configured. Admin password: cxa-demo-2026');
} else console.log('Existing local configuration preserved.');
