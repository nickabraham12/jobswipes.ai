import coreWebVitals from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

// eslint-config-next 16 ships native flat configs; flatten them (each export
// may be a single config object or an array).
const base = [coreWebVitals, typescript].flat();

const eslintConfig = [
  ...base,
  {
    ignores: ["node_modules/**", ".next/**", "dist/**", "infra/**", ".uploads/**"],
  },
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      // Standard client data-fetch effects set state in a promise callback;
      // these new react-hooks v7 rules are perf/style hints, not correctness
      // errors for this app.
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/refs": "off",
    },
  },
  {
    // CommonJS utility scripts (e.g. the container schema runner) use require().
    files: ["**/*.cjs"],
    rules: {
      "@typescript-eslint/no-require-imports": "off",
    },
  },
];

export default eslintConfig;
