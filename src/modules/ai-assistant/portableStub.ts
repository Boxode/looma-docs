/**
 * Sustituto «vacío» de la IA para la edición portable. El build portable redirige aquí
 * `@/modules/ai-assistant/store/useAiMcpStore`, `AiMcpPanel` y `CopilotGhostText`, de modo que el código real de IA/MCP/claves
 * API ni siquiera entra en el paquete. Todo es inerte: la interfaz nunca lo usa (AI_ENABLED = false).
 */
const inertState = {
  isPanelOpen: false,
  config: { providers: [] as Array<{ id: string; name: string; model: string; vendor: string; apiKey: string }>, mcpServers: [] as unknown[], activeProviderId: '', copilotEnabled: false },
  mcpConnections: {} as Record<string, unknown>,
  setPanelOpen: (_open?: boolean) => undefined,
  setActivePanelTab: (_tab?: string) => undefined,
  loadConfig: async () => undefined,
  syncDocumentMemory: async (..._args: unknown[]) => undefined,
  recordDocumentEdit: async (..._args: unknown[]) => undefined,
};

type InertState = typeof inertState;
export function useAiMcpStore(): InertState {
  return inertState;
}
useAiMcpStore.getState = (): InertState => inertState;

export const AiMcpPanel = () => null;
export const CopilotGhostText = () => null;
