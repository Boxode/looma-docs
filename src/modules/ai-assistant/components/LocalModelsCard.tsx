import React, { useState } from 'react';
import type { LocalAiProgress, LocalAiStatus, LocalModelInfo } from '../services/aiMcpService';
import {
  FIT_LABEL,
  SPEED_LABEL,
  describeHardware,
  formatGb,
  groupLocalModels,
  modelRoleLabel,
} from '../services/localModels';
import { Trash } from '@/shared/icons';

interface Props {
  status: LocalAiStatus;
  progress: LocalAiProgress | null;
  busyModel: string | null;
  refreshing: boolean;
  onInstall: (id: string) => void;
  onDelete: (id: string) => void;
  onStop: () => void;
  onRefresh: () => void;
}

const FIT_COLOR: Record<LocalModelInfo['fit'], string> = {
  smooth: 'text-emerald-600',
  good: 'text-emerald-600',
  tight: 'text-amber-600',
  heavy: 'text-red-500',
};

const ModelRow: React.FC<{
  m: LocalModelInfo;
  busyModel: string | null;
  onInstall: (id: string) => void;
  onDelete: (id: string) => void;
}> = ({ m, busyModel, onInstall, onDelete }) => {
  const role = modelRoleLabel(m);
  const heavy = m.fit === 'heavy';
  const blocked = !m.installed && !m.diskOk;
  return (
    <div
      className={`p-2 border text-[10.5px] space-y-1 ${
        m.active
          ? 'border-emerald-500/60 bg-emerald-500/10'
          : m.recommended
          ? 'border-[var(--looma-accent-border)] bg-[var(--looma-surface)]'
          : 'border-[var(--looma-hairline)] bg-[var(--looma-surface)]'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="font-semibold flex items-center gap-1.5 min-w-0">
          <span className="truncate">{m.name}</span>
          {role && (
            <span className="px-1 py-0.5 bg-[var(--looma-accent-soft)] text-[var(--looma-accent)] font-mono text-[8.5px] uppercase shrink-0">
              {role}
            </span>
          )}
        </div>
        <span className="font-mono text-[9px] text-[var(--looma-muted)] shrink-0">{formatGb(m.sizeMb)}</span>
      </div>
      <div className="text-[9.5px] text-[var(--looma-muted)] leading-snug">{m.description}</div>
      <div className="text-[9.5px] flex flex-wrap gap-x-2 gap-y-0.5">
        <span className={`font-semibold ${FIT_COLOR[m.fit]}`}>{FIT_LABEL[m.fit]}</span>
        <span className="text-[var(--looma-muted)]">
          {SPEED_LABEL[m.speed]} (~{m.estTokensPerS.toFixed(1)} tokens/s) · usa ~{m.needsGb} GB de RAM
        </span>
      </div>
      {m.lowRamNow && !m.installed && (
        <div className="text-[9.5px] text-amber-600">
          Ahora mismo hay poca RAM libre: cierra otros programas antes de activarlo.
        </div>
      )}
      {blocked && (
        <div className="text-[9.5px] text-red-500">No hay espacio libre suficiente en el disco para descargarlo.</div>
      )}
      <div className="flex items-center justify-between pt-1">
        <span className="font-mono text-[9px] text-[var(--looma-muted)]">
          {m.active ? '● Activo' : m.shared ? 'Instalado · compartido con Looma One' : m.installed ? 'Instalado' : `Se descarga ${formatGb(m.sizeMb)}`}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={Boolean(busyModel) || m.active || blocked}
            onClick={() => onInstall(m.id)}
            className={`px-2 py-0.5 text-[9.5px] disabled:opacity-45 cursor-pointer ${
              heavy && !m.installed
                ? 'border border-[var(--looma-hairline)] text-[var(--looma-muted)]'
                : 'bg-[var(--looma-accent)] text-white'
            }`}
            title={heavy ? 'Este modelo es demasiado pesado para tu equipo; puede ir muy lento.' : undefined}
          >
            {m.active
              ? 'En uso'
              : busyModel === m.id
              ? 'Preparando...'
              : m.installed
              ? 'Activar'
              : heavy
              ? 'Instalar de todos modos'
              : 'Instalar y activar'}
          </button>
          {m.installed && !m.shared && (
            <button
              type="button"
              disabled={Boolean(busyModel)}
              onClick={() => onDelete(m.id)}
              className="p-1 text-red-500 hover:bg-red-500/10 cursor-pointer"
              title="Eliminar modelo descargado"
            >
              <Trash className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export const LocalModelsCard: React.FC<Props> = ({
  status,
  progress,
  busyModel,
  refreshing,
  onInstall,
  onDelete,
  onStop,
  onRefresh,
}) => {
  const [showHeavy, setShowHeavy] = useState(false);
  const groups = groupLocalModels(status.models);
  const rowProps = { busyModel, onInstall, onDelete };

  return (
    <div className="p-2.5 border border-[var(--looma-accent-border)] bg-[var(--looma-bg)] space-y-2">
      <div className="flex items-start justify-between gap-2">
        <span className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[var(--looma-accent)] font-semibold">
          IA Local Integrada (sin Ollama)
        </span>
        {status.runningModelId && (
          <button
            type="button"
            onClick={onStop}
            className="px-2 py-0.5 text-[9.5px] border border-red-500/40 text-red-500 hover:bg-red-500/10 cursor-pointer shrink-0"
          >
            Detener (liberar RAM)
          </button>
        )}
      </div>

      <div className="text-[9.5px] text-[var(--looma-muted)] leading-snug">
        <span className="font-semibold text-[var(--looma-text)]">Tu equipo:</span> {describeHardware(status)}. Los modelos
        están ordenados según lo bien que le irán.
      </div>

      {status.loomaOneAvailable && (
        <div className="p-2 border border-emerald-500/40 bg-emerald-500/10 text-[10px] leading-snug">
          <span className="font-semibold text-emerald-700">Looma One está abierto.</span> Docs ya usa su IA local compartida;
          no hace falta encender otro modelo aquí (ahorras memoria). Los modelos que descargues en Looma One aparecen
          como instalados en esta lista.
        </div>
      )}

      {progress && (
        <div className="p-2 bg-[var(--looma-surface)] border border-[var(--looma-hairline)] space-y-1">
          <div className="flex items-center justify-between text-[10px]">
            <span className="truncate">{progress.label}</span>
            <span className="font-mono font-semibold text-[var(--looma-accent)]">{progress.percent}%</span>
          </div>
          <div className="w-full h-1.5 bg-[var(--looma-hairline)] overflow-hidden">
            <div
              className="h-full bg-[var(--looma-accent)] transition-all duration-200"
              style={{ width: `${Math.max(4, progress.percent)}%` }}
            />
          </div>
          {progress.totalBytes > 0 && (
            <div className="font-mono text-[9px] text-[var(--looma-muted)]">
              {(progress.downloadedBytes / 1048576).toFixed(1)} MB / {(progress.totalBytes / 1048576).toFixed(1)} MB
            </div>
          )}
        </div>
      )}

      <div className="space-y-1.5">
        <div className="font-mono text-[9px] uppercase tracking-wider text-[var(--looma-muted)]">
          Recomendados para tu equipo
        </div>
        {groups.recommended.map((m) => (
          <ModelRow key={m.id} m={m} {...rowProps} />
        ))}

        {groups.possible.length > 0 && (
          <>
            <div className="font-mono text-[9px] uppercase tracking-wider text-[var(--looma-muted)] pt-1">
              Posibles, pero irán justos o más lentos
            </div>
            {groups.possible.map((m) => (
              <ModelRow key={m.id} m={m} {...rowProps} />
            ))}
          </>
        )}

        {groups.heavy.length > 0 && (
          <>
            <button
              type="button"
              onClick={() => setShowHeavy((v) => !v)}
              className="font-mono text-[9px] uppercase tracking-wider text-[var(--looma-muted)] pt-1 cursor-pointer hover:text-[var(--looma-accent)]"
            >
              {showHeavy ? '▾' : '▸'} No recomendados para este equipo ({groups.heavy.length})
            </button>
            {showHeavy && groups.heavy.map((m) => <ModelRow key={m.id} m={m} {...rowProps} />)}
          </>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--looma-hairline)]">
        <span className="text-[9px] text-[var(--looma-muted)]">
          {status.catalogSource === 'online'
            ? `Catálogo actualizado en línea (v${status.catalogVersion}${status.catalogUpdated ? ` · ${status.catalogUpdated}` : ''})`
            : 'Catálogo integrado (sin conexión)'}
        </span>
        <button
          type="button"
          disabled={refreshing || Boolean(busyModel)}
          onClick={onRefresh}
          className="px-2 py-0.5 text-[9.5px] border border-[var(--looma-hairline)] hover:border-[var(--looma-accent)] disabled:opacity-45 cursor-pointer shrink-0"
        >
          {refreshing ? 'Buscando…' : 'Buscar modelos nuevos'}
        </button>
      </div>
    </div>
  );
};
