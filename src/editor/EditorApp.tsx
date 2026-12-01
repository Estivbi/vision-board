/**
 * Punto de entrada de la isla React del editor (/crear).
 * En el Hito 0 actúa como marcador mínimo para verificar el aislamiento de bundle
 * y la compilación estricta de TypeScript antes de diseñar los tokens (Hito 0b)
 * y construir la lógica pura (Hito 1).
 */
export function EditorApp() {
  return (
    <section aria-label="Editor de vision board">
      <h1 className="text-2xl font-semibold">Editor en construcción</h1>
      <p className="mt-2">Tus fotos se procesarán únicamente en tu navegador.</p>
    </section>
  );
}
