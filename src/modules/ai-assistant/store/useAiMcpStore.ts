import { create } from 'zustand';
import {
  AiConfig,
  AiProviderConfig,
  DEFAULT_AI_CONFIG,
  DocumentMemory,
  DocumentMemorySummary,
  InlineSuggestResponse,
  McpConnectResult,
  McpServerConfig,
  aiMcpService,
  makeDocMemoryId,
} from '../services/aiMcpService';
import { AgentStep, runAgent } from '../services/agentRunner';
import { extractActiveDocumentText } from '@/modules/editor/core/editorRef';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';

export interface AgentTurn {
  id: string;
  userText: string;
  steps: AgentStep[];
  text: string;
  provider: string;
  status: 'running' | 'done' | 'error' | 'aborted';
  error?: string;
}

export interface PendingApproval {
  step: AgentStep;
}

let approvalResolver: ((d: 'allow' | 'deny') => void) | null = null;
let abortController: AbortController | null = null;
const alwaysAllow = new Set<string>();

export type AiPanelTab = 'assistant' | 'providers' | 'mcp';

interface AiMcpStore {
  config: AiConfig;
  configLoaded: boolean;
  /** Looma One está abierto: su IA local se usa automáticamente (salvo que se haya elegido otro proveedor a mano). */
  loomaOneUp: boolean;
  refreshLoomaOne: () => Promise<void>;
  isPanelOpen: boolean;
  activePanelTab: AiPanelTab;
  activeMemory: DocumentMemory | null;
  allMemories: DocumentMemorySummary[];
  mcpConnections: Record<string, McpConnectResult>;
  inlineSuggestion: InlineSuggestResponse | null;
  isSuggesting: boolean;
  isBusy: boolean;
  lastError: string | null;
  sessionTurns: AgentTurn[];
  sessionStartedAt: number;
  pendingApproval: PendingApproval | null;
  inlineHint: string | null;

  setPanelOpen: (open: boolean) => void;
  setActivePanelTab: (tab: AiPanelTab) => void;
  loadConfig: () => Promise<void>;
  saveConfig: (next: AiConfig) => Promise<void>;
  updateProvider: (id: string, patch: Partial<AiProviderConfig>) => Promise<void>;
  setActiveProvider: (id: string) => Promise<void>;
  upsertMcpServer: (server: McpServerConfig) => Promise<void>;
  removeMcpServer: (id: string) => Promise<void>;
  connectMcpServer: (server: McpServerConfig) => Promise<McpConnectResult>;
  syncDocumentMemory: (title: string, filePath?: string | null) => Promise<void>;
  recordDocumentEdit: (
    title: string,
    filePath: string | null | undefined,
    action: string,
    snippet: string
  ) => Promise<void>;
  updateMemoryNotes: (summary: string, styleNotes: string) => Promise<void>;
  requestInlineSuggestion: (params: {
    title: string;
    filePath?: string | null;
    contextBefore: string;
    documentExcerpt: string;
    language: string;
  }) => Promise<void>;
  dismissInlineSuggestion: () => void;
  runAssistant: (prompt: string) => Promise<void>;
  stopAssistant: () => void;
  resolveApproval: (decision: 'allow' | 'deny', always?: boolean) => void;
  clearChat: () => Promise<void>;
  disconnectMcpServer: (id: string) => Promise<void>;
}

export const useAiMcpStore = create<AiMcpStore>((set, get) => ({
  config: DEFAULT_AI_CONFIG,
  configLoaded: false,
  loomaOneUp: false,
  isPanelOpen: false,
  activePanelTab: 'assistant',
  activeMemory: null,
  allMemories: [],
  mcpConnections: {},
  inlineSuggestion: null,
  isSuggesting: false,
  isBusy: false,
  lastError: null,
  sessionTurns: [],
  sessionStartedAt: Math.floor(Date.now() / 1000),
  pendingApproval: null,
  inlineHint: null,

  setPanelOpen: (open) => set({ isPanelOpen: open }),
  setActivePanelTab: (tab) => set({ activePanelTab: tab }),

  refreshLoomaOne: async () => {
    const up = await aiMcpService.loomaOneAvailable();
    if (up !== get().loomaOneUp) set({ loomaOneUp: up });
  },

  loadConfig: async () => {
    void get().refreshLoomaOne();
    try {
      const cfg = await aiMcpService.getConfig();
      const all = await aiMcpService.listDocMemories();
      set({ config: cfg, configLoaded: true, allMemories: all });
    } catch (err) {
      set({
        configLoaded: true,
        lastError: err instanceof Error ? err.message : String(err),
      });
    }
  },

  saveConfig: async (next) => {
    set({ config: next, lastError: null });
    await aiMcpService.saveConfig(next);
  },

  updateProvider: async (id, patch) => {
    const cur = get().config;
    const next: AiConfig = {
      ...cur,
      providers: cur.providers.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    };
    await get().saveConfig(next);
  },

  setActiveProvider: async (id) => {
    const cur = get().config;
    // Elegir a mano otro proveedor apaga el modo automático; elegir Looma One lo vuelve a encender.
    const isOne = cur.providers.find((p) => p.id === id)?.vendor === 'looma-one';
    await get().saveConfig({ ...cur, activeProviderId: id, autoLoomaOne: isOne });
  },

  upsertMcpServer: async (server) => {
    const cur = get().config;
    const exists = cur.mcpServers.some((s) => s.id === server.id);
    const nextServers = exists
      ? cur.mcpServers.map((s) => (s.id === server.id ? server : s))
      : [...cur.mcpServers, server];
    await get().saveConfig({ ...cur, mcpServers: nextServers });
  },

  removeMcpServer: async (id) => {
    const cur = get().config;
    const nextConns = { ...get().mcpConnections };
    delete nextConns[id];
    set({ mcpConnections: nextConns });
    void aiMcpService.disconnectMcpServer(id);
    await get().saveConfig({
      ...cur,
      mcpServers: cur.mcpServers.filter((s) => s.id !== id),
    });
  },

  connectMcpServer: async (server) => {
    set({ isBusy: true, lastError: null });
    try {
      const res = await aiMcpService.connectMcpServer(server);
      set((s) => ({
        isBusy: false,
        mcpConnections: { ...s.mcpConnections, [server.id]: res },
      }));
      return res;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      set({ isBusy: false, lastError: msg });
      throw err;
    }
  },

  syncDocumentMemory: async (title, filePath) => {
    const docId = makeDocMemoryId(title, filePath);
    try {
      const mem = await aiMcpService.loadDocMemory(docId, title, filePath);
      const all = await aiMcpService.listDocMemories();
      set({
        activeMemory: mem,
        allMemories: all,
        inlineSuggestion: null,
        sessionTurns: [],
        sessionStartedAt: Math.floor(Date.now() / 1000),
      });
    } catch {
      // ignore
    }
  },

  recordDocumentEdit: async (title, filePath, action, snippet) => {
    const docId = makeDocMemoryId(title, filePath);
    try {
      const mem = await aiMcpService.recordDocEdit(docId, title, filePath, action, snippet);
      set({ activeMemory: mem });
    } catch {
      // ignore
    }
  },

  updateMemoryNotes: async (summary, styleNotes) => {
    const cur = get().activeMemory;
    if (!cur) return;
    const updated = await aiMcpService.updateDocNotes(cur.docId, summary, styleNotes);
    set({ activeMemory: updated });
  },

  requestInlineSuggestion: async ({ title, filePath, contextBefore, documentExcerpt, language }) => {
    if (!get().config.copilotEnabled) return;
    const docId = makeDocMemoryId(title, filePath);
    set({ isSuggesting: true });
    try {
      const res = await aiMcpService.suggestInline({
        docId,
        title,
        filePath,
        contextBefore,
        documentExcerpt,
        language,
      });
      set({
        inlineSuggestion: res.suggestion.trim() ? res : null,
        inlineHint: res.suggestion.trim() ? null : res.reason || null,
        isSuggesting: false,
      });
    } catch (err) {
      set({
        isSuggesting: false,
        inlineSuggestion: null,
        inlineHint: err instanceof Error ? err.message : String(err),
      });
    }
  },

  dismissInlineSuggestion: () => set({ inlineSuggestion: null }),

  runAssistant: async (prompt) => {
    const q = prompt.trim();
    if (!q || get().isBusy) return;
    const doc = useDocumentStore.getState();
    const title = doc.metadata.title;
    const filePath = doc.metadata.filePath;
    const docId = makeDocMemoryId(title, filePath);
    const turnId = `turn_${Date.now()}`;
    const startHistory = get().sessionStartedAt;
    const history = [
      ...(get().activeMemory?.chatHistory || [])
        .filter((m) => m.timestamp < startHistory && (m.role === 'user' || m.role === 'assistant'))
        .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content })),
      ...get().sessionTurns.flatMap((t) =>
        t.status === 'done'
          ? [
              { role: 'user' as const, content: t.userText },
              { role: 'assistant' as const, content: t.text },
            ]
          : []
      ),
    ];
    const turn: AgentTurn = { id: turnId, userText: q, steps: [], text: '', provider: '', status: 'running' };
    abortController = new AbortController();
    const signal = abortController.signal;
    const patchTurn = (patch: (t: AgentTurn) => AgentTurn) =>
      set((st) => ({ sessionTurns: st.sessionTurns.map((t) => (t.id === turnId ? patch(t) : t)) }));
    set((st) => ({ sessionTurns: [...st.sessionTurns, turn], isBusy: true, lastError: null }));

    try {
      const res = await runAgent({
        prompt: q,
        title,
        filePath,
        docId,
        language: doc.uiLanguage || 'es',
        documentExcerpt: extractActiveDocumentText(),
        history,
        config: get().config,
        mcpConnections: get().mcpConnections,
        hooks: {
          signal,
          onStep: (step) =>
            patchTurn((t) => {
              const exists = t.steps.some((x) => x.id === step.id);
              return { ...t, steps: exists ? t.steps.map((x) => (x.id === step.id ? step : x)) : [...t.steps, step] };
            }),
          onConnected: (conn) => set((st) => ({ mcpConnections: { ...st.mcpConnections, [conn.serverId]: conn } })),
          requestApproval: (step) => {
            const key = `${step.serverName}::${step.toolName}`;
            if (alwaysAllow.has(key) || alwaysAllow.has(`${step.serverName}::*`)) return Promise.resolve('allow');
            return new Promise((resolve) => {
              approvalResolver = resolve;
              set({ pendingApproval: { step } });
            });
          },
        },
      });
      patchTurn((t) => ({
        ...t,
        text: res.text,
        provider: res.provider,
        status: res.aborted ? 'aborted' : 'done',
      }));
      if (!res.aborted && res.text.trim()) {
        const mem = await aiMcpService.appendChat({
          docId,
          title,
          filePath,
          userText: q,
          assistantText: res.text,
          provider: res.provider,
        });
        const all = await aiMcpService.listDocMemories();
        set({ activeMemory: mem, allMemories: all });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      patchTurn((t) => ({ ...t, status: 'error', error: msg }));
      set({ lastError: msg });
    } finally {
      approvalResolver = null;
      abortController = null;
      set({ isBusy: false, pendingApproval: null });
    }
  },

  stopAssistant: () => {
    abortController?.abort();
    if (approvalResolver) {
      approvalResolver('deny');
      approvalResolver = null;
    }
    set({ pendingApproval: null });
  },

  resolveApproval: (decision, always) => {
    const pending = get().pendingApproval;
    if (pending && always && decision === 'allow') {
      alwaysAllow.add(`${pending.step.serverName}::${pending.step.toolName}`);
    }
    approvalResolver?.(decision);
    approvalResolver = null;
    set({ pendingApproval: null });
  },

  clearChat: async () => {
    const cur = get().activeMemory;
    if (cur) await aiMcpService.clearChat(cur.docId);
    const mem = cur ? await aiMcpService.loadDocMemory(cur.docId, cur.title, cur.filePath) : null;
    set({ sessionTurns: [], activeMemory: mem, sessionStartedAt: Math.floor(Date.now() / 1000) + 1 });
  },

  disconnectMcpServer: async (id) => {
    const nextConns = { ...get().mcpConnections };
    delete nextConns[id];
    set({ mcpConnections: nextConns });
    await aiMcpService.disconnectMcpServer(id);
  },
}));
