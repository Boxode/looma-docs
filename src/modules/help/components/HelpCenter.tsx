import React, { useEffect, useMemo, useState } from 'react';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { useToastStore } from '@/shared/notifications/useToastStore';
import { useAiMcpStore } from '@/modules/ai-assistant/store/useAiMcpStore';
import { AI_ENABLED } from '@/shared/config/edition';
import { autoSaveService } from '@/modules/files/services/autoSaveService';
import { SHORTCUTS, SHORTCUT_GROUP_LABELS, ShortcutGroupId } from '@/modules/editor/core/shortcuts';
import { APP_VERSION } from '@/modules/updates/config';
import {
  Question as HelpCircle,
  Keyboard,
  Headset,
  GraduationCap,
  MagnifyingGlass as Search,
  CaretRight,
  CaretDown,
  Check,
} from '@/shared/icons';
import { ModalShell } from '@/shared/ui/ModalShell';
import {
  ARTICLES,
  ARTICLE_CATEGORIES,
  HelpAction,
  TROUBLESHOOTING,
  TUTORIALS,
  WORD_DIFFERENCES,
} from '../helpContent';

export type HelpSectionId = 'help' | 'support' | 'shortcuts' | 'learning';

const SECTIONS: Array<{ id: HelpSectionId; label: string; subtitle: string; icon: typeof HelpCircle }> = [
  { id: 'help', label: 'Ayuda', subtitle: 'Respuestas rápidas a «¿cómo hago…?»', icon: HelpCircle },
  { id: 'support', label: 'Soporte', subtitle: 'Diagnóstico del equipo y solución de problemas', icon: Headset },
  { id: 'shortcuts', label: 'Atajos', subtitle: 'Todos los atajos de teclado disponibles', icon: Keyboard },
  { id: 'learning', label: 'Aprendizaje', subtitle: 'Tutoriales paso a paso de Looma Docs', icon: GraduationCap },
];

const inputCls =
  'w-full pl-8 pr-3 py-2 bg-[var(--looma-surface)] border border-[var(--looma-hairline)] text-[12px] text-[var(--looma-text)] focus:outline-none focus:border-[var(--looma-accent)]';
const btnCls =
  'px-2.5 py-1.5 border border-[var(--looma-accent-border)] text-[var(--looma-accent)] bg-[var(--looma-accent-soft)] text-[11px] font-medium hover:brightness-110 cursor-pointer';

function useRunAction(close: () => void) {
  const { setActiveTab, openNavigationTab, setShowSpellcheckModal } = useDocumentStore();
  return (a: HelpAction) => {
    close();
    window.setTimeout(() => {
      if (a.kind === 'ribbon') setActiveTab(a.tab);
      else if (a.kind === 'backstage') setActiveTab('archivo');
      else if (a.kind === 'search') openNavigationTab('search');
      else if (a.kind === 'spellcheck') setShowSpellcheckModal(true);
      else if (a.kind === 'ai-panel') {
        const st = useAiMcpStore.getState();
        st.setActivePanelTab(a.tab);
        st.setPanelOpen(true);
      }
    }, 160);
  };
}

// ───────────────────────────── AYUDA ─────────────────────────────
const HelpSection: React.FC<{ run: (a: HelpAction) => void }> = ({ run }) => {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [cat, setCat] = useState<string>('Todas');
  const query = q.trim().toLowerCase();
  const list = useMemo(
    () =>
      ARTICLES.filter((a) => (cat === 'Todas' || a.category === cat) &&
        (!query || `${a.title} ${a.keywords} ${a.body.join(' ')}`.toLowerCase().includes(query))),
    [query, cat]
  );
  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="w-4 h-4 text-[var(--looma-muted)] absolute left-2.5 top-2.5" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Escribe tu duda: «tabla», «guardar», «MCP»…" className={inputCls} autoFocus />
      </div>
      <div className="flex flex-wrap gap-1.5">
        {['Todas', ...ARTICLE_CATEGORIES].map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCat(c)}
            className={`px-2 py-1 text-[10.5px] border cursor-pointer ${
              cat === c
                ? 'border-[var(--looma-accent)] text-[var(--looma-accent)] bg-[var(--looma-accent-soft)]'
                : 'border-[var(--looma-hairline)] text-[var(--looma-muted)] hover:text-[var(--looma-text)]'
            }`}
          >
            {c}
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <div className="p-6 text-center text-[var(--looma-muted)]">
          No hay artículos para «{q}». Prueba con otra palabra o revisa la sección Aprendizaje.
        </div>
      ) : (
        <div className="border border-[var(--looma-hairline)] divide-y divide-[var(--looma-hairline)]">
          {list.map((a) => {
            const isOpen = open === a.id || Boolean(query && list.length <= 3);
            return (
              <div key={a.id}>
                <button
                  type="button"
                  onClick={() => setOpen(isOpen && open === a.id ? null : a.id)}
                  className="w-full flex items-center gap-2 px-3 py-2.5 text-left hover:bg-[var(--looma-surface-hover)] cursor-pointer"
                >
                  {isOpen ? <CaretDown className="w-3 h-3 shrink-0" /> : <CaretRight className="w-3 h-3 shrink-0" />}
                  <span className="font-medium text-[12px] flex-1">{a.title}</span>
                  <span className="font-mono text-[9px] uppercase text-[var(--looma-muted)]">{a.category}</span>
                </button>
                {isOpen && (
                  <div className="px-9 pb-3 space-y-2 text-[11.5px] leading-relaxed text-[var(--looma-text)]/90 select-text">
                    {a.body.map((p, i) => (
                      <p key={i}>{p}</p>
                    ))}
                    {a.action && (
                      <button type="button" onClick={() => run(a.action!.run)} className={btnCls}>
                        {a.action.label} →
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

// ───────────────────────────── SOPORTE ─────────────────────────────
function useDiagnostics() {
  const doc = useDocumentStore();
  const ai = useAiMcpStore();
  return () => {
    const provider = ai.config.providers.find((p) => p.id === ai.config.activeProviderId);
    const tauri = Boolean((window as unknown as Record<string, unknown>).__TAURI_INTERNALS__);
    const lines = [
      '== Informe de diagnóstico · Looma Docs ==',
      `Fecha: ${new Date().toLocaleString()}`,
      `Versión: ${APP_VERSION}`,
      `Entorno: ${tauri ? 'Aplicación de escritorio (Tauri)' : 'Navegador (modo desarrollo)'}`,
      `Sistema: ${navigator.platform} · ${navigator.language}`,
      `Navegador/WebView: ${navigator.userAgent}`,
      `Pantalla: ${window.innerWidth}×${window.innerHeight} @${window.devicePixelRatio}x`,
      '',
      '— Documento —',
      `Título: ${doc.metadata.title}`,
      `Modo del editor: ${doc.editorViewMode === 'docx-fidelity' ? 'Vista de fidelidad nativa (.docx)' : 'Editor normal'}`,
      `Páginas: ${doc.metadata.pageCount} · Palabras: ${doc.metadata.wordCount} · Zoom: ${doc.metadata.zoom}%`,
      `Cambios sin guardar: ${doc.metadata.isModified ? 'sí' : 'no'}`,
      `Autoguardado: ${doc.isAutoSaveEnabled ? 'activado' : 'desactivado'}`,
      `Fuentes faltantes detectadas: ${doc.missingFonts?.length ?? 0}`,
      `Idioma de la interfaz: ${doc.uiLanguage}`,
      ...(AI_ENABLED ? [
      '',
      '— IA y MCP —',
      `Proveedor activo: ${provider ? `${provider.name} · ${provider.model}` : 'ninguno'}`,
      `API Key configurada: ${provider ? (provider.vendor === 'custom' || provider.vendor === 'looma-one' || provider.apiKey.trim() ? 'sí' : 'no') : 'n/d'}`,
      `Sugerencias en gris: ${ai.config.copilotEnabled ? 'activadas' : 'desactivadas'}`,
      `Servidores MCP: ${ai.config.mcpServers.length} configurados · ${Object.keys(ai.mcpConnections).length} conectados`,
      `Carpeta de datos: %APPDATA%\\LoomaDocs`,
      ] : []),
    ];
    return lines.join('\n');
  };
}

const SupportSection: React.FC<{ run: (a: HelpAction) => void }> = ({ run }) => {
  const { showToast } = useToastStore();
  const build = useDiagnostics();
  const [report, setReport] = useState(() => build());
  const [open, setOpen] = useState<string | null>(null);
  const [recovery, setRecovery] = useState(false);
  useEffect(() => {
    setRecovery(Boolean(autoSaveService.getPendingRecovery()));
  }, []);
  const status: Array<{ label: string; ok: boolean; detail: string }> = [
    {
      label: 'Entorno',
      ok: Boolean((window as unknown as Record<string, unknown>).__TAURI_INTERNALS__),
      detail: (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ ? 'Aplicación de escritorio' : 'Modo navegador (IA, MCP y archivos nativos no disponibles)',
    },
    {
      label: 'Autoguardado',
      ok: useDocumentStore.getState().isAutoSaveEnabled,
      detail: useDocumentStore.getState().isAutoSaveEnabled ? 'Activado' : 'Desactivado: pulsa AUTO en la barra superior',
    },
    {
      label: 'Borrador de recuperación',
      ok: !recovery,
      detail: recovery ? 'Hay un borrador pendiente de restaurar' : 'Sin pendientes',
    },
    ...(!AI_ENABLED ? [] : [(() => {
      const st = useAiMcpStore.getState();
      const p = st.config.providers.find((x) => x.id === st.config.activeProviderId);
      const ok = Boolean(p && (p.vendor === 'custom' || p.vendor === 'looma-one' || p.apiKey.trim()));
      return { label: 'Modelo de IA', ok, detail: ok ? `${p?.name} · ${p?.model}` : 'Sin API Key en el proveedor activo' };
    })()]),
  ];
  const copy = async () => {
    const txt = build();
    setReport(txt);
    try {
      await navigator.clipboard.writeText(txt);
      showToast({ title: 'Informe copiado al portapapeles', type: 'success' }, 2200);
    } catch {
      showToast({ title: 'No se pudo copiar; selecciona el texto manualmente', type: 'warning' }, 2800);
    }
  };
  const save = () => {
    const txt = build();
    setReport(txt);
    const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'looma-diagnostico.txt';
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className="space-y-4">
      <div>
        <div className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[var(--looma-accent)] mb-1.5">Estado actual</div>
        <div className="grid grid-cols-2 gap-2">
          {status.map((s) => (
            <div key={s.label} className="p-2.5 border border-[var(--looma-hairline)] bg-[var(--looma-surface)] flex items-start gap-2">
              <span className={`mt-0.5 w-2 h-2 shrink-0 rounded-full ${s.ok ? 'bg-emerald-500' : 'bg-amber-500'}`} />
              <div className="min-w-0">
                <div className="font-semibold text-[11.5px]">{s.label}</div>
                <div className="text-[10.5px] text-[var(--looma-muted)]">{s.detail}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div>
        <div className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[var(--looma-accent)] mb-1.5">Problemas frecuentes</div>
        <div className="border border-[var(--looma-hairline)] divide-y divide-[var(--looma-hairline)]">
          {TROUBLESHOOTING.map((t) => (
            <div key={t.id}>
              <button
                type="button"
                onClick={() => setOpen(open === t.id ? null : t.id)}
                className="w-full flex items-center gap-2 px-3 py-2.5 text-left hover:bg-[var(--looma-surface-hover)] cursor-pointer"
              >
                {open === t.id ? <CaretDown className="w-3 h-3" /> : <CaretRight className="w-3 h-3" />}
                <span className="text-[12px] font-medium">{t.problem}</span>
              </button>
              {open === t.id && (
                <div className="px-9 pb-3 space-y-2 select-text">
                  <ol className="list-decimal pl-4 space-y-1 text-[11.5px] leading-relaxed">
                    {t.steps.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ol>
                  {t.action && (
                    <button type="button" onClick={() => run(t.action!.run)} className={btnCls}>
                      {t.action.label} →
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="p-3 border border-[var(--looma-hairline)] bg-[var(--looma-surface)] space-y-2">
        <div className="font-semibold text-[12px]">¿Sigues con el problema? Reúne la información para pedir ayuda</div>
        <p className="text-[11px] text-[var(--looma-muted)] leading-relaxed">
          El informe incluye versión, sistema y estado del documento y de la IA. <strong>No contiene tu contenido, tus API Keys ni tokens.</strong> Adjúntalo al reporte que envíes.
        </p>
        <pre className="text-[10px] max-h-40 overflow-auto p-2 bg-[var(--looma-bg)] border border-[var(--looma-hairline)] whitespace-pre-wrap select-text">{report}</pre>
        <div className="flex gap-2">
          <button type="button" onClick={() => void copy()} className={btnCls}>
            Copiar informe
          </button>
          <button type="button" onClick={save} className="px-2.5 py-1.5 border border-[var(--looma-hairline)] text-[11px] hover:bg-[var(--looma-surface-hover)] cursor-pointer">
            Guardar como .txt
          </button>
          <button type="button" onClick={() => setReport(build())} className="px-2.5 py-1.5 border border-[var(--looma-hairline)] text-[11px] hover:bg-[var(--looma-surface-hover)] cursor-pointer">
            Actualizar
          </button>
        </div>
      </div>
    </div>
  );
};

// ───────────────────────────── ATAJOS ─────────────────────────────
const KeyCap: React.FC<{ k: string }> = ({ k }) => (
  <kbd className="min-w-[22px] text-center px-1.5 py-0.5 bg-[var(--looma-bg)] border border-[var(--looma-hairline-strong)] text-[10.5px] font-mono font-semibold text-[var(--looma-text)]">
    {k}
  </kbd>
);

const ShortcutsSection: React.FC = () => {
  const [q, setQ] = useState('');
  const editorMode = useDocumentStore((s) => s.editorViewMode);
  const query = q.trim().toLowerCase();
  const groups = useMemo(() => {
    const map = new Map<ShortcutGroupId, typeof SHORTCUTS>();
    SHORTCUTS.filter((s) => AI_ENABLED || s.group !== 'ai').forEach((s) => {
      if (query && !`${s.keys.join(' ')} ${s.desc}`.toLowerCase().includes(query)) return;
      map.set(s.group, [...(map.get(s.group) || []), s]);
    });
    return [...map.entries()];
  }, [query]);
  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="w-4 h-4 text-[var(--looma-muted)] absolute left-2.5 top-2.5" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar atajo o acción: «negrita», «Ctrl + S»…" className={inputCls} autoFocus />
      </div>
      <p className="text-[10.5px] text-[var(--looma-muted)]">
        Estás en {editorMode === 'docx-fidelity' ? 'la vista de fidelidad nativa (.docx)' : 'el editor normal'}. Los atajos marcados con
        <span className="mx-1 px-1 border border-[var(--looma-hairline)] font-mono text-[9px]">EDITOR</span>
        solo funcionan en el editor normal (pulsa «Editar contenido» en un .docx).
      </p>
      {groups.length === 0 ? (
        <div className="p-6 text-center text-[var(--looma-muted)]">No se encontraron atajos para «{q}».</div>
      ) : (
        <div className="grid grid-cols-2 gap-3 items-start">
          {groups.map(([g, items]) => (
            <div key={g} className="border border-[var(--looma-hairline)]">
              <div className="px-3 py-1.5 bg-[var(--looma-chrome)] border-b border-[var(--looma-hairline)] font-mono text-[9.5px] uppercase tracking-[0.12em] text-[var(--looma-accent)]">
                {SHORTCUT_GROUP_LABELS[g]}
              </div>
              <div className="divide-y divide-[var(--looma-hairline)]">
                {items.map((s, i) => (
                  <div key={i} className="flex items-center justify-between gap-2 px-3 py-1.5">
                    <span className="text-[11.5px] flex items-center gap-1.5 min-w-0">
                      <span className="truncate">{s.desc}</span>
                      {s.scope === 'editor' && (
                        <span className="px-1 border border-[var(--looma-hairline)] font-mono text-[8.5px] text-[var(--looma-muted)] shrink-0">EDITOR</span>
                      )}
                    </span>
                    <span className="flex items-center gap-1 shrink-0">
                      {s.keys.map((k, j) => (
                        <React.Fragment key={j}>
                          {j > 0 && <span className="text-[var(--looma-muted)] text-[9px]">+</span>}
                          <KeyCap k={k} />
                        </React.Fragment>
                      ))}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ───────────────────────────── APRENDIZAJE ─────────────────────────────
const LearningSection: React.FC<{ run: (a: HelpAction) => void }> = ({ run }) => {
  const [openId, setOpenId] = useState<string | null>(null);
  const [done, setDone] = useState<Record<string, number>>(() => {
    try {
      return JSON.parse(localStorage.getItem('looma_tutorial_progress') || '{}');
    } catch {
      return {};
    }
  });
  const [showDiff, setShowDiff] = useState(false);
  useEffect(() => {
    try {
      localStorage.setItem('looma_tutorial_progress', JSON.stringify(done));
    } catch {
      /* sin almacenamiento */
    }
  }, [done]);
  const current = TUTORIALS.find((t) => t.id === openId) || null;

  if (current) {
    const step = Math.min(done[current.id] ?? 0, current.steps.length);
    return (
      <div className="space-y-3">
        <button type="button" onClick={() => setOpenId(null)} className="text-[11px] text-[var(--looma-accent)] hover:underline cursor-pointer">
          ← Todos los tutoriales
        </button>
        <div>
          <h4 className="text-[15px] font-semibold">{current.title}</h4>
          <p className="text-[11.5px] text-[var(--looma-muted)]">
            {current.level} · {current.minutes} min · {current.summary}
          </p>
        </div>
        <div className="h-1 bg-[var(--looma-hairline)]">
          <div className="h-full bg-[var(--looma-accent)] transition-all" style={{ width: `${(step / current.steps.length) * 100}%` }} />
        </div>
        <ol className="space-y-2">
          {current.steps.map((s, i) => {
            const isDone = i < step;
            const isCurrent = i === step;
            return (
              <li key={i} className={`p-3 border flex gap-3 ${isCurrent ? 'border-[var(--looma-accent)] bg-[var(--looma-accent-soft)]' : 'border-[var(--looma-hairline)] bg-[var(--looma-surface)]'}`}>
                <span className={`w-6 h-6 shrink-0 flex items-center justify-center font-mono text-[11px] border ${isDone ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-[var(--looma-hairline-strong)]'}`}>
                  {isDone ? <Check className="w-3.5 h-3.5" /> : i + 1}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-[12px]">{s.title}</div>
                  <div className="text-[11.5px] leading-relaxed text-[var(--looma-text)]/90 select-text">{s.text}</div>
                </div>
                {isCurrent && (
                  <button type="button" onClick={() => setDone((d) => ({ ...d, [current.id]: i + 1 }))} className={`${btnCls} self-center shrink-0`}>
                    Hecho
                  </button>
                )}
              </li>
            );
          })}
        </ol>
        <div className="flex items-center gap-2">
          {current.action && (
            <button type="button" onClick={() => run(current.action!.run)} className={btnCls}>
              {current.action.label} →
            </button>
          )}
          {step > 0 && (
            <button type="button" onClick={() => setDone((d) => ({ ...d, [current.id]: 0 }))} className="px-2.5 py-1.5 border border-[var(--looma-hairline)] text-[11px] hover:bg-[var(--looma-surface-hover)] cursor-pointer">
              Reiniciar
            </button>
          )}
          {step >= current.steps.length && <span className="text-emerald-500 text-[11.5px] font-medium">¡Tutorial completado!</span>}
        </div>
      </div>
    );
  }

  const completed = TUTORIALS.filter((t) => (done[t.id] ?? 0) >= t.steps.length).length;
  return (
    <div className="space-y-4">
      <div className="p-3 border border-[var(--looma-accent-border)] bg-[var(--looma-accent-soft)] flex items-center justify-between gap-3">
        <div>
          <div className="font-semibold text-[12.5px]">Aprende Looma Docs a tu ritmo</div>
          <div className="text-[11px] text-[var(--looma-muted)]">Si ya conoces Word, empieza por «Diferencias con Word». Llevas {completed} de {TUTORIALS.length} tutoriales.</div>
        </div>
        <button type="button" onClick={() => setShowDiff((v) => !v)} className={`${btnCls} shrink-0`}>
          {showDiff ? 'Ocultar diferencias' : 'Diferencias con Word'}
        </button>
      </div>

      {showDiff && (
        <div className="border border-[var(--looma-hairline)] overflow-hidden">
          <div className="grid grid-cols-[110px_1fr_1fr] bg-[var(--looma-chrome)] font-mono text-[9.5px] uppercase tracking-[0.1em] text-[var(--looma-muted)]">
            <div className="px-3 py-1.5">Tema</div>
            <div className="px-3 py-1.5">En Word</div>
            <div className="px-3 py-1.5 text-[var(--looma-accent)]">En Looma</div>
          </div>
          {WORD_DIFFERENCES.map((d) => (
            <div key={d.topic} className="grid grid-cols-[110px_1fr_1fr] border-t border-[var(--looma-hairline)] text-[11px] leading-snug">
              <div className="px-3 py-2 font-semibold">{d.topic}</div>
              <div className="px-3 py-2 text-[var(--looma-muted)]">{d.word}</div>
              <div className="px-3 py-2">{d.looma}</div>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        {TUTORIALS.map((t) => {
          const prog = done[t.id] ?? 0;
          const pct = Math.round((prog / t.steps.length) * 100);
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setOpenId(t.id)}
              className="text-left p-3 border border-[var(--looma-hairline)] bg-[var(--looma-surface)] hover:border-[var(--looma-accent)] transition-colors cursor-pointer space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-[var(--looma-accent)]">{t.level}</span>
                <span className="font-mono text-[9px] text-[var(--looma-muted)]">{t.minutes} min · {t.steps.length} pasos</span>
              </div>
              <div className="font-semibold text-[12.5px]">{t.title}</div>
              <div className="text-[11px] text-[var(--looma-muted)] leading-snug">{t.summary}</div>
              <div className="h-1 bg-[var(--looma-hairline)]">
                <div className="h-full bg-emerald-500" style={{ width: `${pct}%` }} />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

// ───────────────────────────── Contenedor ─────────────────────────────
export const HelpCenter: React.FC<{ section: HelpSectionId; onClose: () => void }> = ({ section: initial, onClose }) => {
  const [section, setSection] = useState<HelpSectionId>(initial);
  useEffect(() => setSection(initial), [initial]);
  const run = useRunAction(onClose);
  const meta = SECTIONS.find((s) => s.id === section)!;
  const Icon = meta.icon;

  const tabsNode = (
    <div className="flex border-b border-[var(--looma-hairline)] px-4 bg-[var(--looma-rail)] gap-1">
      {SECTIONS.map((s) => {
        const I = s.icon;
        const active = section === s.id;
        return (
          <button
            key={s.id}
            type="button"
            onClick={() => setSection(s.id)}
            className={`flex items-center gap-1.5 py-2.5 px-3 border-b-2 text-[11.5px] transition-colors cursor-pointer ${
              active ? 'border-[var(--looma-accent)] text-[var(--looma-accent)] font-semibold' : 'border-transparent text-[var(--looma-muted)] hover:text-[var(--looma-text)]'
            }`}
          >
            <I weight={active ? 'duotone' : 'regular'} className="w-4 h-4" />
            <span>{s.label}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <ModalShell
      title={`Looma Docs · ${meta.label}`}
      subtitle={meta.subtitle}
      icon={<Icon weight="duotone" className="w-4 h-4" />}
      widthClass="max-w-4xl"
      onClose={onClose}
      tabs={tabsNode}
      footer={
        <>
          <span className="text-[11px] text-[var(--looma-muted)]">
            Looma Docs {APP_VERSION} · <kbd className="px-1.5 py-0.5 bg-[var(--looma-bg)] border border-[var(--looma-hairline)] font-mono text-[10px]">Esc</kbd> para cerrar
          </span>
          <button type="button" onClick={onClose} className={btnCls}>
            Cerrar
          </button>
        </>
      }
    >
      <div className="p-5 min-h-[420px] animate-ribbon-tab" key={section}>
        {section === 'help' && <HelpSection run={run} />}
        {section === 'support' && <SupportSection run={run} />}
        {section === 'shortcuts' && <ShortcutsSection />}
        {section === 'learning' && <LearningSection run={run} />}
      </div>
    </ModalShell>
  );
};
