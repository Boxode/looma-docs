import { invoke } from '@tauri-apps/api/core';

export interface AiProviderConfig {
  id: string;
  name: string;
  vendor: 'google' | 'anthropic' | 'openai' | 'grok' | 'custom' | 'looma-one';
  apiKey: string;
  model: string;
  baseUrl: string;
  enabled: boolean;
}

export interface McpServerConfig {
  id: string;
  name: string;
  transport: 'http' | 'stdio';
  url: string;
  command: string;
  args: string[];
  authHeader: string;
  /** Variables de entorno para un servidor stdio (las configuraciones antiguas no la tienen). */
  env?: Record<string, string>;
  enabled: boolean;
}

export interface AiConfig {
  activeProviderId: string;
  /** Con Looma One abierto, la IA usa su motor compartido sin elegirlo. Se apaga al elegir a mano otro proveedor. */
  autoLoomaOne?: boolean;
  copilotEnabled: boolean;
  useMcpInSuggestions: boolean;
  providers: AiProviderConfig[];
  mcpServers: McpServerConfig[];
}

export interface MemoryEditEntry {
  timestamp: number;
  action: string;
  snippet: string;
}

export interface MemoryChatMessage {
  timestamp: number;
  role: 'user' | 'assistant' | 'mcp';
  content: string;
  provider: string;
}

export interface DocumentMemory {
  docId: string;
  title: string;
  filePath?: string | null;
  lastUpdated: number;
  summary: string;
  styleNotes: string;
  editHistory: MemoryEditEntry[];
  chatHistory: MemoryChatMessage[];
  acceptedSuggestions: string[];
}

export interface DocumentMemorySummary {
  docId: string;
  title: string;
  filePath?: string | null;
  lastUpdated: number;
  editCount: number;
  chatCount: number;
}

export interface McpToolInfo {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export interface McpConnectResult {
  serverId: string;
  serverName: string;
  protocolVersion: string;
  tools: McpToolInfo[];
}

export interface AiCompletionResponse {
  text: string;
  provider: string;
  model: string;
  memory: DocumentMemory;
}

export interface InlineSuggestResponse {
  suggestion: string;
  reason: string;
  source: string;
}

export interface ToolDef {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export interface ChatToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
  /** Datos opacos del proveedor que hay que devolver tal cual (p. ej. firma de pensamiento de Gemini). */
  extra?: unknown;
}

export interface ChatMsg {
  role: 'user' | 'assistant' | 'tool';
  content: string;
  toolCalls?: ChatToolCall[];
  toolCallId?: string;
  name?: string;
}

export interface ChatStepResponse {
  text: string;
  toolCalls: ChatToolCall[];
  provider: string;
  model: string;
  stopReason: string;
}

export type LocalModelFit = 'smooth' | 'good' | 'tight' | 'heavy';
export type LocalModelSpeed = 'fast' | 'normal' | 'slow' | 'veryslow';

export interface LocalModelInfo {
  id: string;
  name: string;
  description: string;
  tier: string;
  sizeMb: number;
  minRamGb: number;
  paramsB: number;
  quality: number;
  filename: string;
  downloadUrl: string;
  installed: boolean;
  /** Lo descargó Looma One: Docs lo usa desde la carpeta compartida de la suite. */
  shared: boolean;
  active: boolean;
  recommended: boolean;
  /** Qué tal le irá a este equipo. */
  fit: LocalModelFit;
  speed: LocalModelSpeed;
  needsGb: number;
  estTokensPerS: number;
  /** Ahora mismo hay poca RAM libre para cargarlo. */
  lowRamNow: boolean;
  diskOk: boolean;
  role: '' | 'lighter' | 'stronger';
}

export interface LocalAiProgress {
  stage: string;
  label: string;
  downloadedBytes: number;
  totalBytes: number;
  percent: number;
}

export interface LocalAiStatus {
  systemRamGb: number;
  availableRamGb: number;
  freeDiskGb: number | null;
  os: string;
  catalogSource: 'embedded' | 'online';
  catalogVersion: number;
  catalogUpdated: string;
  /** Looma One está abierto y comparte su IA local. */
  loomaOneAvailable: boolean;
  cpuCores: number;
  safeThreads: number;
  recommendedModelId: string;
  engineInstalled: boolean;
  runningModelId: string | null;
  endpointUrl: string;
  progress: LocalAiProgress | null;
  models: LocalModelInfo[];
}

const isTauri = (): boolean =>
  typeof window !== 'undefined' && Boolean((window as unknown as Record<string, unknown>).__TAURI_INTERNALS__);

const LS_CFG_KEY = 'looma_ai_mcp_config_v1';
const LS_MEM_KEY = 'looma_ai_doc_memory_v1';

export const DEFAULT_AI_CONFIG: AiConfig = {
  activeProviderId: 'google',
  autoLoomaOne: true,
  copilotEnabled: false,
  useMcpInSuggestions: true,
  providers: [
    {
      id: 'google',
      name: 'Google Gemini',
      vendor: 'google',
      apiKey: '',
      model: 'gemini-2.5-flash',
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
      enabled: true,
    },
    {
      id: 'anthropic',
      name: 'Anthropic Claude',
      vendor: 'anthropic',
      apiKey: '',
      model: 'claude-sonnet-4-20250514',
      baseUrl: 'https://api.anthropic.com/v1',
      enabled: true,
    },
    {
      id: 'openai',
      name: 'OpenAI ChatGPT',
      vendor: 'openai',
      apiKey: '',
      model: 'gpt-4o-mini',
      baseUrl: 'https://api.openai.com/v1',
      enabled: true,
    },
    {
      id: 'grok',
      name: 'xAI Grok',
      vendor: 'grok',
      apiKey: '',
      model: 'grok-3-mini',
      baseUrl: 'https://api.x.ai/v1',
      enabled: true,
    },
    {
      id: 'custom',
      name: 'Personalizado / Ollama',
      vendor: 'custom',
      apiKey: '',
      model: 'llama3.2',
      baseUrl: 'http://localhost:11434/v1',
      enabled: false,
    },
  ],
  mcpServers: [],
};

export function makeDocMemoryId(title: string, filePath?: string | null): string {
  if (filePath && filePath.trim()) {
    return filePath.trim().toLowerCase();
  }
  return `doc:${(title || 'Sin título').trim().toLowerCase()}`;
}

function loadLocalMemoryMap(): Record<string, DocumentMemory> {
  try {
    const raw = localStorage.getItem(LS_MEM_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveLocalMemoryMap(map: Record<string, DocumentMemory>) {
  try {
    localStorage.setItem(LS_MEM_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export const aiMcpService = {
  async getConfig(): Promise<AiConfig> {
    if (isTauri()) {
      return await invoke<AiConfig>('ai_get_config');
    }
    try {
      const raw = localStorage.getItem(LS_CFG_KEY);
      return raw ? JSON.parse(raw) : DEFAULT_AI_CONFIG;
    } catch {
      return DEFAULT_AI_CONFIG;
    }
  },

  /** ¿Las claves se guardan cifradas con el llavero del sistema? */
  async secretsProtected(): Promise<boolean> {
    return isTauri() ? await invoke<boolean>('ai_secrets_protected') : true;
  },

  async saveConfig(config: AiConfig): Promise<void> {
    if (isTauri()) {
      await invoke('ai_save_config', { config });
      return;
    }
    localStorage.setItem(LS_CFG_KEY, JSON.stringify(config));
  },

  async loadDocMemory(
    docId: string,
    title: string,
    filePath?: string | null
  ): Promise<DocumentMemory> {
    if (isTauri()) {
      return await invoke<DocumentMemory>('ai_load_doc_memory', {
        docId,
        title,
        filePath: filePath || null,
      });
    }
    const map = loadLocalMemoryMap();
    if (!map[docId]) {
      map[docId] = {
        docId,
        title,
        filePath: filePath || null,
        lastUpdated: Math.floor(Date.now() / 1000),
        summary: '',
        styleNotes: '',
        editHistory: [],
        chatHistory: [],
        acceptedSuggestions: [],
      };
      saveLocalMemoryMap(map);
    }
    return map[docId];
  },

  async recordDocEdit(
    docId: string,
    title: string,
    filePath: string | null | undefined,
    action: string,
    snippet: string
  ): Promise<DocumentMemory> {
    if (isTauri()) {
      return await invoke<DocumentMemory>('ai_record_doc_edit', {
        docId,
        title,
        filePath: filePath || null,
        action,
        snippet,
      });
    }
    const map = loadLocalMemoryMap();
    const mem = await this.loadDocMemory(docId, title, filePath);
    mem.editHistory.push({
      timestamp: Math.floor(Date.now() / 1000),
      action,
      snippet: snippet.slice(0, 180),
    });
    mem.lastUpdated = Math.floor(Date.now() / 1000);
    map[docId] = mem;
    saveLocalMemoryMap(map);
    return mem;
  },

  async updateDocNotes(
    docId: string,
    summary: string,
    styleNotes: string
  ): Promise<DocumentMemory> {
    if (isTauri()) {
      return await invoke<DocumentMemory>('ai_update_doc_notes', {
        docId,
        summary,
        styleNotes,
      });
    }
    const map = loadLocalMemoryMap();
    const mem = map[docId] || (await this.loadDocMemory(docId, docId, null));
    mem.summary = summary;
    mem.styleNotes = styleNotes;
    mem.lastUpdated = Math.floor(Date.now() / 1000);
    map[docId] = mem;
    saveLocalMemoryMap(map);
    return mem;
  },

  async listDocMemories(): Promise<DocumentMemorySummary[]> {
    if (isTauri()) {
      return await invoke<DocumentMemorySummary[]>('ai_list_doc_memories');
    }
    const map = loadLocalMemoryMap();
    return Object.values(map).map((m) => ({
      docId: m.docId,
      title: m.title,
      filePath: m.filePath,
      lastUpdated: m.lastUpdated,
      editCount: m.editHistory.length,
      chatCount: m.chatHistory.length,
    }));
  },

  async connectMcpServer(server: McpServerConfig): Promise<McpConnectResult> {
    if (!isTauri()) {
      throw new Error('Los servidores MCP requieren la aplicación de escritorio Tauri.');
    }
    return await invoke<McpConnectResult>('mcp_connect_server', { server });
  },

  async callMcpTool(
    server: McpServerConfig,
    toolName: string,
    args: Record<string, unknown>
  ): Promise<unknown> {
    if (!isTauri()) {
      throw new Error('La ejecución de herramientas MCP requiere la aplicación de escritorio Tauri.');
    }
    return await invoke<unknown>('mcp_call_tool', {
      server,
      toolName,
      arguments: args,
    });
  },

  async complete(params: {
    docId: string;
    title: string;
    filePath?: string | null;
    prompt: string;
    documentExcerpt: string;
    selectedText?: string;
    mcpContext?: string;
  }): Promise<AiCompletionResponse> {
    if (!isTauri()) {
      throw new Error('Conecta tu API Key desde la aplicación de escritorio Tauri para usar proveedores IA.');
    }
    return await invoke<AiCompletionResponse>('ai_complete', {
      request: {
        docId: params.docId,
        title: params.title,
        filePath: params.filePath || null,
        prompt: params.prompt,
        documentExcerpt: params.documentExcerpt,
        selectedText: params.selectedText || null,
        mcpContext: params.mcpContext || null,
      },
    });
  },

  async suggestInline(params: {
    docId: string;
    title: string;
    filePath?: string | null;
    contextBefore: string;
    documentExcerpt: string;
    language: string;
  }): Promise<InlineSuggestResponse> {
    if (isTauri()) {
      return await invoke<InlineSuggestResponse>('ai_suggest_inline', {
        request: {
          docId: params.docId,
          title: params.title,
          filePath: params.filePath || null,
          contextBefore: params.contextBefore,
          documentExcerpt: params.documentExcerpt,
          language: params.language,
        },
      });
    }
    return {
      suggestion: '',
      reason: 'Las sugerencias con IA requieren la aplicación de escritorio de Looma Docs.',
      source: 'none',
    };
  },

  async chatStep(params: {
    system: string;
    messages: ChatMsg[];
    tools: ToolDef[];
    docId: string;
    title: string;
    filePath?: string | null;
    maxTokens?: number;
  }): Promise<ChatStepResponse> {
    if (!isTauri()) {
      throw new Error('Conecta tu proveedor de IA desde la aplicación de escritorio de Looma Docs.');
    }
    return await invoke<ChatStepResponse>('ai_chat_step', {
      request: {
        system: params.system,
        messages: params.messages,
        tools: params.tools,
        docId: params.docId,
        title: params.title,
        filePath: params.filePath || null,
        maxTokens: params.maxTokens ?? 1600,
      },
    });
  },

  async testProvider(provider: AiProviderConfig): Promise<string> {
    if (!isTauri()) throw new Error('La prueba de conexión requiere la aplicación de escritorio.');
    return await invoke<string>('ai_test_provider', { provider });
  },

  async listModels(provider: AiProviderConfig): Promise<string[]> {
    if (!isTauri()) throw new Error('Listar modelos requiere la aplicación de escritorio.');
    return await invoke<string[]>('ai_list_models', { provider });
  },

  async appendChat(params: {
    docId: string;
    title: string;
    filePath?: string | null;
    userText: string;
    assistantText: string;
    provider: string;
  }): Promise<DocumentMemory> {
    if (isTauri()) {
      return await invoke<DocumentMemory>('ai_append_chat', {
        docId: params.docId,
        title: params.title,
        filePath: params.filePath || null,
        userText: params.userText,
        assistantText: params.assistantText,
        provider: params.provider,
      });
    }
    const map = loadLocalMemoryMap();
    const mem = await this.loadDocMemory(params.docId, params.title, params.filePath);
    const ts = Math.floor(Date.now() / 1000);
    mem.chatHistory.push({ timestamp: ts, role: 'user', content: params.userText, provider: params.provider });
    mem.chatHistory.push({ timestamp: ts, role: 'assistant', content: params.assistantText, provider: params.provider });
    if (mem.chatHistory.length > 30) mem.chatHistory.splice(0, mem.chatHistory.length - 30);
    map[params.docId] = mem;
    saveLocalMemoryMap(map);
    return mem;
  },

  async clearChat(docId: string): Promise<void> {
    if (isTauri()) {
      await invoke('ai_clear_chat', { docId });
      return;
    }
    const map = loadLocalMemoryMap();
    if (map[docId]) {
      map[docId].chatHistory = [];
      saveLocalMemoryMap(map);
    }
  },

  async disconnectMcpServer(serverId: string): Promise<void> {
    if (!isTauri()) return;
    await invoke('mcp_disconnect_server', { serverId });
  },

  /** ¿Looma One está abierto con su motor de IA compartido? */
  async loomaOneAvailable(): Promise<boolean> {
    if (!isTauri()) return false;
    try {
      return await invoke<boolean>('looma_gateway_available');
    } catch {
      return false;
    }
  },

  async getLocalAiStatus(): Promise<LocalAiStatus | null> {
    if (!isTauri()) return null;
    return await invoke<LocalAiStatus>('local_ai_get_status');
  },

  async installAndStartLocalAi(modelId: string): Promise<LocalAiStatus> {
    if (!isTauri()) {
      throw new Error('La IA local integrada requiere la aplicación de escritorio.');
    }
    return await invoke<LocalAiStatus>('local_ai_install_and_start', { modelId });
  },

  /** Pregunta en internet si hay modelos nuevos. Devuelve null sin conexión (se usa el catálogo guardado). */
  async refreshLocalCatalog(): Promise<LocalAiStatus | null> {
    if (!isTauri()) return null;
    try {
      return await invoke<LocalAiStatus>('local_ai_refresh_catalog');
    } catch {
      return null;
    }
  },

  async stopLocalAi(): Promise<LocalAiStatus | null> {
    if (!isTauri()) return null;
    return await invoke<LocalAiStatus>('local_ai_stop');
  },

  async deleteLocalModel(modelId: string): Promise<LocalAiStatus | null> {
    if (!isTauri()) return null;
    return await invoke<LocalAiStatus>('local_ai_delete_model', { modelId });
  },
};
