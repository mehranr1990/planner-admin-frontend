import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Approved handoff material (reference only, not shipped).
    "planner-admin-handoff/**",
    "src/api/schema.d.ts",
    "src/api/public-schema.d.ts",
    ".verification/**",
  ]),
]);

export default eslintConfig;
