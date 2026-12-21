import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";
import eslintReact from "@eslint-react/eslint-plugin";
import { defineConfig, globalIgnores } from "eslint/config";

export default defineConfig([
    {
        files: ["**/*.{js,mjs,cjs,ts,mts,cts,jsx,tsx}"],
        plugins: { js },
        extends: ["js/recommended"],
        languageOptions: {
            globals: globals.browser,
            parserOptions: {
                projectService: true,
            },
        },
        rules: {
            "@typescript-eslint/no-deprecated": "error",
        },
    },
    tseslint.configs.recommendedTypeChecked,
    eslintReact.configs["recommended-typescript"],
    globalIgnores([".wxt/**", ".output/**"]),
]);
