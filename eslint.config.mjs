import eslintPluginAstro from 'eslint-plugin-astro';
import tseslint from 'typescript-eslint';

// Flat config de ESLint 9: combina reglas recomendadas de TypeScript y Astro
// sin depender de presets heredados de ESLint 8.
export default [
  {
    ignores: ['dist/**', '.astro/**', 'node_modules/**', 'coverage/**'],
  },
  ...tseslint.configs.recommended,
  ...eslintPluginAstro.configs.recommended,
];
