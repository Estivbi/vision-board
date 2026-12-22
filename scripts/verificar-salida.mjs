import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

/**
 * Verifica dos invariantes del producto sobre la salida estática generada
 * (`.vercel/output/static` con @astrojs/vercel o `dist/` en SSG puro):
 * 1. Las páginas de contenido (todo lo que no sea /crear) no cargan ningún <script>
 *    ejecutable. Solo se permite <script type="application/ld+json"> (Schema.org) sin src.
 * 2. Ningún HTML ni CSS carga recursos de red externos (sin CDNs, preload ni fuentes remotas).
 */

const VERCEL_STATIC_DIR = path.resolve('.vercel/output/static');
const DIST_DIR = existsSync(VERCEL_STATIC_DIR) ? VERCEL_STATIC_DIR : path.resolve('dist');
const SCRIPT_TAG_RE = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
const JSON_LD_TYPE_RE = /\btype=["']application\/ld\+json["']/i;
const SRC_ATTR_RE = /\bsrc\s*=/i;
const EXTERNAL_SRC_RE = /\bsrc=["'](?:https?:)?\/\//i;
const LINK_TAG_RE = /<link\b([^>]*)>/gi;
const EXTERNAL_HREF_RE = /\bhref=["'](?:https?:)?\/\//i;
const CANONICAL_REL_RE = /\brel=["']canonical["']/i;
const INLINE_STYLE_RE = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;
const EXTERNAL_CSS_URL_RE = /url\(\s*["']?(?:https?:)?\/\//i;
const EXTERNAL_CSS_IMPORT_RE = /@import\s+(?:url\(\s*)?["']?(?:https?:)?\/\//i;

async function listarArchivos(dir) {
  const entradas = await readdir(dir, { withFileTypes: true });
  const rutas = [];
  for (const entrada of entradas) {
    const completa = path.join(dir, entrada.name);
    if (entrada.isDirectory()) {
      rutas.push(...(await listarArchivos(completa)));
    } else {
      rutas.push(completa);
    }
  }
  return rutas;
}

const archivos = await listarArchivos(DIST_DIR);
const errores = [];

for (const archivo of archivos) {
  const relativo = path.relative(DIST_DIR, archivo).split(path.sep).join('/');

  if (relativo.endsWith('.html')) {
    const contenido = await readFile(archivo, 'utf8');
    const esEditor = relativo === 'crear/index.html' || relativo.startsWith('crear/');

    if (!esEditor) {
      for (const coincidencia of contenido.matchAll(SCRIPT_TAG_RE)) {
        const atributos = coincidencia[1] ?? '';
        const cuerpo = coincidencia[2] ?? '';
        const esJsonLdValido = JSON_LD_TYPE_RE.test(atributos) && !SRC_ATTR_RE.test(atributos);
        if (!esJsonLdValido) {
          errores.push(`${relativo}: contiene <script> ejecutable fuera de /crear`);
          break;
        }
        try {
          JSON.parse(cuerpo);
        } catch {
          errores.push(`${relativo}: contiene JSON-LD inválido`);
          break;
        }
      }
    }

    for (const estilo of contenido.matchAll(INLINE_STYLE_RE)) {
      const cssInline = estilo[1] ?? '';
      if (EXTERNAL_CSS_URL_RE.test(cssInline) || EXTERNAL_CSS_IMPORT_RE.test(cssInline)) {
        errores.push(`${relativo}: contiene recurso externo en <style> inline`);
        break;
      }
    }

    if (EXTERNAL_SRC_RE.test(contenido)) {
      errores.push(`${relativo}: referencia un src externo (http/https o //)`);
    }

    for (const coincidencia of contenido.matchAll(LINK_TAG_RE)) {
      const atributos = coincidencia[1] ?? '';
      if (EXTERNAL_HREF_RE.test(atributos) && !CANONICAL_REL_RE.test(atributos)) {
        errores.push(`${relativo}: carga un <link> externo no canónico`);
        break;
      }
    }
  } else if (relativo.endsWith('.js') || relativo.endsWith('.mjs')) {
    const contenido = await readFile(archivo, 'utf8');
    if (
      contenido.includes('@google/genai') ||
      contenido.includes('generativelanguage.googleapis.com')
    ) {
      errores.push(`${relativo}: el SDK de Gemini no debe incluirse en el bundle del navegador`);
    }
  } else if (relativo.endsWith('.css')) {
    const contenido = await readFile(archivo, 'utf8');
    if (EXTERNAL_CSS_URL_RE.test(contenido)) {
      errores.push(`${relativo}: contiene url() externo en CSS`);
    }
    if (EXTERNAL_CSS_IMPORT_RE.test(contenido)) {
      errores.push(`${relativo}: contiene @import externo en CSS`);
    }
  }
}

if (errores.length > 0) {
  console.error('Fallo al verificar invariantes de dist/:');
  for (const error of errores) {
    console.error(`  - ${error}`);
  }
  process.exit(1);
}

console.log(`Verificación de dist/ correcta (${archivos.length} archivos revisados).`);
