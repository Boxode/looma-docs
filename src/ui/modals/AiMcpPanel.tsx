import React, { useEffect, useState } from 'react';
import { listen } from '@tauri-apps/api/event';
import { useDocumentStore, useToastStore } from '@/store';
import { useAiMcpStore } from '@/store/useAiMcpStore';
import {
  aiMcpService,
  LocalAiProgress,
  LocalAiStatus,
  McpServerConfig,
} from '@/services/ai/aiMcpService';
import { extractActiveDocumentText } from '@/logic';
import { insertTextIntoDocument } from '@/services/ai/documentTools';
import { ApprovalCard, ChatTimeline, McpToolRunner, ProviderTools } from './aiPanelParts';
import {
  X,
  Check,
  Plus,
  Trash,
  ArrowRight as PaperPlaneRight,
  Sparkle,
  GlobeHemisphereWest as Plug,
  SlidersHorizontal,
} from '@/ui/icons';

function insertIntoActiveDocument(text: string, title: string, filePath?: string | null) {
  const clean = text.trim();
  if (!clean) return;
  if (!insertTextIntoDocument(clean, 'cursor')) {
    useToastStore.getState().showToast({ title: 'No hay un documento editable activo', type: 'warning' }, 2200);
    return;
  }
  void useAiMcpStore
    .getState()
    .recordDocumentEdit(title, filePath, 'IA / MCP Insertado', clean.slice(0, 140));
}

export const AiMcpPanel: React.FC = () => {
  const { metadata } = useDocumentStore();
  const { showToast } = useToastStore();
  const {
    config,
    isPanelOpen,
    activePanelTab,
    activeMemory,
    allMemories,
    mcpConnections,
    isBusy,
    isSuggesting,
    lastError,
    setPanelOpen,
    setActivePanelTab,
    saveConfig,
    updateProvider,
    setActiveProvider,
    upsertMcpServer,
    removeMcpServer,
    connectMcpServer,
    updateMemoryNotes,
    requestInlineSuggestion,
    runAssistant,
    stopAssistant,
    clearChat,
    sessionTurns,
    sessionStartedAt,
    disconnectMcpServer,
  } = useAiMcpStore();

  const [prompt, setPrompt] = useState('');
  const [summaryDraft, setSummaryDraft] = useState('');
  const [styleDraft, setStyleDraft] = useState('');
  const [showMemoriesList, setShowMemoriesList] = useState(false);

  // Nuevo servidor MCP
  const [newMcpName, setNewMcpName] = useState('');
  const [newMcpTransport, setNewMcpTransport] = useState<'http' | 'stdio'>('http');
  const [newMcpUrl, setNewMcpUrl] = useState('');
  const [newMcpCmd, setNewMcpCmd] = useState('');
  const [newMcpArgs, setNewMcpArgs] = useState('');
  const [newMcpAuth, setNewMcpAuth] = useState('');
  const [lastMcpOutput, setLastMcpOutput] = useState<string>('');
  const [localStatus, setLocalStatus] = useState<LocalAiStatus | null>(null);
  const [localProgress, setLocalProgress] = useState<LocalAiProgress | null>(null);
  const [localBusyModel, setLocalBusyModel] = useState<string | null>(null);

  useEffect(() => {
    if (activeMemory) {
      setSummaryDraft(activeMemory.summary || '');
      setStyleDraft(activeMemory.styleNotes || '');
    }
  }, [activeMemory?.docId]);

  useEffect(() => {
    if (!isPanelOpen) return;
    void aiMcpService.getLocalAiStatus().then((st) => {
      if (st) {
        setLocalStatus(st);
        setLocalProgress(st.progress);
      }
    });
    let unlisten: (() => void) | null = null;
    void listen<LocalAiProgress | null>('local-ai-progress', (ev) => {
      setLocalProgress(ev.payload);
    })
      .then((fn) => {
        unlisten = fn;
      })
      .catch(() => {});
    return () => {
      if (unlisten) unlisten();
    };
  }, [isPanelOpen, activePanelTab]);

  const handleStartLocalModel = async (modelId: string) => {
    setLocalBusyModel(modelId);
    try {
      const st = await aiMcpService.installAndStartLocalAi(modelId);
      setLocalStatus(st);
      setLocalProgress(null);
      await useAiMcpStore.getState().loadConfig();
      showToast(
        {
          title: 'Looma IA Integrada lista',
          description: 'Modelo local activo en modo ligero (sin trabar el sistema).',
          type: 'success',
        },
        3200
      );
    } catch (err) {
      setLocalProgress(null);
      showToast(
        {
          title: 'No se pudo iniciar la IA local',
          description: err instanceof Error ? err.message : String(err),
          type: 'error',
        },
        4200
      );
    } finally {
      setLocalBusyModel(null);
    }
  };

  const handleStopLocalModel = async () => {
    const st = await aiMcpService.stopLocalAi();
    if (st) setLocalStatus(st);
    showToast({ title: 'IA local detenida (RAM liberada)', type: 'info' }, 2200);
  };

  const handleDeleteLocalModel = async (modelId: string) => {
    const st = await aiMcpService.deleteLocalModel(modelId);
    if (st) setLocalStatus(st);
    showToast({ title: 'Modelo local eliminado del disco', type: 'info' }, 2200);
  };

  if (!isPanelOpen) return null;

  const activeProvider =
    config.providers.find((p) => p.id === config.activeProviderId) || config.providers[0];

  const handleSendPrompt = async (customPrompt?: string) => {
    const q = (customPrompt ?? prompt).trim();
    if (!q || isBusy) return;
    setPrompt('');
    await runAssistant(q);
  };

  const handleTriggerCopilot = () => {
    if (useDocumentStore.getState().editorViewMode !== 'canvas') {
      showToast({ title: 'Sugerencias en gris', description: 'Pulsa «Editar contenido» para usarlas.', type: 'info' }, 2800);
      return;
    }
    window.dispatchEvent(new CustomEvent('looma:copilot-trigger'));
  };

  const handleAddMcp = async () => {
    if (!newMcpName.trim()) return;
    if (newMcpTransport === 'http' && !newMcpUrl.trim()) return;
    if (newMcpTransport === 'stdio' && !newMcpCmd.trim()) return;
    const server: McpServerConfig = {
      id: `mcp_${Date.now()}`,
      name: newMcpName.trim(),
      transport: newMcpTransport,
      url: newMcpUrl.trim(),
      command: newMcpCmd.trim(),
      args: newMcpArgs
        .split(/\s+/)
        .map((a) => a.trim())
        .filter(Boolean),
      authHeader: newMcpAuth.trim(),
      enabled: true,
    };
    await upsertMcpServer(server);
    setNewMcpName('');
    setNewMcpUrl('');
    setNewMcpCmd('');
    setNewMcpArgs('');
    setNewMcpAuth('');
    showToast({ title: `MCP «${server.name}» guardado`, type: 'success' }, 2200);
  };

  const handleConnectMcp = async (srv: McpServerConfig) => {
    try {
      const res = await connectMcpServer(srv);
      showToast(
        {
          title: `MCP conectado: ${res.serverName}`,
          description: `${res.tools.length} herramienta(s) descubiertas (protocolo ${res.protocolVersion}).`,
          type: 'success',
        },
        3000
      );
    } catch (err) {
      showToast(
        {
          title: `No se pudo conectar a ${srv.name}`,
          description: err instanceof Error ? err.message : String(err),
          type: 'error',
        },
        3800
      );
    }
  };

  return (
    <aside
      editor-component="menu"
      data-tour="ai-panel"
      className="w-[376px] shrink-0 h-full border-l border-[var(--looma-hairline)] bg-[var(--looma-chrome)] text-[var(--looma-text)] flex flex-col z-20 select-none"
    >
      {/* Cabecera */}
      <div className="h-10 px-3 border-b border-[var(--looma-hairline)] flex items-center justify-between bg-[var(--looma-rail)]">
        <div className="flex items-center gap-2">
          <Sparkle weight="duotone" className="w-4 h-4 text-[var(--looma-accent)]" />
          <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] font-semibold">
            Looma AI · MCP
          </span>
        </div>
        <button
          type="button"
          onClick={() => setPanelOpen(false)}
          className="p-1 hover:bg-[var(--looma-surface-hover)] cursor-pointer"
          title="Cerrar panel IA & MCP"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Pestañas internas */}
      <div className="grid grid-cols-3 border-b border-[var(--looma-hairline)] text-[10.5px] font-mono uppercase tracking-[0.06em]">
        {(
          [
            ['assistant', 'Asistente', Sparkle],
            ['providers', 'Modelos IA', SlidersHorizontal],
            ['mcp', 'MCPs', Plug],
          ] as const
        ).map(([id, label, Icon]) => {
          const active = activePanelTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActivePanelTab(id)}
              className={`h-8 flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                active
                  ? 'border-[var(--looma-accent)] text-[var(--looma-accent)] bg-[var(--looma-accent-soft)] font-semibold'
                  : 'border-transparent text-[var(--looma-muted)] hover:text-[var(--looma-text)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Contenido por pestaña */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3 text-xs">
        {lastError && (
          <div className="p-2 border border-red-500/40 bg-red-500/10 text-red-500 text-[11px]">
            {lastError}
          </div>
        )}

        {/* TAB 1: ASISTENTE & MEMORIA PERSISTENTE POR DOCUMENTO */}
        {activePanelTab === 'assistant' && (
          <>
            {/* Tarjeta de memoria persistente del documento activo */}
            <div className="p-2.5 border border-[var(--looma-hairline)] bg-[var(--looma-bg)] space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[var(--looma-accent)]">
                  Memoria del documento activo
                </span>
                <button
                  type="button"
                  onClick={() => setShowMemoriesList((v) => !v)}
                  className="font-mono text-[9px] uppercase text-[var(--looma-muted)] hover:text-[var(--looma-text)] cursor-pointer"
                >
                  {allMemories.length} doc(s) recordados
                </button>
              </div>
              <div className="text-[11.5px] font-semibold truncate">{metadata.title}</div>
              <div className="text-[10px] text-[var(--looma-muted)] flex items-center gap-3">
                <span>Ediciones recordadas: {activeMemory?.editHistory.length ?? 0}</span>
                <span>Proveedor: {activeProvider?.name}</span>
              </div>

              {showMemoriesList && allMemories.length > 0 && (
                <div className="pt-1.5 border-t border-[var(--looma-hairline)] space-y-1 max-h-28 overflow-y-auto">
                  {allMemories.map((m) => (
                    <div
                      key={m.docId}
                      className="text-[10px] flex items-center justify-between px-1.5 py-1 bg-[var(--looma-surface)] border border-[var(--looma-hairline)]"
                    >
                      <span className="truncate font-medium">{m.title}</span>
                      <span className="font-mono text-[9px] text-[var(--looma-muted)] shrink-0 ml-2">
                        {m.editCount} ed. · {m.chatCount} msg
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-1.5 pt-1">
                <input
                  type="text"
                  value={summaryDraft}
                  onChange={(e) => setSummaryDraft(e.target.value)}
                  onBlur={() => void updateMemoryNotes(summaryDraft, styleDraft)}
                  placeholder="Contexto / objetivo del documento (recordado siempre)..."
                  className="w-full px-2 py-1 text-[11px] bg-[var(--looma-surface)] border border-[var(--looma-hairline)] text-[var(--looma-text)]"
                />
                <input
                  type="text"
                  value={styleDraft}
                  onChange={(e) => setStyleDraft(e.target.value)}
                  onBlur={() => void updateMemoryNotes(summaryDraft, styleDraft)}
                  placeholder="Tono / estilo (ej. ejecutivo, técnico, formal)..."
                  className="w-full px-2 py-1 text-[11px] bg-[var(--looma-surface)] border border-[var(--looma-hairline)] text-[var(--looma-text)]"
                />
              </div>
            </div>

            {/* Acciones rápidas estilo Copilot */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={isSuggesting}
                onClick={handleTriggerCopilot}
                className="px-2 py-1.5 border border-[var(--looma-accent-border)] bg-[var(--looma-accent-soft)] text-[var(--looma-accent)] font-medium text-[10.5px] hover:brightness-110 cursor-pointer"
              >
                {isSuggesting ? 'Pensando...' : '✦ Sugerir ahora (Alt+Espacio)'}
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() =>
                  void handleSendPrompt(
                    'Analiza la coherencia y redacción de este documento y sugiere mejoras concretas manteniendo su estructura.'
                  )
                }
                className="px-2 py-1.5 border border-[var(--looma-hairline)] bg-[var(--looma-surface)] hover:bg-[var(--looma-surface-hover)] text-[10.5px] cursor-pointer"
              >
                Mejorar coherencia
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() =>
                  void handleSendPrompt(
                    'Continúa redactando el siguiente párrafo de forma natural, coherente con el documento y su memoria previa.'
                  )
                }
                className="px-2 py-1.5 border border-[var(--looma-hairline)] bg-[var(--looma-surface)] hover:bg-[var(--looma-surface-hover)] text-[10.5px] cursor-pointer"
              >
                Continuar texto
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() =>
                  void handleSendPrompt('Resume los puntos clave de este documento en viñetas concisas.')
                }
                className="px-2 py-1.5 border border-[var(--looma-hairline)] bg-[var(--looma-surface)] hover:bg-[var(--looma-surface-hover)] text-[10.5px] cursor-pointer"
              >
                Resumir documento
              </button>
            </div>

            <ApprovalCard />

            {/* Conversación: lo anterior (memoria persistente) + la sesión actual con sus pasos de herramientas */}
            <ChatTimeline
              older={(activeMemory?.chatHistory || []).filter((m) => m.timestamp < sessionStartedAt)}
              turns={sessionTurns}
              onInserted={(t) =>
                void useAiMcpStore.getState().recordDocumentEdit(metadata.title, metadata.filePath, 'IA Insertado', t.slice(0, 140))
              }
              emptyHint={
                <>
                  Pídele a la IA que <strong>lea, redacte, corrija o dé formato</strong> a «{metadata.title}». Puede
                  escribir directamente en el documento y usar las herramientas de tus servidores MCP. Todo se recuerda
                  por separado para cada documento.
                </>
              }
            />
          </>
        )}

        {/* TAB 2: PROVEEDORES IA (Looma IA Local Integrada + Google, Anthropic, OpenAI, Grok, Ollama) */}
        {activePanelTab === 'providers' && (
          <div className="space-y-3">
            {/* Tarjeta de IA Local Integrada (1 clic, sin Ollama, sin trabar PCs modestas) */}
            {localStatus && (
              <div className="p-2.5 border border-[var(--looma-accent-border)] bg-[var(--looma-bg)] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[var(--looma-accent)] font-semibold">
                    IA Local Integrada (sin Ollama)
                  </span>
                  {localStatus.runningModelId ? (
                    <button
                      type="button"
                      onClick={() => void handleStopLocalModel()}
                      className="px-2 py-0.5 text-[9.5px] border border-red-500/40 text-red-500 hover:bg-red-500/10 cursor-pointer"
                    >
                      Detener (liberar RAM)
                    </button>
                  ) : (
                    <span className="font-mono text-[9px] text-[var(--looma-muted)]">
                      {localStatus.systemRamGb} GB RAM · {localStatus.safeThreads} hilos seguros
                    </span>
                  )}
                </div>

                {localProgress && (
                  <div className="p-2 bg-[var(--looma-surface)] border border-[var(--looma-hairline)] space-y-1">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="truncate">{localProgress.label}</span>
                      <span className="font-mono font-semibold text-[var(--looma-accent)]">
                        {localProgress.percent}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-[var(--looma-hairline)] overflow-hidden">
                      <div
                        className="h-full bg-[var(--looma-accent)] transition-all duration-200"
                        style={{ width: `${Math.max(4, localProgress.percent)}%` }}
                      />
                    </div>
                    {localProgress.totalBytes > 0 && (
                      <div className="font-mono text-[9px] text-[var(--looma-muted)]">
                        {(localProgress.downloadedBytes / 1048576).toFixed(1)} MB /{' '}
                        {(localProgress.totalBytes / 1048576).toFixed(1)} MB
                      </div>
                    )}
                  </div>
                )}

                <div className="space-y-1.5">
                  {localStatus.models.map((m) => (
                    <div
                      key={m.id}
                      className={`p-2 border text-[10.5px] space-y-1 ${
                        m.active
                          ? 'border-emerald-500/60 bg-emerald-500/10'
                          : 'border-[var(--looma-hairline)] bg-[var(--looma-surface)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-semibold flex items-center gap-1.5 min-w-0">
                          <span className="truncate">{m.name}</span>
                          {m.recommended && (
                            <span className="px-1 py-0.2 bg-[var(--looma-accent-soft)] text-[var(--looma-accent)] font-mono text-[8.5px] uppercase shrink-0">
                              Recomendado
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-[9px] text-[var(--looma-muted)] shrink-0">
                          {(m.sizeMb / 1024).toFixed(1)} GB
                        </span>
                      </div>
                      <div className="text-[9.5px] text-[var(--looma-muted)] leading-snug">
                        {m.description}
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <span className="font-mono text-[9px] text-[var(--looma-muted)]">
                          Mín. {m.minRamGb} GB RAM · {m.active ? '● Activo' : m.installed ? 'Instalado' : 'En nube'}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={Boolean(localBusyModel) || m.active}
                            onClick={() => void handleStartLocalModel(m.id)}
                            className="px-2 py-0.5 text-[9.5px] bg-[var(--looma-accent)] text-white disabled:opacity-45 cursor-pointer"
                          >
                            {m.active
                              ? 'En uso'
                              : localBusyModel === m.id
                              ? 'Preparando...'
                              : m.installed
                              ? 'Activar'
                              : 'Instalar y activar'}
                          </button>
                          {m.installed && (
                            <button
                              type="button"
                              disabled={Boolean(localBusyModel)}
                              onClick={() => void handleDeleteLocalModel(m.id)}
                              className="p-1 text-red-500 hover:bg-red-500/10 cursor-pointer"
                              title="Eliminar modelo descargado"
                            >
                              <Trash className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="p-2.5 border border-[var(--looma-hairline)] bg-[var(--looma-bg)] flex items-center justify-between">
              <div>
                <div className="text-[11.5px] font-semibold">Sugerencias tipo Copilot</div>
                <div className="text-[10px] text-[var(--looma-muted)]">
                  Texto gris mientras escribes: <kbd>Tab</kbd> acepta, <kbd>Esc</kbd> descarta, <kbd>Ctrl+→</kbd> acepta una palabra
                </div>
              </div>
              <input
                type="checkbox"
                checked={config.copilotEnabled}
                onChange={(e) =>
                  void saveConfig({ ...config, copilotEnabled: e.target.checked })
                }
                className="w-4 h-4 accent-[#2F6BFF] cursor-pointer"
              />
            </div>

            {config.providers.map((prov) => {
              const isActive = config.activeProviderId === prov.id;
              return (
                <div
                  key={prov.id}
                  className={`p-2.5 border space-y-2 ${
                    isActive
                      ? 'border-[var(--looma-accent)] bg-[var(--looma-accent-soft)]'
                      : 'border-[var(--looma-hairline)] bg-[var(--looma-bg)]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => void setActiveProvider(prov.id)}
                      className="flex items-center gap-2 font-semibold text-[11.5px] cursor-pointer"
                    >
                      <span
                        className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                          isActive
                            ? 'border-[var(--looma-accent)] bg-[var(--looma-accent)] text-white'
                            : 'border-[var(--looma-muted)]'
                        }`}
                      >
                        {isActive && <Check className="w-2.5 h-2.5" />}
                      </span>
                      <span>{prov.name}</span>
                    </button>
                    <span className="font-mono text-[9px] uppercase text-[var(--looma-muted)]">
                      {prov.vendor}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <input
                      type="password"
                      value={prov.apiKey}
                      onChange={(e) => void updateProvider(prov.id, { apiKey: e.target.value })}
                      placeholder={
                        prov.vendor === 'custom'
                          ? 'API Key (opcional para Ollama local)'
                          : `API Key de ${prov.name}...`
                      }
                      className="w-full px-2 py-1 text-[11px] bg-[var(--looma-surface)] border border-[var(--looma-hairline)] text-[var(--looma-text)]"
                    />
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        type="text"
                        value={prov.model}
                        onChange={(e) => void updateProvider(prov.id, { model: e.target.value })}
                        placeholder="Modelo"
                        className="px-2 py-1 text-[10.5px] bg-[var(--looma-surface)] border border-[var(--looma-hairline)] text-[var(--looma-text)]"
                      />
                      <input
                        type="text"
                        value={prov.baseUrl}
                        onChange={(e) => void updateProvider(prov.id, { baseUrl: e.target.value })}
                        placeholder="URL base"
                        className="px-2 py-1 text-[10.5px] bg-[var(--looma-surface)] border border-[var(--looma-hairline)] text-[var(--looma-text)]"
                      />
                    </div>
                    <ProviderTools provider={prov} onPickModel={(m) => void updateProvider(prov.id, { model: m })} />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 3: SERVIDORES MCP (HTTP/SSE y stdio local) */}
        {activePanelTab === 'mcp' && (
          <div className="space-y-3">
            <div className="p-2.5 border border-[var(--looma-hairline)] bg-[var(--looma-bg)] space-y-2">
              <div className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[var(--looma-accent)]">
                Conectar nuevo servidor MCP (JSON-RPC 2.0)
              </div>
              <input
                type="text"
                value={newMcpName}
                onChange={(e) => setNewMcpName(e.target.value)}
                placeholder="Nombre (ej. Google Drive, Notion, Local FS)..."
                className="w-full px-2 py-1 text-[11px] bg-[var(--looma-surface)] border border-[var(--looma-hairline)]"
              />
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setNewMcpTransport('http')}
                  className={`py-1 text-[10.5px] border cursor-pointer ${
                    newMcpTransport === 'http'
                      ? 'border-[var(--looma-accent)] text-[var(--looma-accent)] bg-[var(--looma-accent-soft)]'
                      : 'border-[var(--looma-hairline)]'
                  }`}
                >
                  HTTP / SSE remoto
                </button>
                <button
                  type="button"
                  onClick={() => setNewMcpTransport('stdio')}
                  className={`py-1 text-[10.5px] border cursor-pointer ${
                    newMcpTransport === 'stdio'
                      ? 'border-[var(--looma-accent)] text-[var(--looma-accent)] bg-[var(--looma-accent-soft)]'
                      : 'border-[var(--looma-hairline)]'
                  }`}
                >
                  stdio local (npx/uvx)
                </button>
              </div>
              {newMcpTransport === 'http' ? (
                <>
                  <input
                    type="text"
                    value={newMcpUrl}
                    onChange={(e) => setNewMcpUrl(e.target.value)}
                    placeholder="https://servidor-mcp.ejemplo.com/mcp"
                    className="w-full px-2 py-1 text-[11px] bg-[var(--looma-surface)] border border-[var(--looma-hairline)]"
                  />
                  <input
                    type="password"
                    value={newMcpAuth}
                    onChange={(e) => setNewMcpAuth(e.target.value)}
                    placeholder="Token Bearer o Header: Valor (opcional)"
                    className="w-full px-2 py-1 text-[11px] bg-[var(--looma-surface)] border border-[var(--looma-hairline)]"
                  />
                </>
              ) : (
                <>
                  <input
                    type="text"
                    value={newMcpCmd}
                    onChange={(e) => setNewMcpCmd(e.target.value)}
                    placeholder="Comando (ej. npx, uvx, node, python)"
                    className="w-full px-2 py-1 text-[11px] bg-[var(--looma-surface)] border border-[var(--looma-hairline)]"
                  />
                  <input
                    type="text"
                    value={newMcpArgs}
                    onChange={(e) => setNewMcpArgs(e.target.value)}
                    placeholder="Argumentos separados por espacio"
                    className="w-full px-2 py-1 text-[11px] bg-[var(--looma-surface)] border border-[var(--looma-hairline)]"
                  />
                </>
              )}
              <button
                type="button"
                onClick={() => void handleAddMcp()}
                className="w-full py-1.5 bg-[var(--looma-accent)] text-white font-semibold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Agregar servidor MCP</span>
              </button>
            </div>

            {/* Lista de servidores MCP registrados */}
            {config.mcpServers.length === 0 ? (
              <div className="p-3 border border-dashed border-[var(--looma-hairline)] text-[11px] text-[var(--looma-muted)]">
                Aún no hay servidores MCP configurados. Puedes agregar cualquier servidor MCP
                compatible (Google, Anthropic, OpenAI, Grok o herramientas locales por `stdio`).
              </div>
            ) : (
              config.mcpServers.map((srv) => {
                const conn = mcpConnections[srv.id];
                return (
                  <div
                    key={srv.id}
                    className="p-2.5 border border-[var(--looma-hairline)] bg-[var(--looma-bg)] space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-semibold text-[11.5px]">{srv.name}</div>
                        <div className="font-mono text-[9.5px] text-[var(--looma-muted)] truncate max-w-[200px]">
                          {srv.transport === 'http'
                            ? srv.url
                            : `${srv.command} ${srv.args.join(' ')}`}
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleConnectMcp(srv)}
                          className="px-2 py-1 border border-[var(--looma-accent-border)] text-[var(--looma-accent)] text-[10px] hover:bg-[var(--looma-accent-soft)] cursor-pointer"
                        >
                          {conn ? 'Reconectar' : 'Conectar'}
                        </button>
                        {conn && (
                          <button
                            type="button"
                            onClick={() => void disconnectMcpServer(srv.id)}
                            className="px-2 py-1 border border-[var(--looma-hairline)] text-[10px] hover:bg-[var(--looma-surface-hover)] cursor-pointer"
                          >
                            Desconectar
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void removeMcpServer(srv.id)}
                          className="p-1 text-red-500 hover:bg-red-500/10 cursor-pointer"
                          title="Eliminar servidor MCP"
                        >
                          <Trash className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {conn && (
                      <div className="pt-1.5 border-t border-[var(--looma-hairline)] space-y-1">
                        <div className="font-mono text-[9px] uppercase text-emerald-500">
                          Conectado · {conn.tools.length} herramienta(s)
                        </div>
                        {conn.tools.map((tool) => (
                          <McpToolRunner key={tool.name} server={srv} tool={tool} onOutput={(t) => setLastMcpOutput(t.slice(0, 1800))} />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {lastMcpOutput && (
              <div className="p-2 border border-[var(--looma-hairline)] bg-[var(--looma-surface)] space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[9px] uppercase text-[var(--looma-muted)]">
                    Última salida MCP
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      insertIntoActiveDocument(lastMcpOutput, metadata.title, metadata.filePath)
                    }
                    className="font-mono text-[9px] uppercase text-[var(--looma-accent)] cursor-pointer"
                  >
                    + Insertar
                  </button>
                </div>
                <pre className="text-[10px] whitespace-pre-wrap max-h-32 overflow-y-auto select-text">
                  {lastMcpOutput}
                </pre>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Entrada de chat en pestaña Asistente */}
      {activePanelTab === 'assistant' && (
        <div className="p-2.5 border-t border-[var(--looma-hairline)] bg-[var(--looma-rail)] space-y-1.5">
          <div className="flex items-end gap-1.5">
            <textarea
              rows={2}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSendPrompt();
                }
              }}
              placeholder="Pide a tu IA: redactar, corregir, resumir, dar formato, usar un MCP…  (Enter envía · Mayús+Enter nueva línea)"
              className="flex-1 resize-none px-2.5 py-1.5 text-[11.5px] bg-[var(--looma-surface)] border border-[var(--looma-hairline)] text-[var(--looma-text)] select-text"
            />
            {isBusy ? (
              <button
                type="button"
                onClick={stopAssistant}
                className="h-8 px-2.5 border border-red-500/50 text-red-500 text-[10.5px] font-semibold cursor-pointer"
                title="Detener"
              >
                Detener
              </button>
            ) : (
              <button
                type="button"
                disabled={!prompt.trim()}
                onClick={() => void handleSendPrompt()}
                className="h-8 px-2.5 bg-[var(--looma-accent)] text-white disabled:opacity-40 cursor-pointer"
                title="Enviar"
              >
                <PaperPlaneRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          {(sessionTurns.length > 0 || (activeMemory?.chatHistory.length ?? 0) > 0) && !isBusy && (
            <button
              type="button"
              onClick={() => void clearChat()}
              className="font-mono text-[9px] uppercase text-[var(--looma-muted)] hover:text-[var(--looma-text)] cursor-pointer"
            >
              Borrar conversación de este documento
            </button>
          )}
        </div>
      )}
    </aside>
  );
};
