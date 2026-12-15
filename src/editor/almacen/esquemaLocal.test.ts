import { describe, expect, it } from 'vitest';
import { crearEstadoInicial } from '../lienzo/estadoEditor';
import type { Tablero } from '../composicion/tipos';
import { dataUrlABlob } from './almacenLocal';
import {
  calcularImagenesHuerfanas,
  parsearArchivoProyecto,
  serializarArchivoProyecto,
  validarYMigrarTablero,
} from './esquemaLocal';

function crearTableroConPiezas(): Tablero {
  const base = crearEstadoInicial().presente;
  return {
    ...base,
    piezas: [
      {
        id: 'p-img-1',
        tipo: 'imagen',
        imagenId: 'img-1',
        textoAlternativo: 'Costa mediterránea',
        ajuste: 'cubrir',
        x: 70,
        y: 700,
        ancho: 450,
        alto: 540,
        rotacion: -2,
        bloqueada: false,
      },
      {
        id: 'p-txt-1',
        tipo: 'texto',
        contenido: 'Correr tres mañanas',
        variante: 'cita',
        x: 560,
        y: 760,
        ancho: 480,
        alto: 130,
        rotacion: 0,
        bloqueada: true,
      },
    ],
  };
}

describe('esquemaLocal · validación y migración de tablero', () => {
  it('valida un tablero v1 correcto y conserva sus piezas', () => {
    const tablero = crearTableroConPiezas();
    const validado = validarYMigrarTablero(JSON.parse(JSON.stringify(tablero)));

    expect(validado).not.toBeNull();
    expect(validado?.id).toBe(tablero.id);
    expect(validado?.piezas).toHaveLength(2);
    expect(validado?.piezas[0]?.id).toBe('p-img-1');
  });

  it('devuelve null ante datos corruptos, versiones futuras o identificadores inexistentes', () => {
    expect(validarYMigrarTablero(null)).toBeNull();
    expect(validarYMigrarTablero('texto')).toBeNull();
    expect(validarYMigrarTablero({})).toBeNull();

    const base = crearTableroConPiezas();
    expect(validarYMigrarTablero({ ...base, versionEsquema: 99 })).toBeNull();
    expect(validarYMigrarTablero({ ...base, formatoId: 'no-existe' })).toBeNull();
    expect(validarYMigrarTablero({ ...base, plantillaId: 'no-existe' })).toBeNull();
    expect(validarYMigrarTablero({ ...base, paletaId: 'no-existe' })).toBeNull();
    expect(validarYMigrarTablero({ ...base, piezas: 'no-es-array' })).toBeNull();
  });

  it('descarta piezas con geometría inválida (null tras JSON o dimensiones <= 0)', () => {
    const base = crearTableroConPiezas();
    const conPiezaRota = {
      ...base,
      piezas: [
        base.piezas[0],
        { ...base.piezas[1], ancho: -50 },
        { ...base.piezas[1], id: 'null-1', x: null },
      ],
    };
    const validado = validarYMigrarTablero(conPiezaRota);
    expect(validado?.piezas).toHaveLength(1);
    expect(validado?.piezas[0]?.id).toBe('p-img-1');
  });
});

describe('esquemaLocal · archivo portátil .visionboard.json', () => {
  const dataUrlJpeg = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/';

  it('serializa y parsea un proyecto completo con imágenes raster seguras y planificador', () => {
    const tablero = crearTableroConPiezas();
    const plan = {
      versionEsquema: 1 as const,
      ano: 2027,
      metas: [
        {
          id: 'm1',
          titulo: 'Correr tres mañanas',
          mes: 2 as const,
          area: 'salud' as const,
          completada: false,
        },
      ],
    };
    const json = serializarArchivoProyecto(tablero, { 'img-1': dataUrlJpeg }, plan);
    const restaurado = parsearArchivoProyecto(json);

    expect(restaurado.tablero.piezas).toHaveLength(2);
    expect(restaurado.imagenes['img-1']).toBe(dataUrlJpeg);
    expect(restaurado.plan?.metas).toHaveLength(1);
    expect(restaurado.plan?.metas[0]?.mes).toBe(2);
  });

  it('rechaza archivos con JSON roto o imágenes SVG/URLs externas por seguridad', () => {
    expect(() => parsearArchivoProyecto('{ roto')).toThrow(/archivo de proyecto/i);

    const tablero = crearTableroConPiezas();
    const conSvg = JSON.stringify({
      tipo: 'vision-board-proyecto',
      versionEsquema: 1,
      exportadoEn: new Date().toISOString(),
      tablero,
      imagenes: {
        'img-1': 'data:image/svg+xml;base64,PHN2Zy8+',
      },
    });
    expect(() => parsearArchivoProyecto(conSvg)).toThrow(/formato no admitido/i);

    const conUrlExterna = JSON.stringify({
      tipo: 'vision-board-proyecto',
      versionEsquema: 1,
      exportadoEn: new Date().toISOString(),
      tablero,
      imagenes: {
        'img-1': 'https://malicioso.example/foto.jpg',
      },
    });
    expect(() => parsearArchivoProyecto(conUrlExterna)).toThrow(/formato no admitido/i);

    // Integridad referencial: si falta una imagen referenciada, rechaza el archivo.
    const incompleto = JSON.stringify({
      tipo: 'vision-board-proyecto',
      versionEsquema: 1,
      exportadoEn: new Date().toISOString(),
      tablero,
      imagenes: {},
    });
    expect(() => parsearArchivoProyecto(incompleto)).toThrow(/falta una imagen/i);
  });

  it('lanza error legible en español cuando el base64 de una imagen está dañado', () => {
    expect(() => dataUrlABlob('data:image/jpeg;base64,!!!no-es-base64!!!')).toThrow(
      /base64 dañada/i,
    );
  });
});

describe('esquemaLocal · limpieza de imágenes huérfanas', () => {
  it('identifica los ids almacenados que ya no referencia el tablero ni su fondo', () => {
    const tablero: Tablero = {
      ...crearTableroConPiezas(),
      fondo: { tipo: 'imagen', imagenId: 'img-fondo' },
    };

    const huerfanas = calcularImagenesHuerfanas(
      ['img-1', 'img-fondo', 'img-meta', 'img-borrada-1', 'img-borrada-2'],
      tablero,
      ['img-meta'],
    );
    expect(huerfanas).toEqual(['img-borrada-1', 'img-borrada-2']);
  });
});
