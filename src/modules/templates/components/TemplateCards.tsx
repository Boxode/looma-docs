import React from 'react';
import { Plus } from '@/shared/icons';
import { LoomaStar } from '@/shared/brand/LoomaMarks';
import { TEMPLATE_CATALOG, CATEGORY_LABEL, TemplateMeta } from '../services/catalog';
import { TemplateThumb } from './TemplateThumb';

export interface DocumentTemplateDef {
  id: string;
  title: string;
  category: string;
  description: string;
  keywords: string;
  renderPreview: () => React.ReactNode;
}

const blank: DocumentTemplateDef = {
  id: 'blank',
  title: 'Documento en blanco',
  category: 'Esencial',
  description: 'Página vacía lista para escribir.',
  keywords: 'blanco vacio nuevo blank',
  renderPreview: () => (
    <div className="looma-paper-preview w-[100px] h-[128px] bg-white border border-slate-300/80 flex items-center justify-center relative" style={{ borderRadius: 2 }}>
      <div className="w-8 h-8 border border-[#2F6BFF]/40 bg-[#2F6BFF]/8 flex items-center justify-center" style={{ borderRadius: 2 }}>
        <Plus weight="bold" className="w-4 h-4 text-[#2F6BFF]" />
      </div>
      <LoomaStar size={10} className="absolute top-2.5 right-2.5 opacity-60" />
    </div>
  ),
};

const fromMeta = (m: TemplateMeta): DocumentTemplateDef => ({
  id: m.id,
  title: m.title.es,
  category: CATEGORY_LABEL[m.category].es,
  description: m.description.es,
  keywords: m.keywords,
  renderPreview: () => <TemplateThumb layout={m.layout} accent={m.accent} />,
});

export const DOCUMENT_TEMPLATES: DocumentTemplateDef[] = [blank, ...TEMPLATE_CATALOG.map(fromMeta)];
