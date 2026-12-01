import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

/**
 * Verifica dos invariantes del producto sobre la salida estática generada en dist/:
 * 1. Las páginas de contenido (todo lo que no sea /crear) no cargan ningún <script>.
 * 2. Ningún HTML ni CSS carga recursos de red externos (sin CDNs ni fuentes remotas).
 */

const DIST_DIR = path.resolve('dist');
const EXTERNAL_SRC_RE = /\bsrc=["']https?:\/\//i;
const EXTERNAL_STYLESHEET_RE = /<link[^>]+rel=["']stylesheet["'][^>]+href=["']https?:\/\//i;
const EXTERNAL_CSS_URL_RE = /url\(\s*["']?https?:\/\//i;
const SCRIPT_TAG_RE = /<script\b/i;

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

    if (!esEditor && SCRIPT_TAG_RE.test(contenido)) {
      errores.push(`${relativo}: contiene <script> fuera de /crear`);
    }
    if (EXTERNAL_SRC_RE.test(contenido)) {
      errores.push(`${relativo}: referencia un src externo (http/https)`);
    }
    if (EXTERNAL_STYLESHEET_RE.test(contenido)) {
      errores.push(`${relativo}: carga una hoja de estilos externa`);
    }
  } else if (relativo.endsWith('.css')) {
    const contenido = await readFile(archivo, 'utf8');
    if (EXTERNAL_CSS_URL_RE.test(contenido)) {
      errores.push(`${relativo}: contiene url() externo en CSS`);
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
