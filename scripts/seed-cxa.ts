import { loadEnvConfig } from "@next/env";
import { transaction } from "../lib/cxa/store";
import { seedState } from "../domain/seed";
async function main() {
  loadEnvConfig(process.cwd());
  // This command only recreates synthetic records; production observations remain intact.
  await transaction((state) => {
    const seed = seedState();
    for (const key of [
      "members",
      "feedback",
      "knowledge",
      "problems",
      "recommendations",
      "surveys",
      "integrationEvents",
    ] as const)
      (state[key] as unknown[]) = [
        ...state[key].filter((item) => !item.demo),
        ...seed[key],
      ];
  });
  console.log(
    "Prepared 30 synthetic member observations. Live records were preserved.",
  );
}
main()
  .then(() => process.exit(0))
  .catch(() => {
    console.error(
      "Unable to prepare demo data. Check CXA storage configuration.",
    );
    process.exit(1);
  });
