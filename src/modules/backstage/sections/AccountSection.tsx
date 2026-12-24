import React, { useState } from 'react';
import {
  Swatches,
  CheckCircle,
  PencilSimple,
  Check,
  ShieldCheck,
  Info,
} from '@/shared/icons';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { useToastStore } from '@/shared/notifications/useToastStore';
import { useAccountStore } from '@/modules/account/store/useAccountStore';
import { useUpdateStore } from '@/modules/updates/store/useUpdateStore';
import { LoomaAccountCard } from '@/modules/account/components/LoomaAccountCard';
import { LoomaAppOrb } from '@/shared/brand/LoomaMarks';
import { LOOMA_THEMES } from '../constants';

export const AccountSection: React.FC = () => {
  const { authorName, setAuthorName, appTheme, setAppTheme } = useDocumentStore();
  const accountUser = useAccountStore((s) => s.user);
  const upd = useUpdateStore();
  const [editingAuthor, setEditingAuthor] = useState(false);
  const [authorDraft, setAuthorDraft] = useState(authorName);

  const initials =
    authorName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || 'LD';

  const handleSaveAuthor = () => {
    const clean = authorDraft.trim() || 'Looma Studio';
    setAuthorName(clean);
    setAuthorDraft(clean);
    setEditingAuthor(false);
    useToastStore.getState().showToast({
      type: 'success',
      title: 'Nombre de usuario actualizado',
      description: `Tus documentos usarán el perfil de ${clean}.`,
    });
  };

  const isDarkTheme = appTheme === 'cosmic' || appTheme === 'graphite' || appTheme === 'luminous';
  const appTileActiveClass =
    appTheme === 'cosmic'
      ? 'border-[#22D3EE]/50 bg-[#121926] text-[#F8FAFC]'
      : appTheme === 'luminous'
      ? 'border-[#38BDF8]/55 bg-[#0F1E3A] text-[#F8FAFC]'
      : appTheme === 'graphite'
      ? 'border-[#38BDF8]/50 bg-[#2C3344] text-[#F8FAFC]'
      : 'border-[#2F6BFF]/35 bg-sky-50/40 text-slate-900';

  const appTileInactiveClass =
    appTheme === 'cosmic'
      ? 'border-white/15 bg-[#15161E] text-[#F1F5F9]'
      : appTheme === 'luminous'
      ? 'border-[#38BDF8]/20 bg-[#0B152A] text-[#F1F5F9]'
      : appTheme === 'graphite'
      ? 'border-white/15 bg-[#31343E] text-[#F1F5F9]'
      : 'border-slate-200 bg-slate-50/60 text-slate-800';

  const appTileSubClass = isDarkTheme ? 'text-slate-300' : 'text-slate-500';
  const licenseBadgeClass = isDarkTheme
    ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
    : 'bg-emerald-500/12 border-emerald-500/30 text-emerald-700';

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Cuenta</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Administra tu información de usuario, el tema visual de la aplicación y los detalles del producto
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Columna izquierda: Información de usuario y Tema de la aplicación */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6 space-y-6 shadow-2xs">
          <div className="space-y-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Información de usuario
            </div>

            <div className="flex items-center space-x-4">
              {accountUser?.avatarUrl ? (
                <img src={accountUser.avatarUrl} alt="" className="w-14 h-14 rounded-full object-cover shadow-[0_8px_20px_-6px_rgba(47,107,255,0.45)] shrink-0" />
              ) : (
                <div className="w-14 h-14 rounded-full looma-docs-gradient text-white flex items-center justify-center text-lg font-bold shadow-[0_8px_20px_-6px_rgba(47,107,255,0.45)] shrink-0">
                  {initials}
                </div>
              )}
              <div className="min-w-0 flex-1">
                {editingAuthor && !accountUser ? (
                  <div className="flex items-center space-x-1.5">
                    <input
                      type="text"
                      value={authorDraft}
                      onChange={(e) => setAuthorDraft(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleSaveAuthor()}
                      className="h-8 px-2.5 border border-[#2F6BFF] rounded-lg text-xs font-semibold text-slate-900 focus:outline-none w-48"
                      autoFocus
                    />
                    <button
                      onClick={handleSaveAuthor}
                      className="h-8 px-2.5 looma-docs-gradient text-white rounded-lg text-xs font-semibold cursor-pointer"
                    >
                      <Check weight="bold" className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center space-x-2">
                    <span className="text-base font-bold text-slate-900 truncate">{authorName}</span>
                    {!accountUser && (<button
                      onClick={() => {
                        setAuthorDraft(authorName);
                        setEditingAuthor(true);
                      }}
                      title="Cambiar nombre de usuario"
                      className="p-1 rounded-md text-slate-400 hover:text-[#2F6BFF] hover:bg-sky-50 cursor-pointer"
                    >
                      <PencilSimple weight="bold" className="w-3.5 h-3.5" />
                    </button>)}
                  </div>
                )}
                <div className="text-xs text-slate-500 mt-0.5">
                  {accountUser ? `Cuenta de Looma · ${accountUser.email}` : 'Perfil local · Guardado en este equipo'}
                </div>
              </div>
            </div>
          </div>

          <LoomaAccountCard />

          <div className="pt-5 border-t border-slate-200/80 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700 flex items-center space-x-1.5">
                <Swatches weight="duotone" className="w-4 h-4 text-[#2F6BFF]" />
                <span>Tema de Looma</span>
              </label>
              <span className="text-[10px] text-slate-400">
                {appTheme === 'cosmic'
                  ? 'Modo oscuro completo con hoja negra'
                  : 'Hoja clara clásica para lectura'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {LOOMA_THEMES.map((theme) => {
                const isSelected = appTheme === theme.id;
                const isCosmicCard = theme.id === 'cosmic';
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => {
                      setAppTheme(theme.id);
                      useToastStore.getState().showToast({
                        type: 'info',
                        title: `Tema "${theme.name}" activado`,
                      });
                    }}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      isSelected
                        ? isDarkTheme
                          ? 'border-[#22D3EE] bg-[#162033] ring-1 ring-[#22D3EE]/35'
                          : 'border-[#2F6BFF] bg-sky-50/70 ring-1 ring-[#2F6BFF]/35'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      {/* Miniatura de ventana: barra del tema + color de hoja real */}
                      <div
                        className="looma-paper-preview w-11 h-7 rounded-md border border-slate-300/80 overflow-hidden flex flex-col shadow-2xs"
                        style={{ background: theme.previewBg }}
                      >
                        <div className="h-2 w-full" style={{ background: theme.previewAccent }} />
                        <div className="flex-1 flex items-center justify-center p-1">
                          <div
                            className={`w-5 h-3.5 rounded-[2px] border ${
                              isCosmicCard
                                ? 'bg-[#121216] border-white/25'
                                : 'bg-white border-slate-300/60'
                            }`}
                          />
                        </div>
                      </div>
                      {isSelected && (
                        <CheckCircle
                          weight="fill"
                          className={`w-4 h-4 ${isDarkTheme ? 'text-[#22D3EE]' : 'text-[#2F6BFF]'}`}
                        />
                      )}
                    </div>
                    <div className="text-xs font-semibold text-slate-800">{theme.name}</div>
                    <div className="text-[10px] text-slate-500 leading-tight mt-0.5">
                      {theme.description}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Columna derecha: Información del producto estilo suite comercial (100% gratuita) */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6 space-y-5 shadow-2xs">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center space-x-3.5">
              <LoomaAppOrb app="one" size={48} />
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Información del producto
                </div>
                <div className="text-lg font-bold text-slate-900 leading-tight">
                  Looma One
                </div>
                <div
                  className={`text-xs font-medium mt-0.5 ${
                    isDarkTheme ? 'text-[#38BDF8]' : 'text-[#2F6BFF]'
                  }`}
                >
                  Edición Gratuita para Siempre
                </div>
              </div>
            </div>

            <span
              className={`inline-flex items-center space-x-1 border px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 ${licenseBadgeClass}`}
            >
              <ShieldCheck
                weight="fill"
                className={`w-3.5 h-3.5 ${isDarkTheme ? 'text-emerald-400' : 'text-emerald-600'}`}
              />
              <span>Producto activado</span>
            </span>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 space-y-1.5 text-xs">
            <div className="font-semibold text-slate-800">
              Licencia gratuita completa · Sin suscripciones
            </div>
            <p className="text-slate-600 leading-relaxed">
              Esta aplicación no requiere suscripción, plan de pago ni activación comercial. Tienes
              acceso completo a todas las herramientas de creación y edición de documentos para uso
              personal, educativo o profesional.
            </p>
          </div>

          <div className="space-y-2.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Aplicaciones incluidas en Looma One
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div
                className={`looma-paper-preview rounded-xl border p-2.5 flex items-center space-x-2.5 ${appTileActiveClass}`}
              >
                <LoomaAppOrb app="docs" size={32} />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">Looma Docs</div>
                  <div
                    className={`text-[10px] font-medium ${
                      isDarkTheme ? 'text-[#22D3EE]' : 'text-[#2F6BFF]'
                    }`}
                  >
                    En uso
                  </div>
                </div>
              </div>
              <div
                className={`looma-paper-preview rounded-xl border p-2.5 flex items-center space-x-2.5 ${appTileInactiveClass}`}
              >
                <LoomaAppOrb app="sheets" size={32} />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">Looma Sheets</div>
                  <div className={`text-[10px] ${appTileSubClass}`}>Incluida</div>
                </div>
              </div>
              <div
                className={`looma-paper-preview rounded-xl border p-2.5 flex items-center space-x-2.5 ${appTileInactiveClass}`}
              >
                <LoomaAppOrb app="slides" size={32} />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">Looma Slides</div>
                  <div className={`text-[10px] ${appTileSubClass}`}>Incluida</div>
                </div>
              </div>
              <div
                className={`looma-paper-preview rounded-xl border p-2.5 flex items-center space-x-2.5 ${appTileInactiveClass}`}
              >
                <LoomaAppOrb app="pdf" size={32} />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">Looma PDF</div>
                  <div className={`text-[10px] ${appTileSubClass}`}>Incluida</div>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200/80 flex items-start space-x-3 text-xs text-slate-600">
            <Info
              weight="duotone"
              className={`w-4 h-4 shrink-0 mt-0.5 ${isDarkTheme ? 'text-[#38BDF8]' : 'text-[#2F6BFF]'}`}
            />
            <div className="space-y-1">
              <div className="font-semibold text-slate-800">Acerca de Looma Docs</div>
              <div>Versión {upd.currentVersion} · Español</div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-1">
                <button
                  type="button"
                  disabled={upd.checking}
                  onClick={async () => {
                    const r = await upd.check(true);
                    if (r === 'up-to-date') useToastStore.getState().showToast({ type: 'success', title: 'Looma Docs está actualizado', description: `Tienes la versión ${upd.currentVersion}.` });
                    else if (r === 'error') useToastStore.getState().showToast({ type: 'info', title: 'No se pudo buscar actualizaciones', description: 'Revisa tu conexión a internet e inténtalo de nuevo.' });
                  }}
                  className="h-7 px-2.5 rounded-lg border border-slate-300 bg-white hover:border-[#2F6BFF] text-[11px] font-semibold text-slate-800 cursor-pointer disabled:opacity-50"
                >
                  {upd.checking ? 'Buscando…' : 'Buscar actualizaciones'}
                </button>
                <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer">
                  <input type="checkbox" checked={upd.autoCheck} onChange={(e) => upd.setAutoCheck(e.target.checked)} />
                  Avisarme cuando haya una versión nueva (consulta GitHub)
                </label>
              </div>
              <div className="text-[11px] text-slate-500">
                Compatible con documentos estándar .docx, .looma, .txt y exportación a PDF.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
