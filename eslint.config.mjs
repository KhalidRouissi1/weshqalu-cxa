import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const nextVitals = require("eslint-config-next/core-web-vitals");
const nextTypescript = require("eslint-config-next/typescript");
export default [
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "legacy/**",
      "components/AdminView.tsx",
      "components/ClientView.tsx",
      "components/LoginView.tsx",
      "components/MasarRail.tsx",
      "components/admin/**",
      "services/*Service.ts",
      "lib/db.ts",
      "lib/design.ts",
      "lib/init.ts",
      "lib/startup.ts",
      "scripts/seed.ts",
      "scripts/seed-*.ts",
      "scripts/debug-db.ts",
      "scripts/clear.ts",
      "utils/**",
      "next-env.d.ts",
    ],
  },
  ...nextVitals,
  ...nextTypescript,
  { rules: { "@next/next/no-page-custom-font": "off" } },
];
