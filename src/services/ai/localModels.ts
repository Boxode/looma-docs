import type { LocalAiStatus, LocalModelFit, LocalModelInfo, LocalModelSpeed } from './aiMcpService';

export const FIT_LABEL: Record<LocalModelFit, string> = {
  smooth: 'Fluido en tu equipo',
  good: 'Funciona bien',
  tight: 'Irá justo',
  heavy: 'Demasiado pesado',
};

export const SPEED_LABEL: Record<LocalModelSpeed, string> = {
  fast: 'Respuesta rápida',
  normal: 'Velocidad normal',
  slow: 'Respuesta lenta',
  veryslow: 'Muy lento',
};

export interface LocalModelGroups {
  /** Los que sientan bien en este equipo (el recomendado va primero). */
  recommended: LocalModelInfo[];
  /** Caben, pero irán justos o lentos. */
  possible: LocalModelInfo[];
  /** No se recomiendan para este equipo. */
  heavy: LocalModelInfo[];
}

/** Reparte los modelos por lo bien que le van al equipo, respetando el orden recibido. */
export function groupLocalModels(models: LocalModelInfo[]): LocalModelGroups {
  const g: LocalModelGroups = { recommended: [], possible: [], heavy: [] };
  for (const m of models) {
    // Lo instalado o activo siempre es visible arriba, aunque sea pesado.
    if (m.fit === 'smooth' || m.fit === 'good' || m.recommended || m.active) g.recommended.push(m);
    else if (m.fit === 'tight') g.possible.push(m);
    else g.heavy.push(m);
  }
  return g;
}

export function modelRoleLabel(m: LocalModelInfo): string {
  if (m.recommended) return 'Recomendado para tu equipo';
  if (m.role === 'lighter') return 'Opción más rápida';
  if (m.role === 'stronger') return 'Opción más potente';
  return '';
}

export function formatGb(mb: number): string {
  return `${(mb / 1000).toFixed(mb >= 10000 ? 0 : 1)} GB`;
}

/** Texto corto con las especificaciones detectadas. */
export function describeHardware(st: Pick<LocalAiStatus, 'systemRamGb' | 'availableRamGb' | 'safeThreads' | 'freeDiskGb'>): string {
  const parts = [`${st.systemRamGb} GB de RAM (${st.availableRamGb} GB libres)`, `${st.safeThreads} hilos seguros`];
  if (st.freeDiskGb != null) parts.push(`${st.freeDiskGb} GB libres en disco`);
  return parts.join(' · ');
}
