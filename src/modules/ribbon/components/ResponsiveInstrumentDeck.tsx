import React, {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useCallback,
} from 'react';
import { createPortal } from 'react-dom';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { CaretDown } from '@/shared/icons';

interface GroupRegistration {
  id: string;
  expandedWidth: number;
  collapsedWidth: number;
  /** Mayor número = se colapsa primero (igual que ReduceOrder en Microsoft Word) */
  priority: number;
  order: number;
}

interface ResponsiveDeckContextValue {
  deckWidth: number;
  collapsedIds: Set<string>;
  openFlyoutId: string | null;
  setOpenFlyoutId: (id: string | null) => void;
  registerGroup: (reg: Omit<GroupRegistration, 'order'>) => void;
  unregisterGroup: (id: string) => void;
}

const ResponsiveDeckContext = createContext<ResponsiveDeckContextValue | null>(null);

interface ResponsiveInstrumentDeckProps {
  children: React.ReactNode;
  className?: string;
  activeTabKey: string;
}

/**
 * Motor de escalado responsivo estilo Microsoft Word Ribbon (Priority-Based Collapse):
 * Mide el ancho disponible con ResizeObserver y colapsa progresivamente los grupos
 * menos prioritarios en botones lanzadores con panel desplegable, sin recortar herramientas.
 */
export const ResponsiveInstrumentDeck: React.FC<ResponsiveInstrumentDeckProps> = ({
  children,
  className = '',
  activeTabKey,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [deckWidth, setDeckWidth] = useState<number>(1440);
  const [groups, setGroups] = useState<GroupRegistration[]>([]);
  const [openFlyoutId, setOpenFlyoutId] = useState<string | null>(null);
  const orderCounterRef = useRef(0);

  // Cerrar flyout al cambiar de pestaña
  useEffect(() => {
    setOpenFlyoutId(null);
  }, [activeTabKey]);

  // Medir ancho real del contenedor en vivo
  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateWidth = () => {
      setDeckWidth(el.clientWidth);
    };

    updateWidth();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver((entries) => {
        for (const entry of entries) {
          setDeckWidth(Math.floor(entry.contentRect.width));
        }
      });
      ro.observe(el);
      return () => ro.disconnect();
    }

    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  // Cerrar flyout con Escape o clic fuera
  useEffect(() => {
    if (!openFlyoutId) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenFlyoutId(null);
    };
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        !target.closest('[data-looma-group-flyout]') &&
        !target.closest('[data-looma-group-trigger]')
      ) {
        setOpenFlyoutId(null);
      }
    };
    window.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleOutside);
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleOutside);
    };
  }, [openFlyoutId]);

  const registerGroup = useCallback((reg: Omit<GroupRegistration, 'order'>) => {
    setGroups((prev) => {
      const existing = prev.find((g) => g.id === reg.id);
      if (existing) {
        if (
          existing.expandedWidth === reg.expandedWidth &&
          existing.collapsedWidth === reg.collapsedWidth &&
          existing.priority === reg.priority
        ) {
          return prev;
        }
        return prev.map((g) => (g.id === reg.id ? { ...g, ...reg } : g));
      }
      orderCounterRef.current += 1;
      return [...prev, { ...reg, order: orderCounterRef.current }];
    });
  }, []);

  const unregisterGroup = useCallback((id: string) => {
    setGroups((prev) => prev.filter((g) => g.id !== id));
  }, []);

  // Algoritmo de colapso progresivo por prioridad (ReduceOrder)
  const collapsedIds = useMemo(() => {
    const collapsed = new Set<string>();
    if (groups.length === 0) return collapsed;

    const available = Math.max(240, deckWidth - 20);
    let currentTotal = groups.reduce((acc, g) => acc + g.expandedWidth, 0);

    if (currentTotal <= available) {
      return collapsed;
    }

    // Ordenar candidatos a colapsar: mayor priority primero; en empate, el más a la derecha primero
    const candidates = [...groups].sort((a, b) => {
      if (b.priority !== a.priority) return b.priority - a.priority;
      return b.order - a.order;
    });

    for (const candidate of candidates) {
      if (currentTotal <= available) break;
      collapsed.add(candidate.id);
      currentTotal -= candidate.expandedWidth - candidate.collapsedWidth;
    }

    return collapsed;
  }, [groups, deckWidth]);

  const ctxValue = useMemo<ResponsiveDeckContextValue>(
    () => ({
      deckWidth,
      collapsedIds,
      openFlyoutId,
      setOpenFlyoutId,
      registerGroup,
      unregisterGroup,
    }),
    [deckWidth, collapsedIds, openFlyoutId, registerGroup, unregisterGroup]
  );

  return (
    <ResponsiveDeckContext.Provider value={ctxValue}>
      <div ref={containerRef} className={className}>
        {children}
      </div>
    </ResponsiveDeckContext.Provider>
  );
};

interface InstrumentGroupProps {
  id: string;
  label: string;
  icon: React.ElementType;
  /** Ancho aproximado expandido en px para el algoritmo de colapso */
  expandedWidth: number;
  /** Mayor número = colapsa antes al reducir la ventana (ej: 5 colapsa antes que 1) */
  priority: number;
  children: React.ReactNode;
}

const COLLAPSED_LAUNCHER_WIDTH = 74;

/**
 * Sección de herramientas con colapso automático estilo Microsoft Word:
 * - Expandida cuando hay espacio suficiente.
 * - Colapsada en botón lanzador arquitectónico (Icono + Nombre + ▾) con flyout vivo cuando se reduce la pantalla.
 */
export const InstrumentGroup: React.FC<InstrumentGroupProps> = ({
  id,
  label,
  icon: Icon,
  expandedWidth,
  priority,
  children,
}) => {
  const ctx = useContext(ResponsiveDeckContext);
  const { appTheme } = useDocumentStore();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const flyoutRef = useRef<HTMLDivElement>(null);
  const [flyoutPos, setFlyoutPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });

  useEffect(() => {
    if (!ctx) return;
    ctx.registerGroup({
      id,
      expandedWidth,
      collapsedWidth: COLLAPSED_LAUNCHER_WIDTH,
      priority,
    });
    return () => ctx.unregisterGroup(id);
  }, [ctx?.registerGroup, ctx?.unregisterGroup, id, expandedWidth, priority]);

  const isCollapsed = ctx ? ctx.collapsedIds.has(id) : false;
  const isOpen = ctx ? ctx.openFlyoutId === id : false;

  // Posicionar flyout justo debajo del botón lanzador, evitando salirse de la ventana
  useLayoutEffect(() => {
    if (!isCollapsed || !isOpen || !triggerRef.current) return;

    const updatePosition = () => {
      if (!triggerRef.current) return;
      const rect = triggerRef.current.getBoundingClientRect();
      const flyoutWidth = flyoutRef.current?.offsetWidth || expandedWidth + 24;
      const maxLeft = Math.max(8, window.innerWidth - flyoutWidth - 8);
      const clampedLeft = Math.max(8, Math.min(rect.left, maxLeft));
      setFlyoutPos({
        top: rect.bottom + 4,
        left: clampedLeft,
      });
    };

    updatePosition();
    // Re-ajustar una vez pintado para tomar el ancho exacto del contenido
    const raf = requestAnimationFrame(updatePosition);
    window.addEventListener('resize', updatePosition);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', updatePosition);
    };
  }, [isCollapsed, isOpen, expandedWidth]);

  if (!isCollapsed) {
    return <div className="flex items-stretch h-full shrink-0">{children}</div>;
  }

  return (
    <div className="relative flex items-stretch h-full shrink-0">
      <button
        ref={triggerRef}
        type="button"
        data-looma-group-trigger={id}
        aria-expanded={isOpen}
        onClick={() => ctx?.setOpenFlyoutId(isOpen ? null : id)}
        title={`Abrir sección ${label}`}
        className={`w-[74px] h-full px-1.5 flex flex-col items-center justify-center gap-1 border-r border-[var(--looma-hairline)] rounded-none transition-colors cursor-pointer relative ${
          isOpen
            ? 'bg-[var(--looma-accent-soft)] text-[var(--looma-accent)]'
            : 'hover:bg-[var(--looma-surface-hover)] text-[var(--looma-text)]'
        }`}
      >
        <div
          className={`w-7 h-7 rounded-[2px] border flex items-center justify-center transition-colors ${
            isOpen
              ? 'border-[var(--looma-accent-border)] bg-[var(--looma-accent-soft)] text-[var(--looma-accent)]'
              : 'border-[var(--looma-hairline-strong)] bg-[var(--looma-surface)] text-[var(--looma-muted-strong)]'
          }`}
        >
          <Icon weight="duotone" className="w-4 h-4" />
        </div>
        <span className="font-mono text-[8.5px] uppercase tracking-[0.06em] leading-tight text-center truncate w-full">
          {label}
        </span>
        <CaretDown
          weight="bold"
          className={`w-2.5 h-2.5 opacity-65 transition-transform ${isOpen ? 'rotate-180 text-[var(--looma-accent)]' : ''}`}
        />
        {isOpen && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-[var(--looma-accent)]"
          />
        )}
      </button>

      {isOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={flyoutRef}
            data-looma-theme={appTheme}
            data-looma-group-flyout={id}
            editor-component="menu"
            style={{ top: flyoutPos.top, left: flyoutPos.left }}
            className="looma-instrument-deck looma-theme-surface fixed z-[90] bg-[var(--looma-chrome)] text-[var(--looma-text)] border border-[var(--looma-hairline-strong)] shadow-[0_24px_60px_-14px_rgba(0,0,0,0.85)] rounded-none animate-dropdown max-w-[calc(100vw-16px)] select-none"
          >
            <div className="px-2.5 py-1 border-b border-[var(--looma-hairline)] bg-[var(--looma-bg)] flex items-center justify-between gap-4">
              <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-[var(--looma-accent)]">
                {label}
              </span>
              <button
                type="button"
                onClick={() => ctx?.setOpenFlyoutId(null)}
                className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-[var(--looma-muted)] hover:text-[var(--looma-text)] cursor-pointer"
              >
                ESC
              </button>
            </div>
            <div className="p-2 flex items-stretch min-h-[84px] overflow-visible">
              {children}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
