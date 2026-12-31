import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const eslintConfig = [
  {
    ignores: [
      "node_modules/**",
      ".next/**",
      "out/**",
      "build/**",
      "next-env.d.ts",
      "app/generated/**",
      "lib/logger/test-preload.cjs",
    ],
  },
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    files: [
      "lib/**/*.{ts,tsx}",
      "app/**/*.{ts,tsx}",
      "constants/**/*.{ts,tsx}",
    ],
    ignores: [
      "lib/logger/**",
      "**/*.test.ts",
      "**/*.test.tsx",
      "app/**/error.tsx",
    ],
    rules: {
      "no-console": "error",
    },
  },
];

export default eslintConfig;
