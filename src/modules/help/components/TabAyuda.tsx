import React, { useState, useRef, useEffect } from 'react';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { InstrumentGroup } from '@/modules/ribbon/components/ResponsiveInstrumentDeck';
import { APP_VERSION } from '@/modules/updates/config';
import {
  Question as HelpCircle,
  Headset as Headphones,
  Smiley as Smile,
  SmileySad as Frown,
  LightbulbFilament as Lightbulb,
  GraduationCap,
  Sparkle as Sparkles,
  Keyboard,
  Check,
} from '@/shared/icons';

export const TabAyuda: React.FC = () => {
  const { openHelp } = useDocumentStore();
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [feedbackText, setFeedbackText] = useState('');
  const [feedbackSent, setFeedbackSent] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest?.('[data-looma-group-flyout]')) return;
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const toggleMenu = (name: string) => {
    setFeedbackSent(false);
    setOpenMenu((prev) => (prev === name ? null : name));
  };

  return (
    <div
      ref={containerRef}
      editor-component="menu"
      className="flex items-stretch h-full space-x-1 select-none text-xs text-neutral-800"
    >
      {/* 1. Grupo Ayuda Principal */}
      <InstrumentGroup id="ayuda-principal" label="Ayuda" icon={HelpCircle} expandedWidth={145} priority={1}>
      <div className="flex flex-col justify-between items-center border-r border-neutral-300/80 pr-2 relative">
        <div className="flex items-center space-x-1 relative">
          <button
            onClick={() => openHelp('help')}
            title="Ayuda: respuestas a «¿cómo hago…?» con buscador (F1)"
            className="flex flex-col items-center justify-center p-1 hover:bg-neutral-200/70 rounded h-16 w-16 transition-colors"
          >
            <HelpCircle className="w-6 h-6 looma-icon mb-0.5" />
            <span className="text-[10px] leading-tight text-center">Ayuda</span>
          </button>

          <button
            onClick={() => openHelp('support')}
            title="Soporte: diagnóstico del equipo y solución de problemas"
            className="flex flex-col items-center justify-center p-1 hover:bg-neutral-200/70 rounded h-16 w-16"
          >
            <Headphones className="w-5 h-5 looma-icon mb-0.5" />
            <span className="text-[10px] leading-tight text-center">Soporte</span>
          </button>
        </div>
        <span className="text-[10px] text-neutral-500 font-normal">Ayuda</span>
      </div>
      </InstrumentGroup>

      {/* 2. Grupo Comentarios (Sin window.prompt) */}
      <InstrumentGroup id="ayuda-comentarios" label="Comentarios" icon={Smile} expandedWidth={195} priority={3}>
      <div className="flex flex-col justify-between items-center border-r border-neutral-300/80 px-2 relative">
        <div className="flex items-center space-x-1 relative">
          <button
            onClick={() => toggleMenu('smile')}
            title="Enviar comentarios positivos"
            className="flex flex-col items-center justify-center p-1 hover:bg-neutral-200/70 rounded h-16 w-14"
          >
            <Smile className="w-5 h-5 looma-icon mb-0.5" />
            <span className="text-[9px] leading-tight text-center">Me gusta</span>
          </button>

          <button
            onClick={() => toggleMenu('frown')}
            title="Informar sobre algo que no te gusta"
            className="flex flex-col items-center justify-center p-1 hover:bg-neutral-200/70 rounded h-16 w-14"
          >
            <Frown className="w-5 h-5 looma-icon mb-0.5" />
            <span className="text-[9px] leading-tight text-center">No me gusta</span>
          </button>

          <button
            onClick={() => toggleMenu('idea')}
            title="Sugerir una función o idea"
            className="flex flex-col items-center justify-center p-1 hover:bg-neutral-200/70 rounded h-16 w-14"
          >
            <Lightbulb className="w-5 h-5 looma-icon mb-0.5" />
            <span className="text-[9px] leading-tight text-center">Sugerencia</span>
          </button>

          {(openMenu === 'smile' || openMenu === 'frown' || openMenu === 'idea') && (
            <div className="absolute top-full left-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl p-3 z-50 w-64 text-xs space-y-2 animate-dropdown">
              <div className="font-semibold text-neutral-800 border-b border-neutral-200 pb-1">
                {openMenu === 'smile' && '¿Qué te ha gustado de Looma Docs?'}
                {openMenu === 'frown' && '¿Qué podemos mejorar?'}
                {openMenu === 'idea' && 'Comparte tu sugerencia'}
              </div>
              {feedbackSent ? (
                <div className="py-3 text-center text-emerald-700 font-medium flex flex-col items-center space-y-1">
                  <Check className="w-5 h-5 text-emerald-600" />
                  <span>¡Gracias! Tu comentario ha sido registrado.</span>
                </div>
              ) : (
                <>
                  <textarea
                    rows={3}
                    value={feedbackText}
                    onChange={(e) => setFeedbackText(e.target.value)}
                    placeholder="Escribe tus comentarios aquí..."
                    className="w-full p-2 border border-neutral-300 rounded text-xs focus:outline-none focus:border-office-blue"
                  />
                  <div className="flex justify-end space-x-1">
                    <button
                      onClick={() => setOpenMenu(null)}
                      className="px-2 py-1 hover:bg-neutral-100 rounded text-neutral-600"
                    >
                      Cerrar
                    </button>
                    <button
                      onClick={() => {
                        if (feedbackText.trim()) {
                          setFeedbackSent(true);
                          setFeedbackText('');
                          setTimeout(() => setOpenMenu(null), 1200);
                        }
                      }}
                      className="px-3 py-1 looma-docs-gradient text-white rounded hover:brightness-110 font-medium"
                    >
                      Enviar
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
        <span className="text-[10px] text-neutral-500 font-normal">Comentarios</span>
      </div>
      </InstrumentGroup>

      {/* 3. Grupo Aprendizaje */}
      <InstrumentGroup id="ayuda-aprendizaje" label="Aprendizaje" icon={GraduationCap} expandedWidth={205} priority={2}>
      <div className="flex flex-col justify-between items-center px-2 relative">
        <div className="flex items-center space-x-1 relative">
          <button
            onClick={() => openHelp('shortcuts')}
            title="Atajos de teclado de Looma Docs"
            className="flex flex-col items-center justify-center p-1 hover:bg-neutral-200/70 rounded h-16 w-16"
          >
            <Keyboard className="w-5 h-5 looma-icon mb-0.5" />
            <span className="text-[10px] leading-tight text-center">Atajos</span>
          </button>

          <button
            onClick={() => openHelp('learning')}
            title="Tutoriales paso a paso"
            className="flex flex-col items-center justify-center p-1 hover:bg-neutral-200/70 rounded h-16 w-16"
          >
            <GraduationCap className="w-5 h-5 looma-icon mb-0.5" />
            <span className="text-[10px] leading-tight text-center">Aprendizaje</span>
          </button>

          <button
            onClick={() => toggleMenu('whatsNew')}
            title="Novedades de esta versión"
            className="flex flex-col items-center justify-center p-1 hover:bg-neutral-200/70 rounded h-16 w-16"
          >
            <Sparkles className="w-5 h-5 looma-icon mb-0.5" />
            <span className="text-[10px] leading-tight text-center">Novedades</span>
          </button>

          {openMenu === 'whatsNew' && (
            <div className="absolute top-full right-0 mt-1 bg-white border border-neutral-300 shadow-2xl rounded-xl p-3 z-50 w-72 text-xs space-y-1.5 animate-dropdown">
              <div className="font-semibold text-office-blue border-b border-neutral-200 pb-1">
                Novedades de Looma Docs v{APP_VERSION}
              </div>
              <ul className="list-disc pl-4 space-y-1 text-[11px] text-neutral-700">
                <li>11 pestañas de la Cinta de Opciones 100% operativas.</li>
                <li>Selector tipográfico con vista previa de 24 fuentes.</li>
                <li>Efectos de texto, estilos de subrayado y bibliotecas de listas.</li>
                <li>Exportación e importación directa de archivos .DOCX y .PDF.</li>
              </ul>
            </div>
          )}
        </div>
        <span className="text-[10px] text-neutral-500 font-normal">Aprendizaje</span>
      </div>
      </InstrumentGroup>

    </div>
  );
};
