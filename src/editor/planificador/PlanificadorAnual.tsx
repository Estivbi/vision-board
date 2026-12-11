import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { useState } from 'react';
import { AREAS_VIDA } from '../composicion/plantillas';
import type { AreaVida, Paleta } from '../composicion/tipos';
import {
  MESES_ANO,
  calcularProgresoAnual,
  esNumeroMes,
  type MetaMensual,
  type NumeroMes,
  type PlanAnual,
} from './estadoPlanificador';
import { exportarYCompartirFondoAno, exportarYCompartirFondoMes } from './renderFondoPlanificador';

interface PlanificadorAnualProps {
  readonly plan: PlanAnual;
  readonly mesActivo: NumeroMes;
  readonly paleta: Paleta;
  readonly urlsImagenes: Readonly<Record<string, string>>;
  readonly onCambiarMesActivo: (mes: NumeroMes) => void;
  readonly onAnadirMeta: (titulo: string, mes: NumeroMes, area: AreaVida) => void;
  readonly onMoverMeta: (metaId: string, mesDestino: NumeroMes) => void;
  readonly onAlternarCompletada: (metaId: string) => void;
  readonly onEliminarMeta: (metaId: string) => void;
  readonly onAnunciar: (mensaje: string) => void;
}

function nombreArea(id: AreaVida): string {
  return AREAS_VIDA.find((a) => a.id === id)?.nombre ?? id;
}

function TarjetaMeta({
  meta,
  urlImagen,
  compacta,
  onMover,
  onAlternar,
  onEliminar,
}: {
  readonly meta: MetaMensual;
  readonly urlImagen: string | undefined;
  readonly compacta: boolean;
  readonly onMover: (mesDestino: NumeroMes) => void;
  readonly onAlternar: () => void;
  readonly onEliminar: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: meta.id,
  });

  const estilo = {
    transform: CSS.Translate.toString(transform),
    opacity: isDragging ? 0.6 : 1,
  };

  return (
    <li
      ref={setNodeRef}
      style={estilo}
      className="flex flex-col gap-2 rounded-xl border border-[var(--color-borde)] bg-[var(--color-superficie)] p-2.5 shadow-xs"
    >
      <div className="flex items-start gap-2">
        <button
          type="button"
          {...listeners}
          {...attributes}
          aria-label={`Arrastrar meta ${meta.titulo}`}
          title="Arrastrar a otro mes"
          className="mt-0.5 flex h-7 w-6 shrink-0 cursor-grab items-center justify-center rounded border border-[var(--color-borde)] bg-[var(--color-fondo)] text-xs text-[var(--color-tinta-suave)] active:cursor-grabbing"
        >
          ⋮⋮
        </button>

        <input
          type="checkbox"
          checked={meta.completada}
          onChange={onAlternar}
          aria-label={`Marcar como hecha: ${meta.titulo}`}
          className="mt-1.5 h-4 w-4 shrink-0 accent-[var(--color-acento)]"
        />

        {urlImagen && (
          <img
            src={urlImagen}
            alt=""
            className="h-9 w-9 shrink-0 rounded-md border border-[var(--color-borde)] object-cover"
          />
        )}

        <div className="min-w-0 flex-1">
          <p
            className={`text-xs leading-snug sm:text-sm ${
              meta.completada ? 'text-[var(--color-tinta-suave)] line-through' : ''
            }`}
          >
            {meta.titulo}
          </p>
          <span className="mt-0.5 inline-block rounded-full bg-[var(--color-superficie-alt)] px-2 py-0.5 text-[10px] text-[var(--color-tinta-suave)]">
            {nombreArea(meta.area)}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-[var(--color-borde)] pt-2">
        <label className="flex items-center gap-1.5 text-[11px] text-[var(--color-tinta-suave)]">
          <span className={compacta ? 'sr-only' : ''}>Mover a</span>
          <select
            aria-label={`Mover ${meta.titulo} a otro mes`}
            value={meta.mes}
            onChange={(e) => {
              const nuevoMes = Number(e.target.value);
              if (esNumeroMes(nuevoMes)) onMover(nuevoMes);
            }}
            className="rounded border border-[var(--color-borde)] bg-[var(--color-fondo)] px-1.5 py-1 text-[11px] text-[var(--color-tinta)]"
          >
            {MESES_ANO.map((m) => (
              <option key={m.numero} value={m.numero}>
                {m.nombre}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          onClick={onEliminar}
          aria-label={`Eliminar meta ${meta.titulo}`}
          className="rounded px-2 py-1 text-[11px] text-[var(--color-acento)] hover:bg-[var(--color-superficie-alt)]"
        >
          Quitar
        </button>
      </div>
    </li>
  );
}

function ColumnaMes({
  numero,
  nombre,
  corto,
  metas,
  urlsImagenes,
  onMover,
  onAlternar,
  onEliminar,
  onAbrirMes,
}: {
  readonly numero: NumeroMes;
  readonly nombre: string;
  readonly corto: string;
  readonly metas: readonly MetaMensual[];
  readonly urlsImagenes: Readonly<Record<string, string>>;
  readonly onMover: (metaId: string, mesDestino: NumeroMes) => void;
  readonly onAlternar: (metaId: string) => void;
  readonly onEliminar: (metaId: string) => void;
  readonly onAbrirMes: () => void;
}) {
  const { isOver, setNodeRef } = useDroppable({
    id: `mes-${numero}`,
  });

  return (
    <section
      ref={setNodeRef}
      aria-label={`Mes de ${nombre}`}
      className={`flex min-h-[160px] flex-col gap-2 rounded-xl border p-3 transition-colors ${
        isOver
          ? 'border-2 border-dashed border-[var(--color-acento)] bg-[var(--color-superficie-alt)]'
          : 'border-[var(--color-borde)] bg-[var(--color-fondo)]'
      }`}
    >
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onAbrirMes}
          className="text-left font-[family-name:var(--font-serif-editorial)] text-base hover:underline"
        >
          <span className="mr-1.5 font-[family-name:var(--font-mono-editorial)] text-[10px] text-[var(--color-acento)]">
            {corto}
          </span>
          {nombre}
        </button>
        <span className="text-xs text-[var(--color-tinta-suave)]">{metas.length}</span>
      </div>

      {metas.length === 0 ? (
        <p className="py-4 text-center text-[11px] text-[var(--color-tinta-suave)]">
          Suelta una meta aquí
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {metas.map((meta) => (
            <TarjetaMeta
              key={meta.id}
              meta={meta}
              urlImagen={meta.imagenId ? urlsImagenes[meta.imagenId] : undefined}
              compacta
              onMover={(mesDest) => onMover(meta.id, mesDest)}
              onAlternar={() => onAlternar(meta.id)}
              onEliminar={() => onEliminar(meta.id)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * Planificador anual interactivo en DOM con arrastrar y soltar accesible
 * (`@dnd-kit/core`: ratón, táctil y teclado), vista mes a mes para móvil,
 * vista del año de 12 mosaicos y exportación de fondo de mes o de año.
 */
export function PlanificadorAnual({
  plan,
  mesActivo,
  paleta,
  urlsImagenes,
  onCambiarMesActivo,
  onAnadirMeta,
  onMoverMeta,
  onAlternarCompletada,
  onEliminarMeta,
  onAnunciar,
}: PlanificadorAnualProps) {
  const [vista, setVista] = useState<'mes' | 'ano'>('ano');
  const [tituloNuevo, setTituloNuevo] = useState('');
  const [areaNueva, setAreaNueva] = useState<AreaVida>('salud');
  const [exportando, setExportando] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  );

  const progreso = calcularProgresoAnual(plan);
  const defMesActivo = MESES_ANO[mesActivo - 1]!;
  const metasMesActivo = plan.metas.filter((m) => m.mes === mesActivo);

  const manejarDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;
    const destinoStr = String(over.id);
    if (!destinoStr.startsWith('mes-')) return;
    const numeroDestino = Number(destinoStr.replace('mes-', ''));
    if (!esNumeroMes(numeroDestino)) return;

    const metaId = String(active.id);
    onMoverMeta(metaId, numeroDestino);
    const nombreMes = MESES_ANO[numeroDestino - 1]?.nombre ?? String(numeroDestino);
    onAnunciar(`Meta movida a ${nombreMes}.`);
  };

  const manejarExportarMes = async () => {
    setExportando(true);
    try {
      const estado = await exportarYCompartirFondoMes({
        plan,
        mes: mesActivo,
        paleta,
        urlsImagenes,
      });
      if (estado !== 'cancelado') {
        onAnunciar(`Fondo de ${defMesActivo.nombre} generado en tu dispositivo.`);
      }
    } finally {
      setExportando(false);
    }
  };

  const manejarExportarAno = async () => {
    setExportando(true);
    try {
      const estado = await exportarYCompartirFondoAno({ plan, paleta });
      if (estado !== 'cancelado') {
        onAnunciar(`Fondo anual ${plan.ano} generado en tu dispositivo.`);
      }
    } finally {
      setExportando(false);
    }
  };

  return (
    <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-3 py-4 lg:px-0 lg:py-0">
      {/* Cabecera del planificador + progreso del año */}
      <section className="flex flex-col gap-3 rounded-2xl border border-[var(--color-borde)] bg-[var(--color-superficie)] p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-[family-name:var(--font-serif-editorial)] text-xl">
              Planificador {plan.ano}
            </h2>
            <p className="text-xs text-[var(--color-tinta-suave)]">
              {progreso.completadas} de {progreso.total} metas completadas ({progreso.porcentaje} %)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Modo de vista del planificador"
              className="inline-flex rounded-lg bg-[var(--color-superficie-alt)] p-1"
            >
              <button
                type="button"
                aria-pressed={vista === 'mes'}
                onClick={() => setVista('mes')}
                className={`min-h-[34px] rounded-md px-3 text-xs font-medium ${
                  vista === 'mes'
                    ? 'bg-[var(--color-superficie)] text-[var(--color-tinta)] shadow-xs'
                    : 'text-[var(--color-tinta-suave)]'
                }`}
              >
                Mes a mes
              </button>
              <button
                type="button"
                aria-pressed={vista === 'ano'}
                onClick={() => setVista('ano')}
                className={`min-h-[34px] rounded-md px-3 text-xs font-medium ${
                  vista === 'ano'
                    ? 'bg-[var(--color-superficie)] text-[var(--color-tinta)] shadow-xs'
                    : 'text-[var(--color-tinta-suave)]'
                }`}
              >
                Vista del año
              </button>
            </div>

            <button
              type="button"
              disabled={exportando}
              onClick={() => void manejarExportarMes()}
              className="min-h-[36px] rounded-md border border-[var(--color-borde)] bg-[var(--color-fondo)] px-3 text-xs font-medium disabled:opacity-40"
            >
              Fondo de {defMesActivo.nombre}
            </button>
            <button
              type="button"
              disabled={exportando}
              onClick={() => void manejarExportarAno()}
              className="min-h-[36px] rounded-md bg-[var(--color-acento)] px-3 text-xs font-medium text-white hover:bg-[var(--color-acento-hover)] disabled:opacity-40"
            >
              Fondo del año
            </button>
          </div>
        </div>

        {/* Barra de progreso */}
        <div
          role="progressbar"
          aria-valuenow={progreso.porcentaje}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Progreso anual de metas"
          className="h-2 w-full overflow-hidden rounded-full bg-[var(--color-superficie-alt)]"
        >
          <div
            className="h-full rounded-full bg-[var(--color-acento)] transition-all"
            style={{ width: `${progreso.porcentaje}%` }}
          />
        </div>

        {/* Formulario rápido para añadir una meta */}
        <form
          className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_140px_130px_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            if (!tituloNuevo.trim()) return;
            onAnadirMeta(tituloNuevo, mesActivo, areaNueva);
            setTituloNuevo('');
          }}
        >
          <label htmlFor="nueva-meta-titulo" className="sr-only">
            Nueva meta mensual
          </label>
          <input
            id="nueva-meta-titulo"
            type="text"
            value={tituloNuevo}
            onChange={(e) => setTituloNuevo(e.target.value)}
            placeholder={`Añadir meta para ${defMesActivo.nombre}…`}
            className="min-w-0 rounded-md border border-[var(--color-borde)] bg-[var(--color-fondo)] px-3 py-2 text-sm"
          />

          <select
            aria-label="Mes de la meta"
            value={mesActivo}
            onChange={(e) => {
              const m = Number(e.target.value);
              if (esNumeroMes(m)) onCambiarMesActivo(m);
            }}
            className="rounded-md border border-[var(--color-borde)] bg-[var(--color-fondo)] px-2.5 py-2 text-xs"
          >
            {MESES_ANO.map((m) => (
              <option key={m.numero} value={m.numero}>
                {m.nombre}
              </option>
            ))}
          </select>

          <select
            aria-label="Área de la meta"
            value={areaNueva}
            onChange={(e) => setAreaNueva(e.target.value as AreaVida)}
            className="rounded-md border border-[var(--color-borde)] bg-[var(--color-fondo)] px-2.5 py-2 text-xs"
          >
            {AREAS_VIDA.map((area) => (
              <option key={area.id} value={area.id}>
                {area.nombre}
              </option>
            ))}
          </select>

          <button
            type="submit"
            className="min-h-[38px] rounded-md bg-[var(--color-tinta)] px-4 text-xs font-medium text-white"
          >
            + Añadir meta
          </button>
        </form>
      </section>

      <DndContext sensors={sensors} onDragEnd={manejarDragEnd}>
        {vista === 'mes' ? (
          <section className="flex flex-col gap-3 rounded-2xl border border-[var(--color-borde)] bg-[var(--color-superficie)] p-4">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() =>
                  onCambiarMesActivo((mesActivo === 1 ? 12 : mesActivo - 1) as NumeroMes)
                }
                className="min-h-[36px] rounded-md border border-[var(--color-borde)] px-3 text-xs"
              >
                ← Anterior
              </button>
              <h3 className="font-[family-name:var(--font-serif-editorial)] text-xl">
                {defMesActivo.nombre}
              </h3>
              <button
                type="button"
                onClick={() =>
                  onCambiarMesActivo((mesActivo === 12 ? 1 : mesActivo + 1) as NumeroMes)
                }
                className="min-h-[36px] rounded-md border border-[var(--color-borde)] px-3 text-xs"
              >
                Siguiente →
              </button>
            </div>

            {metasMesActivo.length === 0 ? (
              <p className="py-8 text-center text-sm text-[var(--color-tinta-suave)]">
                Sin metas todavía en {defMesActivo.nombre}. Añade una arriba o convierte una pieza
                de tu vision board.
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {metasMesActivo.map((meta) => (
                  <TarjetaMeta
                    key={meta.id}
                    meta={meta}
                    urlImagen={meta.imagenId ? urlsImagenes[meta.imagenId] : undefined}
                    compacta={false}
                    onMover={(mesDest) => {
                      onMoverMeta(meta.id, mesDest);
                      onAnunciar(`Meta movida a ${MESES_ANO[mesDest - 1]?.nombre}.`);
                    }}
                    onAlternar={() => onAlternarCompletada(meta.id)}
                    onEliminar={() => onEliminarMeta(meta.id)}
                  />
                ))}
              </ul>
            )}
          </section>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {MESES_ANO.map((mes) => (
              <ColumnaMes
                key={mes.numero}
                numero={mes.numero}
                nombre={mes.nombre}
                corto={mes.corto}
                metas={plan.metas.filter((m) => m.mes === mes.numero)}
                urlsImagenes={urlsImagenes}
                onMover={(metaId, mesDest) => {
                  onMoverMeta(metaId, mesDest);
                  onAnunciar(`Meta movida a ${MESES_ANO[mesDest - 1]?.nombre}.`);
                }}
                onAlternar={onAlternarCompletada}
                onEliminar={onEliminarMeta}
                onAbrirMes={() => {
                  onCambiarMesActivo(mes.numero);
                  setVista('mes');
                }}
              />
            ))}
          </div>
        )}
      </DndContext>
    </div>
  );
}
