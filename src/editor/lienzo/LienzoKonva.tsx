import type Konva from 'konva';
import { useEffect, useRef, useState } from 'react';
import {
  Circle,
  Group,
  Image as KonvaImage,
  Layer,
  Line,
  Rect,
  Stage,
  Text,
  Transformer,
} from 'react-konva';
import type {
  FormatoExportacion,
  Paleta,
  Pieza,
  PiezaImagen,
  Plantilla,
  Tablero,
} from '../composicion/tipos';
import { DOMINIO_MARCA_AGUA, RUTA_CORTA_MARCA_AGUA } from '../exportacion/constantes';
import { calcularAjusteTexto, crearMedidorCanvas } from '../composicion/ajusteTexto';
import { calcularZonaSegura } from '../exportacion/zonaSegura';

export interface CambioTransformacion {
  readonly x: number;
  readonly y: number;
  readonly ancho: number;
  readonly alto: number;
  readonly rotacion: number;
}

interface LienzoKonvaProps {
  readonly tablero: Tablero;
  readonly formato: FormatoExportacion;
  readonly plantilla: Plantilla;
  readonly paleta: Paleta;
  readonly seleccionId: string | null;
  readonly urlsImagenes: Readonly<Record<string, string>>;
  readonly mostrarRelojGuia: boolean;
  readonly onSeleccionar: (id: string | null) => void;
  readonly onTransformar: (
    id: string,
    cambios: CambioTransformacion,
    registrarHistorial?: boolean,
  ) => void;
  readonly onConfirmarHistorial: (estadoPrevio: Tablero) => void;
}

/**
 * Calcula el recorte `object-fit: cover` para Konva.Image evitando deformar la
 * foto original cualquiera que sea la relación de aspecto de la celda.
 */
function calcularRecorteCover(
  imgAncho: number,
  imgAlto: number,
  cajaAncho: number,
  cajaAlto: number,
) {
  const ratioImg = imgAncho / imgAlto;
  const ratioCaja = cajaAncho / cajaAlto;

  if (ratioImg > ratioCaja) {
    const anchoRecorte = imgAlto * ratioCaja;
    return {
      x: (imgAncho - anchoRecorte) / 2,
      y: 0,
      width: anchoRecorte,
      height: imgAlto,
    };
  }
  const altoRecorte = imgAncho / ratioCaja;
  return {
    x: 0,
    y: (imgAlto - altoRecorte) / 2,
    width: imgAncho,
    height: altoRecorte,
  };
}

function NodoImagen({
  pieza,
  url,
  plantilla,
  paleta,
  armonizar,
  onSeleccionar,
  onTransformar,
  registrarNodo,
}: {
  readonly pieza: PiezaImagen;
  readonly url: string | undefined;
  readonly plantilla: Plantilla;
  readonly paleta: Paleta;
  readonly armonizar: boolean;
  readonly onSeleccionar: () => void;
  readonly onTransformar: (cambios: CambioTransformacion) => void;
  readonly registrarNodo: (nodo: Konva.Node | null) => void;
}) {
  const [imagenHtml, setImagenHtml] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    if (!url) {
      setImagenHtml(null);
      return;
    }
    let cancelado = false;
    const img = new window.Image();
    img.onload = () => {
      if (!cancelado) setImagenHtml(img);
    };
    img.src = url;
    return () => {
      cancelado = true;
    };
  }, [url]);

  const esPolaroid = plantilla.marco === 'polaroid';
  const padLateral = esPolaroid ? Math.max(10, Math.round(pieza.ancho * 0.045)) : 0;
  const padInferior = esPolaroid ? Math.max(36, Math.round(pieza.alto * 0.14)) : 0;
  const fotoAncho = Math.max(10, pieza.ancho - padLateral * 2);
  const fotoAlto = Math.max(10, pieza.alto - padLateral - padInferior);

  const recorte =
    imagenHtml && imagenHtml.naturalWidth > 0 && imagenHtml.naturalHeight > 0
      ? calcularRecorteCover(imagenHtml.naturalWidth, imagenHtml.naturalHeight, fotoAncho, fotoAlto)
      : undefined;

  return (
    <Group
      ref={registrarNodo}
      x={pieza.x + pieza.ancho / 2}
      y={pieza.y + pieza.alto / 2}
      offsetX={pieza.ancho / 2}
      offsetY={pieza.alto / 2}
      width={pieza.ancho}
      height={pieza.alto}
      rotation={pieza.rotacion}
      draggable={!pieza.bloqueada}
      onClick={onSeleccionar}
      onTap={onSeleccionar}
      onDragEnd={(e) => {
        onTransformar({
          x: Math.round(e.target.x() - pieza.ancho / 2),
          y: Math.round(e.target.y() - pieza.alto / 2),
          ancho: pieza.ancho,
          alto: pieza.alto,
          rotacion: pieza.rotacion,
        });
      }}
      onTransformEnd={(e) => {
        const nodo = e.target;
        const escalaX = nodo.scaleX();
        const escalaY = nodo.scaleY();
        nodo.scaleX(1);
        nodo.scaleY(1);
        const nuevoAncho = Math.max(48, Math.round(pieza.ancho * escalaX));
        const nuevoAlto = Math.max(48, Math.round(pieza.alto * escalaY));
        const nuevaRotacion = Number(nodo.rotation().toFixed(1));
        onTransformar({
          x: Math.round(nodo.x() - nuevoAncho / 2),
          y: Math.round(nodo.y() - nuevoAlto / 2),
          ancho: nuevoAncho,
          alto: nuevoAlto,
          rotacion: nuevaRotacion,
        });
      }}
    >
      {/* Fondo/marco de la pieza (papel polaroid o superficie editorial) */}
      <Rect
        width={pieza.ancho}
        height={pieza.alto}
        fill={esPolaroid ? '#FFFDF9' : paleta.superficie}
        cornerRadius={plantilla.radioEsquina * 2}
        shadowColor="rgba(30, 27, 24, 0.22)"
        shadowBlur={esPolaroid ? 22 : 10}
        shadowOffsetY={esPolaroid ? 10 : 4}
      />

      {imagenHtml && recorte ? (
        <KonvaImage
          image={imagenHtml}
          x={padLateral}
          y={padLateral}
          width={fotoAncho}
          height={fotoAlto}
          crop={recorte}
          cornerRadius={esPolaroid ? 2 : plantilla.radioEsquina * 2}
        />
      ) : (
        <Rect
          x={padLateral}
          y={padLateral}
          width={fotoAncho}
          height={fotoAlto}
          fill={paleta.borde}
          cornerRadius={esPolaroid ? 2 : plantilla.radioEsquina * 2}
        />
      )}

      {/* Velo ligero de armonización de color acorde a la plantilla */}
      {armonizar && (
        <Rect
          x={padLateral}
          y={padLateral}
          width={fotoAncho}
          height={fotoAlto}
          fill={paleta.esOscura ? 'rgba(19, 18, 17, 0.14)' : 'rgba(184, 93, 59, 0.06)'}
          listening={false}
        />
      )}

      {esPolaroid && pieza.pie && (
        <Text
          text={pieza.pie}
          x={padLateral}
          y={pieza.alto - padInferior + 6}
          width={fotoAncho}
          align="center"
          fontSize={Math.max(16, Math.round(pieza.ancho * 0.055))}
          fontFamily="Georgia, serif"
          fontStyle="italic"
          fill="#4F463D"
          listening={false}
        />
      )}
    </Group>
  );
}

/**
 * Renderiza el tablero completo en un Stage de Konva escalado al contenedor.
 * El estado fuente vive siempre en React (`estadoEditor.ts`); este componente
 * solo pinta y notifica gestos (arrastre, Transformer y pellizco/rotación).
 */
export function LienzoKonva({
  tablero,
  formato,
  plantilla,
  paleta,
  seleccionId,
  urlsImagenes,
  mostrarRelojGuia,
  onSeleccionar,
  onTransformar,
  onConfirmarHistorial,
}: LienzoKonvaProps) {
  const contenedorRef = useRef<HTMLDivElement | null>(null);
  const transformerRef = useRef<Konva.Transformer | null>(null);
  const nodosRef = useRef<Map<string, Konva.Node>>(new Map());
  const gestoInicialRef = useRef<{
    distancia: number;
    angulo: number;
    pieza: Pieza;
    estadoPrevio: Tablero;
  } | null>(null);

  const [tamanoContenedor, setTamanoContenedor] = useState({ ancho: 320, alto: 460 });

  useEffect(() => {
    const elemento = contenedorRef.current;
    if (!elemento) return;
    const actualizar = () => {
      const ancho = elemento.clientWidth;
      const alto = elemento.clientHeight;
      if (ancho > 0 && alto > 0) {
        setTamanoContenedor({ ancho, alto });
      }
    };
    actualizar();
    const observador = new ResizeObserver(actualizar);
    observador.observe(elemento);
    return () => observador.disconnect();
  }, []);

  const piezaSeleccionada = tablero.piezas.find((p) => p.id === seleccionId) ?? null;

  useEffect(() => {
    const transformer = transformerRef.current;
    if (!transformer) return;
    if (piezaSeleccionada && !piezaSeleccionada.bloqueada) {
      const nodo = nodosRef.current.get(piezaSeleccionada.id);
      transformer.nodes(nodo ? [nodo] : []);
    } else {
      transformer.nodes([]);
    }
    transformer.getLayer()?.batchDraw();
  }, [piezaSeleccionada, tablero.piezas]);

  // Escala uniforme del lienzo real (ej. 1170×2532) al espacio libre exacto
  // (ancho y alto), garantizando que el tablero entero se vea sin scroll en móvil.
  const escalaPorAncho = tamanoContenedor.ancho / formato.ancho;
  const escalaPorAlto = tamanoContenedor.alto / formato.alto;
  const escala = Math.min(escalaPorAncho, escalaPorAlto, 1);
  const anchoVisual = Math.max(120, Math.floor(formato.ancho * escala));
  const altoVisual = Math.max(120, Math.floor(formato.alto * escala));

  const { zonaReloj, zonaInferior } = calcularZonaSegura(formato, {
    mantenerZonaReloj: tablero.mantenerZonaReloj,
  });

  const registrarNodo = (id: string) => (nodo: Konva.Node | null) => {
    if (nodo) nodosRef.current.set(id, nodo);
    else nodosRef.current.delete(id);
  };

  // Gestos multi-touch (pellizcar para escalar y girar con dos dedos) sobre la pieza activa.
  // Detiene cualquier drag activo en Konva para que onDragEnd no pise el centro, y actualiza
  // sin ensuciar el historial hasta confirmar una única entrada en touchend.
  const manejarTouchMove = (e: Konva.KonvaEventObject<TouchEvent>) => {
    const touches = e.evt.touches;
    if (touches.length !== 2 || !piezaSeleccionada || piezaSeleccionada.bloqueada) return;
    e.evt.preventDefault();

    const nodoActivo = nodosRef.current.get(piezaSeleccionada.id);
    if (nodoActivo?.isDragging()) {
      nodoActivo.stopDrag();
    }

    const t1 = touches[0]!;
    const t2 = touches[1]!;
    const distancia = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
    const angulo = (Math.atan2(t2.clientY - t1.clientY, t2.clientX - t1.clientX) * 180) / Math.PI;

    if (!gestoInicialRef.current) {
      gestoInicialRef.current = {
        distancia,
        angulo,
        pieza: piezaSeleccionada,
        estadoPrevio: tablero,
      };
      return;
    }

    const inicio = gestoInicialRef.current;
    const factor = Math.max(0.3, Math.min(3, distancia / Math.max(1, inicio.distancia)));
    const nuevoAncho = Math.max(48, Math.round(inicio.pieza.ancho * factor));
    const nuevoAlto = Math.max(48, Math.round(inicio.pieza.alto * factor));
    const cx = inicio.pieza.x + inicio.pieza.ancho / 2;
    const cy = inicio.pieza.y + inicio.pieza.alto / 2;
    const nuevaRotacion = Number((inicio.pieza.rotacion + (angulo - inicio.angulo)).toFixed(1));

    onTransformar(
      inicio.pieza.id,
      {
        x: Math.round(cx - nuevoAncho / 2),
        y: Math.round(cy - nuevoAlto / 2),
        ancho: nuevoAncho,
        alto: nuevoAlto,
        rotacion: nuevaRotacion,
      },
      false,
    );
  };

  const limpiarGesto = () => {
    if (gestoInicialRef.current) {
      onConfirmarHistorial(gestoInicialRef.current.estadoPrevio);
      gestoInicialRef.current = null;
    }
  };

  return (
    <div ref={contenedorRef} className="flex h-full w-full items-center justify-center">
      <div
        className="overflow-hidden rounded-[24px] border border-[var(--color-borde)] shadow-[0_14px_32px_rgb(30_27_24_/_0.14)]"
        style={{ width: anchoVisual, height: altoVisual }}
      >
        <Stage
          width={anchoVisual}
          height={altoVisual}
          scaleX={escala}
          scaleY={escala}
          onMouseDown={(e) => {
            if (e.target === e.target.getStage() || e.target.name() === 'fondo-tablero') {
              onSeleccionar(null);
            }
          }}
          onTouchStart={(e) => {
            if (e.target === e.target.getStage() || e.target.name() === 'fondo-tablero') {
              onSeleccionar(null);
            }
          }}
          onTouchMove={manejarTouchMove}
          onTouchEnd={limpiarGesto}
        >
          <Layer>
            {/* Fondo del tablero */}
            {tablero.fondo.tipo === 'degradado' ? (
              <Rect
                name="fondo-tablero"
                width={formato.ancho}
                height={formato.alto}
                fillLinearGradientStartPoint={{ x: 0, y: 0 }}
                fillLinearGradientEndPoint={{ x: 0, y: formato.alto }}
                fillLinearGradientColorStops={[0, tablero.fondo.desde, 1, tablero.fondo.hasta]}
              />
            ) : (
              <Rect
                name="fondo-tablero"
                width={formato.ancho}
                height={formato.alto}
                fill={tablero.fondo.tipo === 'color' ? tablero.fondo.color : paleta.fondo}
              />
            )}

            {/* Guía visual de zona del reloj (no editable) */}
            {mostrarRelojGuia && zonaReloj && (
              <Group listening={false}>
                <Rect
                  x={0}
                  y={0}
                  width={zonaReloj.ancho}
                  height={zonaReloj.alto}
                  fill={paleta.esOscura ? 'rgba(244, 239, 230, 0.04)' : 'rgba(30, 27, 24, 0.03)'}
                />
                <Line
                  points={[48, zonaReloj.alto, formato.ancho - 48, zonaReloj.alto]}
                  stroke={paleta.esOscura ? 'rgba(200, 169, 106, 0.45)' : 'rgba(168, 74, 46, 0.4)'}
                  strokeWidth={2}
                  dash={[12, 10]}
                />
                <Text
                  text="Martes, 12 de enero"
                  x={0}
                  y={Math.round(zonaReloj.alto * 0.28)}
                  width={formato.ancho}
                  align="center"
                  fontSize={38}
                  fill={paleta.tinta}
                  opacity={0.45}
                />
                <Text
                  text="09:41"
                  x={0}
                  y={Math.round(zonaReloj.alto * 0.37)}
                  width={formato.ancho}
                  align="center"
                  fontSize={180}
                  fontStyle="bold"
                  fill={paleta.tinta}
                  opacity={0.42}
                />
              </Group>
            )}

            {/* Piezas del tablero */}
            {tablero.piezas.map((pieza) => {
              if (pieza.tipo === 'imagen') {
                return (
                  <NodoImagen
                    key={pieza.id}
                    pieza={pieza}
                    url={urlsImagenes[pieza.imagenId]}
                    plantilla={plantilla}
                    paleta={paleta}
                    armonizar={tablero.armonizarColor}
                    onSeleccionar={() => onSeleccionar(pieza.id)}
                    onTransformar={(cambios) => onTransformar(pieza.id, cambios)}
                    registrarNodo={registrarNodo(pieza.id)}
                  />
                );
              }

              if (pieza.tipo === 'texto') {
                const { tamanoFuente, padding } = calcularAjusteTexto(
                  pieza.contenido,
                  pieza.variante,
                  pieza.ancho,
                  pieza.alto,
                  crearMedidorCanvas(pieza.variante),
                );
                return (
                  <Group
                    key={pieza.id}
                    ref={registrarNodo(pieza.id)}
                    x={pieza.x + pieza.ancho / 2}
                    y={pieza.y + pieza.alto / 2}
                    offsetX={pieza.ancho / 2}
                    offsetY={pieza.alto / 2}
                    width={pieza.ancho}
                    height={pieza.alto}
                    rotation={pieza.rotacion}
                    draggable={!pieza.bloqueada}
                    onClick={() => onSeleccionar(pieza.id)}
                    onTap={() => onSeleccionar(pieza.id)}
                    onDragEnd={(e) => {
                      onTransformar(pieza.id, {
                        x: Math.round(e.target.x() - pieza.ancho / 2),
                        y: Math.round(e.target.y() - pieza.alto / 2),
                        ancho: pieza.ancho,
                        alto: pieza.alto,
                        rotacion: pieza.rotacion,
                      });
                    }}
                    onTransformEnd={(e) => {
                      const nodo = e.target;
                      const escalaX = nodo.scaleX();
                      const escalaY = nodo.scaleY();
                      nodo.scaleX(1);
                      nodo.scaleY(1);
                      const nuevoAncho = Math.max(80, Math.round(pieza.ancho * escalaX));
                      const nuevoAlto = Math.max(48, Math.round(pieza.alto * escalaY));
                      onTransformar(pieza.id, {
                        x: Math.round(nodo.x() - nuevoAncho / 2),
                        y: Math.round(nodo.y() - nuevoAlto / 2),
                        ancho: nuevoAncho,
                        alto: nuevoAlto,
                        rotacion: Number(nodo.rotation().toFixed(1)),
                      });
                    }}
                  >
                    <Rect
                      width={pieza.ancho}
                      height={pieza.alto}
                      fill={paleta.superficie}
                      opacity={pieza.variante === 'cita' ? 0.92 : 0.78}
                      stroke={paleta.borde}
                      strokeWidth={2}
                      cornerRadius={plantilla.radioEsquina * 2}
                    />
                    <Text
                      text={pieza.contenido}
                      width={pieza.ancho}
                      height={pieza.alto}
                      padding={padding}
                      verticalAlign="middle"
                      align="center"
                      wrap="word"
                      fontSize={tamanoFuente}
                      lineHeight={1.2}
                      fontFamily={
                        pieza.variante === 'etiqueta'
                          ? 'ui-monospace, Menlo, monospace'
                          : 'Georgia, serif'
                      }
                      fontStyle={pieza.variante === 'cita' ? 'italic' : 'normal'}
                      fill={pieza.color ?? paleta.tinta}
                      listening={false}
                    />
                  </Group>
                );
              }

              // PiezaForma (rectángulo, círculo o línea decorativa)
              return (
                <Group
                  key={pieza.id}
                  ref={registrarNodo(pieza.id)}
                  x={pieza.x + pieza.ancho / 2}
                  y={pieza.y + pieza.alto / 2}
                  offsetX={pieza.ancho / 2}
                  offsetY={pieza.alto / 2}
                  width={pieza.ancho}
                  height={pieza.alto}
                  rotation={pieza.rotacion}
                  draggable={!pieza.bloqueada}
                  onClick={() => onSeleccionar(pieza.id)}
                  onTap={() => onSeleccionar(pieza.id)}
                  onDragEnd={(e) => {
                    onTransformar(pieza.id, {
                      x: Math.round(e.target.x() - pieza.ancho / 2),
                      y: Math.round(e.target.y() - pieza.alto / 2),
                      ancho: pieza.ancho,
                      alto: pieza.alto,
                      rotacion: pieza.rotacion,
                    });
                  }}
                  onTransformEnd={(e) => {
                    const nodo = e.target;
                    const escalaX = nodo.scaleX();
                    const escalaY = nodo.scaleY();
                    nodo.scaleX(1);
                    nodo.scaleY(1);
                    const nuevoAncho = Math.max(32, Math.round(pieza.ancho * escalaX));
                    const nuevoAlto = Math.max(16, Math.round(pieza.alto * escalaY));
                    onTransformar(pieza.id, {
                      x: Math.round(nodo.x() - nuevoAncho / 2),
                      y: Math.round(nodo.y() - nuevoAlto / 2),
                      ancho: nuevoAncho,
                      alto: nuevoAlto,
                      rotacion: Number(nodo.rotation().toFixed(1)),
                    });
                  }}
                >
                  {pieza.forma === 'circulo' ? (
                    <Circle
                      x={pieza.ancho / 2}
                      y={pieza.alto / 2}
                      radius={Math.min(pieza.ancho, pieza.alto) / 2}
                      fill={pieza.relleno}
                    />
                  ) : pieza.forma === 'linea' ? (
                    <Rect
                      x={0}
                      y={pieza.alto / 2 - 4}
                      width={pieza.ancho}
                      height={8}
                      fill={pieza.relleno}
                      cornerRadius={4}
                    />
                  ) : (
                    <Rect
                      width={pieza.ancho}
                      height={pieza.alto}
                      fill={pieza.relleno}
                      cornerRadius={plantilla.radioEsquina * 2}
                    />
                  )}
                </Group>
              );
            })}

            {/* Referencia discreta de banda inferior (la marca de agua real se aplica al exportar) */}
            <Text
              text={`${DOMINIO_MARCA_AGUA}${RUTA_CORTA_MARCA_AGUA}`}
              x={0}
              y={zonaInferior.y + Math.round(zonaInferior.alto * 0.4)}
              width={formato.ancho}
              align="center"
              fontSize={Math.max(20, Math.round(Math.min(formato.ancho, formato.alto) * 0.022))}
              fontFamily="ui-monospace, Menlo, monospace"
              letterSpacing={4}
              fill={paleta.tinta}
              opacity={0.45}
              listening={false}
            />

            <Transformer
              ref={transformerRef}
              anchorSize={14}
              anchorCornerRadius={7}
              borderStroke="#A84A2E"
              anchorStroke="#A84A2E"
              anchorFill="#FFFDF9"
              rotateAnchorOffset={34}
              boundBoxFunc={(anterior, nueva) => {
                if (nueva.width < 32 || nueva.height < 24) return anterior;
                return nueva;
              }}
            />
          </Layer>
        </Stage>
      </div>
    </div>
  );
}
