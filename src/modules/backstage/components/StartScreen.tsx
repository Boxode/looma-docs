import React, { useEffect, useMemo, useState } from 'react';
import { APP_LOGOS } from '@/shared/brand/logos';
import { useAccountStore } from '@/modules/account/store/useAccountStore';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { fileManager } from '@/modules/files/services/fileManager';
import { recentDocsService, RecentDocumentEntry } from '@/modules/files/services/recentDocsService';
import { buildDocumentTemplate, DocumentTemplateId } from '@/modules/templates/services/documentTemplates';
import { TEMPLATE_CATALOG, CATEGORY_LABEL, findTemplateMeta } from '@/modules/templates/services/catalog';
import { TemplateThumb } from '@/modules/templates/components/TemplateThumb';
import { spellcheckService } from '@/modules/spelling/services/spellcheckService';
import { getEditorInstance, refreshCatalog } from '@/modules/editor/core/editorRef';
import { useTranslation } from '@/modules/document/hooks/useTranslation';
import { WindowControls } from '@/shared/ui/WindowControls';
import { AccountSection, OptionsSection } from '../sections';
import { windowBridge } from '@/shared/native/windowBridge';
import { APP_VERSION } from '@/modules/updates/config';
import {
  House,
  PlusCircle,
  FolderOpen,
  UserCircle,
  SlidersHorizontal,
  ArrowRight,
  FileDoc,
  Star,
  Clock,
  Sparkle,
} from '@/shared/icons';

interface StartScreenProps {
  onEnterEditor: (options?: { startTour?: boolean }) => void;
}

type StartNav = 'home' | 'new' | 'account' | 'options';

export const StartScreen: React.FC<StartScreenProps> = ({ onEnterEditor }) => {
  const { appTheme, authorName, setMetadata } = useDocumentStore();
  const accountUser = useAccountStore((s) => s.user);
  const { t, uiLanguage, setUiLanguage } = useTranslation();

  const [activeNav, setActiveNav] = useState<StartNav>('home');
  const [recentTab, setRecentTab] = useState<'recent' | 'favorites'>('recent');
  const [recentDocs, setRecentDocs] = useState<RecentDocumentEntry[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);

  useEffect(() => {
    const raw = recentDocsService.getRecentDocs();
    const valid = raw.filter(
      (d) => d.filePath && d.filePath !== 'Descargas' && d.filePath !== 'Documentos'
    );
    setRecentDocs(valid);
    try {
      const savedFavs = localStorage.getItem('looma_favorite_docs');
      if (savedFavs) setFavorites(JSON.parse(savedFavs));
    } catch {}
  }, []);

  const greeting = useMemo(() => {
    const h = new Date().getHours();
    if (h < 12) return t('greetingMorning');
    if (h < 19) return t('greetingAfternoon');
    return t('greetingEvening');
  }, [t]);

  const isLight = appTheme === 'ivory';
  const dividerCls = isLight ? 'border-[#11162B]/12' : 'border-[#EDEFF5]/10';

  const toggleFavorite = (path: string) => {
    setFavorites((prev) => {
      const next = prev.includes(path) ? prev.filter((p) => p !== path) : [...prev, path];
      try {
        localStorage.setItem('looma_favorite_docs', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const openBlankOrTemplate = (templateId: DocumentTemplateId) => {
    const built = buildDocumentTemplate(templateId, uiLanguage, authorName);
    const editor = getEditorInstance();
    if (editor) {
      const meta = findTemplateMeta(templateId);
      if (meta?.margins) editor.command.executeSetPaperMargin(meta.margins);
      editor.command.executeSetValue({
        // Siempre se pasan (vacíos si la plantilla no los tiene) para no heredar los del documento anterior.
        header: built.header ?? [],
        main: built.elements,
        footer: built.footer ?? [],
      });
      setMetadata({
        title: built.title,
        filePath: null,
        isModified: false,
      });
      void refreshCatalog();
      setTimeout(() => {
        void spellcheckService.runSpellcheckAsync();
      }, 250);
    }
    onEnterEditor({ startTour: Boolean(built.startInteractiveTour) });
  };

  const handleOpenDisk = async () => {
    const opened = await fileManager.openDocument();
    if (opened) {
      onEnterEditor();
    }
  };

  const handleOpenRecent = async (doc: RecentDocumentEntry) => {
    const ok = await fileManager.openRecentDocument(doc.filePath);
    if (ok) {
      onEnterEditor();
    }
  };

  const featured = ['ejecutivo', 'curriculum', 'carta', 'acta'];
  const allTemplates = [
    { id: 'blank', label: t('tplBlank'), accent: 'blank', layout: null as null | (typeof TEMPLATE_CATALOG)[number]['layout'], sub: '' },
    { id: 'tour', label: t('tplTour'), accent: '#2F6BFF', layout: null, sub: 'TOUR' },
    ...TEMPLATE_CATALOG.map((m) => ({
      id: m.id,
      label: m.title[uiLanguage === 'en' ? 'en' : 'es'],
      accent: m.accent,
      layout: m.layout,
      sub: CATEGORY_LABEL[m.category][uiLanguage === 'en' ? 'en' : 'es'],
    })),
  ];
  const templates =
    activeNav === 'new'
      ? allTemplates
      : [allTemplates[0], allTemplates[1], ...allTemplates.filter((x) => featured.includes(x.id))];

  const displayedDocs =
    recentTab === 'favorites'
      ? recentDocs.filter((d) => favorites.includes(d.filePath))
      : recentDocs;

  return (
    <div className="fixed inset-0 z-[120] flex flex-col bg-[var(--looma-bg)] text-[var(--looma-text)] select-none overflow-hidden animate-backstage">
      {/* Cabecera nativa arrastrable */}
      <header
        data-tauri-drag-region
        onDoubleClick={async (e) => {
          if ((e.target as HTMLElement).closest('button, [data-tauri-drag-region="false"]')) return;
          await windowBridge.toggleMaximize();
        }}
        className={`h-11 border-b ${dividerCls} bg-[var(--looma-chrome)] flex items-center justify-between shrink-0 titlebar-drag-region`}
      >
        <div className="flex items-center h-full px-3.5 gap-2.5 titlebar-no-drag" data-tauri-drag-region="false">
          <img src={APP_LOGOS.docs.src} alt="Looma Docs" className="w-6 h-6 object-contain" />
          <span className="font-semibold text-[13px] tracking-tight">Looma Docs</span>
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] px-1.5 py-0.5 rounded-[2px] border border-[var(--looma-accent-border)] bg-[var(--looma-accent-soft)] text-[var(--looma-accent)]">
            v{APP_VERSION}
          </span>
        </div>

        <div className="flex items-center h-full titlebar-no-drag" data-tauri-drag-region="false">
          <div className={`h-full flex items-center gap-2 px-3 border-l ${dividerCls}`}>
            <button
              type="button"
              onClick={() => setUiLanguage(uiLanguage === 'es' ? 'en' : 'es')}
              className="h-7 px-2 rounded-[2px] border border-[var(--looma-hairline-strong)] bg-[var(--looma-surface)] hover:border-[var(--looma-accent)] font-mono text-[10px] font-semibold uppercase tracking-[0.1em] cursor-pointer"
            >
              {uiLanguage.toUpperCase()}
            </button>
            <button
              type="button"
              onClick={() => useAccountStore.getState().setDialogOpen(true)}
              title={accountUser ? 'Cuenta de Looma' : 'Iniciar sesión con tu cuenta de Looma'}
              className="hidden sm:inline font-mono text-[10.5px] text-[var(--looma-muted-strong)] hover:text-[var(--looma-accent)] cursor-pointer"
            >
              {authorName}{accountUser ? '' : ' · Iniciar sesión'}
            </button>
          </div>
          <WindowControls light={isLight} />
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        {/* Riel izquierdo minimalista estilo pantalla de inicio de Word (3 acciones + Cuenta/Opciones) */}
        <aside className={`w-20 sm:w-24 bg-[var(--looma-rail)] border-r ${dividerCls} flex flex-col justify-between shrink-0`}>
          <div className="flex flex-col">
            {[
              { id: 'home' as const, label: t('startHome'), Icon: House },
              { id: 'new' as const, label: t('startNew'), Icon: PlusCircle },
            ].map(({ id, label, Icon }) => {
              const isActive = activeNav === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveNav(id)}
                  className={`py-4 px-2 flex flex-col items-center justify-center gap-1.5 border-l-2 transition-colors cursor-pointer ${
                    isActive
                      ? 'border-[var(--looma-accent)] bg-[var(--looma-accent-soft)] text-[var(--looma-accent)] font-semibold'
                      : 'border-transparent text-[var(--looma-muted-strong)] hover:bg-[var(--looma-surface-hover)] hover:text-[var(--looma-text)]'
                  }`}
                >
                  <Icon weight={isActive ? 'fill' : 'duotone'} className="w-5 h-5" />
                  <span className="font-mono text-[9.5px] uppercase tracking-[0.08em]">{label}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={handleOpenDisk}
              className="py-4 px-2 flex flex-col items-center justify-center gap-1.5 border-l-2 border-transparent text-[var(--looma-muted-strong)] hover:bg-[var(--looma-surface-hover)] hover:text-[var(--looma-text)] transition-colors cursor-pointer"
            >
              <FolderOpen weight="duotone" className="w-5 h-5" />
              <span className="font-mono text-[9.5px] uppercase tracking-[0.08em]">
                {t('startOpen')}
              </span>
            </button>
          </div>

          <div className={`flex flex-col border-t ${dividerCls}`}>
            {[
              { id: 'account' as const, label: t('startAccount'), Icon: UserCircle },
              { id: 'options' as const, label: t('startOptions'), Icon: SlidersHorizontal },
            ].map(({ id, label, Icon }) => {
              const isActive = activeNav === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveNav(id)}
                  className={`py-3 px-2 flex flex-col items-center justify-center gap-1 border-l-2 transition-colors cursor-pointer ${
                    isActive
                      ? 'border-[var(--looma-accent)] bg-[var(--looma-accent-soft)] text-[var(--looma-accent)] font-semibold'
                      : 'border-transparent text-[var(--looma-muted)] hover:bg-[var(--looma-surface-hover)] hover:text-[var(--looma-text)]'
                  }`}
                >
                  <Icon weight="duotone" className="w-4 h-4" />
                  <span className="font-mono text-[9px] uppercase tracking-[0.08em]">{label}</span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Área principal */}
        <main className="looma-backstage-main looma-theme-surface looma-drafting-grid flex-1 overflow-y-auto p-6 sm:p-10 bg-[var(--looma-bg-desk)]">
          {(activeNav === 'home' || activeNav === 'new') && (
            <div className="max-w-5xl mx-auto space-y-8">
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--looma-hairline)] pb-4">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--looma-accent)]">
                    LOOMA DOCS · {uiLanguage.toUpperCase()}
                  </p>
                  <h1 className="mt-1 font-serif text-4xl sm:text-5xl text-[var(--looma-text)] leading-none">
                    {greeting}
                  </h1>
                </div>
                <button
                  type="button"
                  onClick={() => openBlankOrTemplate('blank')}
                  className="looma-keycap-primary h-9 px-4 text-[10.5px]"
                >
                  <Sparkle weight="bold" className="w-3.5 h-3.5" />
                  <span>{t('tplBlank')}</span>
                </button>
              </div>

              {/* Sección Nuevo (Plantillas) */}
              <section className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[var(--looma-muted-strong)]">
                    {t('startNewSection')}
                  </span>
                  {activeNav === 'home' && (
                    <button
                      type="button"
                      onClick={() => setActiveNav('new')}
                      className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--looma-accent)] hover:underline cursor-pointer"
                    >
                      <span>{t('startMoreTemplates')}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                  {templates.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => openBlankOrTemplate(tpl.id)}
                      className="group text-left flex flex-col gap-2 cursor-pointer"
                    >
                      <div className="w-full flex justify-center py-3 bg-[var(--looma-chrome)] border border-[var(--looma-hairline)] group-hover:border-[var(--looma-accent)] transition-colors">
                        {tpl.layout ? (
                          <TemplateThumb layout={tpl.layout} accent={tpl.accent} width={104} />
                        ) : tpl.accent === 'blank' ? (
                          <div className="w-[104px] h-[133px] bg-white border border-slate-300/80 flex items-center justify-center text-slate-300 font-mono text-3xl" style={{ borderRadius: 2 }}>
                            +
                          </div>
                        ) : (
                          <div className="w-[104px] h-[133px] bg-white border border-slate-300/80 p-3 flex flex-col justify-between" style={{ borderRadius: 2 }}>
                            <div className="space-y-1.5">
                              <div className="h-1.5 w-10" style={{ backgroundColor: tpl.accent }} />
                              <div className="h-1.5 w-full bg-slate-200" />
                              <div className="h-1.5 w-4/5 bg-slate-200" />
                            </div>
                            <div className="px-2 py-1 text-white font-mono text-[8.5px] font-semibold uppercase tracking-[0.12em]" style={{ backgroundColor: tpl.accent }}>
                              {tpl.sub} →
                            </div>
                          </div>
                        )}
                      </div>
                      <span className="text-[11.5px] font-medium text-[var(--looma-text)] group-hover:text-[var(--looma-accent)] leading-tight line-clamp-2">
                        {tpl.label}
                      </span>
                    </button>
                  ))}
                </div>
              </section>

              {/* Sección Recientes / Favoritos */}
              {activeNav === 'home' && (
                <section className="space-y-3 pt-2 border-t border-[var(--looma-hairline)]">
                  <div className="flex items-center gap-6 border-b border-[var(--looma-hairline)]">
                    <button
                      type="button"
                      onClick={() => setRecentTab('recent')}
                      className={`pb-2.5 font-mono text-[10.5px] uppercase tracking-[0.12em] border-b-2 transition-colors cursor-pointer ${
                        recentTab === 'recent'
                          ? 'border-[var(--looma-accent)] text-[var(--looma-accent)] font-semibold'
                          : 'border-transparent text-[var(--looma-muted)] hover:text-[var(--looma-text)]'
                      }`}
                    >
                      {t('startRecentTab')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setRecentTab('favorites')}
                      className={`pb-2.5 font-mono text-[10.5px] uppercase tracking-[0.12em] border-b-2 transition-colors cursor-pointer ${
                        recentTab === 'favorites'
                          ? 'border-[var(--looma-accent)] text-[var(--looma-accent)] font-semibold'
                          : 'border-transparent text-[var(--looma-muted)] hover:text-[var(--looma-text)]'
                      }`}
                    >
                      {t('startFavoritesTab')} ({favorites.length})
                    </button>
                  </div>

                  {displayedDocs.length === 0 ? (
                    <div className="py-10 px-6 border border-[var(--looma-hairline)] bg-[var(--looma-surface)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <p className="text-sm font-medium text-[var(--looma-text)]">
                          {recentTab === 'recent' ? t('startNoRecent') : t('startNoFavorites')}
                        </p>
                        <p className="text-xs text-[var(--looma-muted)]">{t('startNoRecentHint')}</p>
                      </div>
                      <button
                        type="button"
                        onClick={handleOpenDisk}
                        className="looma-keycap-secondary h-8 px-3.5 text-[10px] shrink-0"
                      >
                        <FolderOpen weight="duotone" className="w-3.5 h-3.5" />
                        <span>{t('startOpenFromDisk')}</span>
                      </button>
                    </div>
                  ) : (
                    <div className="border border-[var(--looma-hairline)] bg-[var(--looma-surface)] divide-y divide-[var(--looma-hairline)]">
                      <div className="px-4 py-2 bg-[var(--looma-chrome)] grid grid-cols-[1fr_140px_40px] font-mono text-[9.5px] uppercase tracking-[0.12em] text-[var(--looma-muted)]">
                        <span>{t('startColName')}</span>
                        <span>{t('startColModified')}</span>
                        <span />
                      </div>
                      {displayedDocs.map((doc) => {
                        const isFav = favorites.includes(doc.filePath);
                        return (
                          <div
                            key={doc.filePath}
                            onClick={() => handleOpenRecent(doc)}
                            className="px-4 py-2.5 grid grid-cols-[1fr_140px_40px] items-center hover:bg-[var(--looma-surface-hover)] transition-colors cursor-pointer"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <FileDoc weight="duotone" className="w-4 h-4 text-[var(--looma-accent)] shrink-0" />
                              <div className="min-w-0">
                                <div className="text-xs font-medium text-[var(--looma-text)] truncate">
                                  {doc.title}
                                </div>
                                <div className="font-mono text-[10px] text-[var(--looma-muted)] truncate">
                                  {doc.filePath}
                                </div>
                              </div>
                            </div>
                            <span className="font-mono text-[10px] text-[var(--looma-muted)] flex items-center gap-1.5">
                              <Clock className="w-3 h-3" />
                              <span>{doc.updatedAt}</span>
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleFavorite(doc.filePath);
                              }}
                              title="Favorito"
                              className={`p-1 flex items-center justify-center cursor-pointer ${
                                isFav ? 'text-[#F59E0B]' : 'text-[var(--looma-muted)] hover:text-[var(--looma-text)]'
                              }`}
                            >
                              <Star weight={isFav ? 'fill' : 'regular'} className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}
            </div>
          )}

          {activeNav === 'account' && <AccountSection />}
          {activeNav === 'options' && <OptionsSection onClose={onEnterEditor} />}
        </main>
      </div>
    </div>
  );
};
