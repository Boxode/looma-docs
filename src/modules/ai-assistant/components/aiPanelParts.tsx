import React, { useMemo, useState } from 'react';
import { useAiMcpStore, AgentTurn } from '../store/useAiMcpStore';
import { useToastStore } from '@/shared/notifications/useToastStore';
import {
  AiProviderConfig,
  McpServerConfig,
  McpToolInfo,
  MemoryChatMessage,
  aiMcpService,
} from '../services/aiMcpService';
import { AgentStep, formatMcpResult } from '../services/agentRunner';
import { insertTextIntoDocument } from '../services/documentTools';
import { Check, X, Copy, Warning } from '@/shared/icons';

const TOOL_LABELS: Record<string, string> = {
  looma_read_document: 'Leer documento',
  looma_get_selection: 'Leer selección',
  looma_document_stats: 'Estadísticas del documento',
  looma_insert_text: 'Insertar texto',
  looma_replace_selection: 'Reemplazar selección',
  looma_find_replace: 'Buscar y reemplazar',
  looma_insert_heading: 'Insertar título',
  looma_insert_table: 'Insertar tabla',
  looma_format_selection: 'Aplicar formato',
};

function argsSummary(args: Record<string, unknown>): string {
  const entries = Object.entries(args);
  if (entries.length === 0) return '';
  return entries
    .map(([k, v]) => {
      const t = typeof v === 'string' ? v : JSON.stringify(v);
      return `${k}: ${t.length > 60 ? `${t.slice(0, 60)}…` : t}`;
    })
    .join(' · ');
}

const StepRow: React.FC<{ step: AgentStep }> = ({ step }) => {
  const [open, setOpen] = useState(false);
  const label = step.source === 'looma' ? TOOL_LABELS[step.toolName] || step.toolName : step.toolName;
  const color =
    step.status === 'done'
      ? 'text-emerald-500'
      : step.status === 'error' || step.status === 'denied'
      ? 'text-red-500'
      : 'text-[var(--looma-accent)]';
  const icon =
    step.status === 'done' ? '✓' : step.status === 'error' ? '✕' : step.status === 'denied' ? '⊘' : '●';
  return (
    <div className="border border-[var(--looma-hairline)] bg-[var(--looma-surface)]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full px-2 py-1 flex items-center gap-2 text-left cursor-pointer"
      >
        <span className={`font-mono text-[10px] ${color} ${step.status === 'running' ? 'animate-pulse' : ''}`}>{icon}</span>
        <span className="font-mono text-[10px] font-semibold truncate">
          {step.source === 'mcp' ? `${step.serverName} · ` : ''}
          {label}
        </span>
        <span className="text-[9.5px] text-[var(--looma-muted)] truncate flex-1">{argsSummary(step.args)}</span>
      </button>
      {open && (
        <pre className="px-2 pb-1.5 text-[10px] whitespace-pre-wrap max-h-40 overflow-y-auto select-text text-[var(--looma-muted)]">
          {step.result ?? (step.status === 'pending-approval' ? 'Esperando tu autorización…' : 'Ejecutando…')}
        </pre>
      )}
    </div>
  );
};

export const ApprovalCard: React.FC = () => {
  const pending = useAiMcpStore((s) => s.pendingApproval);
  const resolve = useAiMcpStore((s) => s.resolveApproval);
  if (!pending) return null;
  const { step } = pending;
  return (
    <div className="p-2.5 border border-amber-500/60 bg-amber-500/10 space-y-2">
      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-500">
        <Warning className="w-3.5 h-3.5" />
        <span>La IA quiere usar una herramienta de «{step.serverName}»</span>
      </div>
      <div className="font-mono text-[10.5px] font-semibold">{step.toolName}</div>
      <pre className="text-[10px] whitespace-pre-wrap max-h-28 overflow-y-auto select-text bg-[var(--looma-bg)] p-1.5 border border-[var(--looma-hairline)]">
        {JSON.stringify(step.args, null, 2)}
      </pre>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => resolve('allow')}
          className="px-2.5 py-1 bg-[var(--looma-accent)] text-white text-[10.5px] font-semibold cursor-pointer"
        >
          Permitir
        </button>
        <button
          type="button"
          onClick={() => resolve('allow', true)}
          className="px-2 py-1 border border-[var(--looma-accent-border)] text-[var(--looma-accent)] text-[10.5px] cursor-pointer"
        >
          Permitir siempre (esta sesión)
        </button>
        <button
          type="button"
          onClick={() => resolve('deny')}
          className="px-2 py-1 border border-red-500/50 text-red-500 text-[10.5px] cursor-pointer"
        >
          Rechazar
        </button>
      </div>
    </div>
  );
};

const AssistantBubble: React.FC<{ text: string; provider: string; onInserted: (t: string) => void }> = ({
  text,
  provider,
  onInserted,
}) => {
  const { showToast } = useToastStore();
  return (
    <div className="p-2.5 border border-[var(--looma-accent-border)] bg-[var(--looma-bg)] text-[11.5px] leading-relaxed select-text">
      <div className="flex items-center justify-between mb-1">
        <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-[var(--looma-muted)]">{provider}</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(text);
              showToast({ title: 'Copiado', type: 'info' }, 1200);
            }}
            className="text-[var(--looma-muted)] hover:text-[var(--looma-text)] cursor-pointer"
            title="Copiar respuesta"
          >
            <Copy className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (insertTextIntoDocument(text, 'cursor')) onInserted(text);
              else showToast({ title: 'No hay un documento editable activo', type: 'warning' }, 2200);
            }}
            className="font-mono text-[9px] uppercase text-[var(--looma-accent)] hover:underline cursor-pointer"
          >
            + Insertar en documento
          </button>
        </div>
      </div>
      <div className="whitespace-pre-wrap">{text}</div>
    </div>
  );
};

export const ChatTimeline: React.FC<{
  older: MemoryChatMessage[];
  turns: AgentTurn[];
  emptyHint: React.ReactNode;
  onInserted: (t: string) => void;
}> = ({ older, turns, emptyHint, onInserted }) => {
  if (older.length === 0 && turns.length === 0) {
    return (
      <div className="p-3 border border-dashed border-[var(--looma-hairline)] text-[11px] text-[var(--looma-muted)] leading-relaxed">
        {emptyHint}
      </div>
    );
  }
  return (
    <div className="space-y-2">
      {older.length > 0 && (
        <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-[var(--looma-muted)] text-center">
          — conversación anterior de este documento —
        </div>
      )}
      {older.map((msg, idx) =>
        msg.role === 'user' ? (
          <div key={`o${msg.timestamp}_${idx}`} className="p-2.5 border border-[var(--looma-hairline)] bg-[var(--looma-surface)] text-[11.5px] whitespace-pre-wrap select-text">
            {msg.content}
          </div>
        ) : (
          <AssistantBubble key={`o${msg.timestamp}_${idx}`} text={msg.content} provider={msg.provider} onInserted={onInserted} />
        )
      )}
      {turns.map((t) => (
        <div key={t.id} className="space-y-1.5">
          <div className="p-2.5 border border-[var(--looma-hairline)] bg-[var(--looma-surface)] text-[11.5px] whitespace-pre-wrap select-text">
            {t.userText}
          </div>
          {t.steps.map((s) => (
            <StepRow key={s.id} step={s} />
          ))}
          {t.status === 'running' && t.steps.every((s) => s.status !== 'pending-approval') && (
            <div className="px-2 py-1 text-[10.5px] text-[var(--looma-muted)] animate-pulse">Pensando…</div>
          )}
          {t.text && <AssistantBubble text={t.text} provider={t.provider} onInserted={onInserted} />}
          {t.status === 'error' && t.error && (
            <div className="p-2 border border-red-500/40 bg-red-500/10 text-red-500 text-[11px] select-text">{t.error}</div>
          )}
          {t.status === 'aborted' && <div className="px-2 text-[10.5px] text-[var(--looma-muted)]">Detenido.</div>}
        </div>
      ))}
    </div>
  );
};

// ───────────────────────── Ejecutor de herramientas MCP con formulario ─────────────────────────

interface SchemaProp {
  type?: string | string[];
  description?: string;
  enum?: unknown[];
  default?: unknown;
}

export const McpToolRunner: React.FC<{
  server: McpServerConfig;
  tool: McpToolInfo;
  onOutput: (text: string) => void;
}> = ({ server, tool, onOutput }) => {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Record<string, string | boolean>>({});
  const [busy, setBusy] = useState(false);
  const [output, setOutput] = useState<{ text: string; error: boolean } | null>(null);

  const props = useMemo(() => {
    const sch = tool.inputSchema as { properties?: Record<string, SchemaProp>; required?: string[] };
    return {
      entries: Object.entries(sch?.properties || {}) as Array<[string, SchemaProp]>,
      required: new Set(sch?.required || []),
    };
  }, [tool]);

  const typeOf = (p: SchemaProp): string => (Array.isArray(p.type) ? p.type.find((t) => t !== 'null') || 'string' : p.type || 'string');

  const run = async () => {
    const args: Record<string, unknown> = {};
    for (const [key, p] of props.entries) {
      const raw = values[key];
      const t = typeOf(p);
      if (raw === undefined || raw === '') {
        if (props.required.has(key)) {
          setOutput({ text: `Falta el campo obligatorio «${key}».`, error: true });
          return;
        }
        continue;
      }
      if (t === 'boolean') args[key] = Boolean(raw);
      else if (t === 'number' || t === 'integer') {
        const n = Number(raw);
        if (Number.isNaN(n)) {
          setOutput({ text: `«${key}» debe ser un número.`, error: true });
          return;
        }
        args[key] = n;
      } else if (t === 'array' || t === 'object') {
        try {
          args[key] = JSON.parse(String(raw));
        } catch {
          setOutput({ text: `«${key}» debe ser JSON válido.`, error: true });
          return;
        }
      } else args[key] = raw;
    }
    setBusy(true);
    setOutput(null);
    try {
      const res = await aiMcpService.callMcpTool(server, tool.name, args);
      const f = formatMcpResult(res);
      setOutput({ text: f.text, error: f.isError });
      if (!f.isError) onOutput(f.text);
    } catch (err) {
      setOutput({ text: err instanceof Error ? err.message : String(err), error: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-[var(--looma-surface)] border border-[var(--looma-hairline)]">
      <div className="flex items-center justify-between gap-2 px-2 py-1">
        <div className="min-w-0">
          <div className="font-mono text-[10px] font-semibold truncate">{tool.name}</div>
          {tool.description && (
            <div className="text-[9.5px] text-[var(--looma-muted)] line-clamp-2" title={tool.description}>
              {tool.description}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="px-1.5 py-0.5 text-[9.5px] bg-[var(--looma-accent-soft)] text-[var(--looma-accent)] shrink-0 cursor-pointer"
        >
          {open ? 'Cerrar' : props.entries.length ? 'Probar…' : 'Ejecutar'}
        </button>
      </div>
      {open && (
        <div className="px-2 pb-2 space-y-1.5 border-t border-[var(--looma-hairline)] pt-1.5">
          {props.entries.map(([key, p]) => {
            const t = typeOf(p);
            const isReq = props.required.has(key);
            return (
              <label key={key} className="block space-y-0.5">
                <span className="font-mono text-[9.5px]">
                  {key}
                  {isReq && <span className="text-red-500"> *</span>}
                  <span className="text-[var(--looma-muted)]"> · {t}</span>
                </span>
                {p.description && <span className="block text-[9.5px] text-[var(--looma-muted)]">{p.description}</span>}
                {t === 'boolean' ? (
                  <input
                    type="checkbox"
                    checked={Boolean(values[key])}
                    onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.checked }))}
                    className="accent-[#2F6BFF]"
                  />
                ) : p.enum ? (
                  <select
                    value={String(values[key] ?? '')}
                    onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}
                    className="w-full px-1.5 py-1 text-[10.5px] bg-[var(--looma-bg)] border border-[var(--looma-hairline)]"
                  >
                    <option value="">—</option>
                    {p.enum.map((o) => (
                      <option key={String(o)} value={String(o)}>
                        {String(o)}
                      </option>
                    ))}
                  </select>
                ) : t === 'array' || t === 'object' ? (
                  <textarea
                    rows={2}
                    value={String(values[key] ?? '')}
                    onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}
                    placeholder={t === 'array' ? '["a", "b"]' : '{"clave": "valor"}'}
                    className="w-full px-1.5 py-1 text-[10.5px] font-mono bg-[var(--looma-bg)] border border-[var(--looma-hairline)]"
                  />
                ) : (
                  <input
                    type={t === 'number' || t === 'integer' ? 'number' : 'text'}
                    value={String(values[key] ?? '')}
                    onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}
                    className="w-full px-1.5 py-1 text-[10.5px] bg-[var(--looma-bg)] border border-[var(--looma-hairline)]"
                  />
                )}
              </label>
            );
          })}
          <button
            type="button"
            disabled={busy}
            onClick={() => void run()}
            className="px-2.5 py-1 bg-[var(--looma-accent)] text-white text-[10.5px] font-semibold disabled:opacity-50 cursor-pointer"
          >
            {busy ? 'Ejecutando…' : 'Ejecutar herramienta'}
          </button>
          {output && (
            <pre
              className={`text-[10px] whitespace-pre-wrap max-h-40 overflow-y-auto select-text p-1.5 border ${
                output.error ? 'border-red-500/40 bg-red-500/10 text-red-500' : 'border-[var(--looma-hairline)] bg-[var(--looma-bg)]'
              }`}
            >
              {output.text}
            </pre>
          )}
        </div>
      )}
    </div>
  );
};

// ───────────────────────── Prueba de conexión y lista de modelos ─────────────────────────

export const ProviderTools: React.FC<{
  provider: AiProviderConfig;
  onPickModel: (m: string) => void;
}> = ({ provider, onPickModel }) => {
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [models, setModels] = useState<string[] | null>(null);
  const [loadingModels, setLoadingModels] = useState(false);

  const test = async () => {
    setTesting(true);
    setResult(null);
    try {
      const txt = await aiMcpService.testProvider(provider);
      setResult({ ok: true, text: txt });
    } catch (err) {
      setResult({ ok: false, text: err instanceof Error ? err.message : String(err) });
    } finally {
      setTesting(false);
    }
  };

  const loadModels = async () => {
    setLoadingModels(true);
    try {
      setModels(await aiMcpService.listModels(provider));
    } catch (err) {
      setResult({ ok: false, text: err instanceof Error ? err.message : String(err) });
    } finally {
      setLoadingModels(false);
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={testing}
          onClick={() => void test()}
          className="px-2 py-1 border border-[var(--looma-accent-border)] text-[var(--looma-accent)] text-[10px] hover:bg-[var(--looma-accent-soft)] disabled:opacity-50 cursor-pointer"
        >
          {testing ? 'Probando…' : 'Probar conexión'}
        </button>
        <button
          type="button"
          disabled={loadingModels}
          onClick={() => void loadModels()}
          className="px-2 py-1 border border-[var(--looma-hairline)] text-[10px] hover:bg-[var(--looma-surface-hover)] disabled:opacity-50 cursor-pointer"
        >
          {loadingModels ? 'Cargando…' : 'Ver modelos disponibles'}
        </button>
      </div>
      {models && (
        <select
          value={provider.model}
          onChange={(e) => onPickModel(e.target.value)}
          className="w-full px-1.5 py-1 text-[10.5px] bg-[var(--looma-surface)] border border-[var(--looma-hairline)]"
        >
          {!models.includes(provider.model) && <option value={provider.model}>{provider.model} (actual)</option>}
          {models.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      )}
      {result && (
        <div
          className={`px-2 py-1 text-[10.5px] flex items-start gap-1.5 border select-text ${
            result.ok ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-500' : 'border-red-500/40 bg-red-500/10 text-red-500'
          }`}
        >
          {result.ok ? <Check className="w-3 h-3 mt-0.5 shrink-0" /> : <X className="w-3 h-3 mt-0.5 shrink-0" />}
          <span>{result.text}</span>
        </div>
      )}
    </div>
  );
};
