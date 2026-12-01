import eslintPluginAstro from 'eslint-plugin-astro';
import tseslint from 'typescript-eslint';

// Flat config de ESLint 10: combina reglas recomendadas de TypeScript y Astro.
// Antes del Hito 2 se valorará añadir reglas de hooks y accesibilidad JSX con OK previo.
export default [
  {
    ignores: ['dist/**', '.astro/**', 'node_modules/**', 'coverage/**'],
  },
  ...tseslint.configs.recommended,
  ...eslintPluginAstro.configs.recommended,
];
