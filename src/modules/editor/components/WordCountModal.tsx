import React from 'react';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { ModalShell } from '@/shared/ui/ModalShell';
import { TextAa, Clock } from '@/shared/icons';

interface WordCountModalProps {
  onClose: () => void;
}

export const WordCountModal: React.FC<WordCountModalProps> = ({ onClose }) => {
  const { metadata } = useDocumentStore();

  const charactersNoSpaces = Math.max(0, metadata.characterCount - metadata.wordCount);
  const paragraphs = Math.max(1, Math.ceil(metadata.wordCount / 40));
  const lines = Math.max(1, Math.ceil(metadata.wordCount / 12));
  const readingMinutes = Math.max(1, Math.ceil(metadata.wordCount / 220));

  const metrics = [
    { label: 'Páginas', value: metadata.pageCount },
    { label: 'Palabras', value: metadata.wordCount },
    { label: 'Caracteres (con espacios)', value: metadata.characterCount },
    { label: 'Caracteres (sin espacios)', value: charactersNoSpaces },
    { label: 'Párrafos estimados', value: paragraphs },
    { label: 'Líneas estimadas', value: lines },
  ];

  return (
    <ModalShell
      title="Estadísticas del documento"
      subtitle="Conteo en tiempo real de palabras, caracteres y lectura"
      icon={<TextAa weight="duotone" className="w-4 h-4" />}
      widthClass="max-w-md"
      onClose={onClose}
      footer={
        <>
          <div className="flex items-center space-x-1.5 text-[11px] text-slate-500">
            <Clock weight="duotone" className="w-3.5 h-3.5 text-[#2F6BFF]" />
            <span>Lectura estimada: ~{readingMinutes} min</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 looma-docs-gradient text-white rounded-lg hover:brightness-110 text-xs font-semibold transition-all cursor-pointer"
          >
            Cerrar
          </button>
        </>
      }
    >
      <div className="p-5 grid grid-cols-2 gap-3">
        {metrics.map((m) => (
          <div
            key={m.label}
            className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col justify-between transition-colors hover:border-[#2F6BFF]/40"
          >
            <span className="text-[11px] text-slate-500 font-medium">{m.label}</span>
            <span className="mt-1.5 font-mono text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {m.value.toLocaleString('es-MX')}
            </span>
          </div>
        ))}
      </div>
    </ModalShell>
  );
};
