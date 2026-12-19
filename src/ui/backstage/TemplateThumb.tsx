import React from 'react';
import type { TemplateLayout } from '@/services/templates/catalog';

type Variant = 'report' | 'letter' | 'table' | 'cv' | 'academic' | 'code';

const VARIANT: Record<TemplateLayout, Variant> = {
  report: 'report',
  proposal: 'report',
  plan: 'report',
  project: 'report',
  lab: 'report',
  incident: 'report',
  letter: 'letter',
  memo: 'letter',
  cover: 'letter',
  minutes: 'table',
  invoice: 'table',
  cv: 'cv',
  academic: 'academic',
  tech: 'code',
  readme: 'code',
};

const Line: React.FC<{ w?: string; c?: string; h?: number }> = ({ w = '100%', c = '#CBD5E1', h = 2 }) => (
  <div style={{ width: w, height: h, backgroundColor: c }} />
);

/** Miniatura fiel a la maquetación de cada plantilla (hoja blanca con el color de acento). */
export const TemplateThumb: React.FC<{ layout: TemplateLayout; accent: string; width?: number }> = ({
  layout,
  accent,
  width = 100,
}) => {
  const v = VARIANT[layout];
  const height = Math.round(width * 1.28);
  return (
    <div
      className="looma-paper-preview bg-white border border-slate-300/80 relative overflow-hidden shrink-0 transition-transform group-hover:-translate-y-0.5"
      style={{ width, height, borderRadius: 2, boxShadow: '0 1px 2px rgba(0,0,0,0.25)' }}
    >
      <div className="absolute inset-0 p-[9%] flex flex-col" style={{ gap: 4 }}>
        {v === 'report' && (
          <>
            <Line w="28%" c={accent} h={2} />
            <Line w="80%" c="#0F172A" h={5} />
            <Line w="55%" c="#94A3B8" h={2} />
            <div style={{ height: 1, backgroundColor: accent, margin: '2px 0' }} />
            <div className="grid grid-cols-[30%_1fr]" style={{ gap: 2 }}>
              <div style={{ height: 6, backgroundColor: '#E2E8F0' }} />
              <div style={{ height: 6, backgroundColor: '#F1F5F9' }} />
              <div style={{ height: 6, backgroundColor: '#E2E8F0' }} />
              <div style={{ height: 6, backgroundColor: '#F1F5F9' }} />
            </div>
            <Line w="40%" c={accent} h={3} />
            <Line c="#CBD5E1" />
            <Line w="92%" c="#CBD5E1" />
            <div style={{ height: 7, backgroundColor: accent, marginTop: 2 }} />
            <div style={{ height: 5, backgroundColor: '#F1F5F9' }} />
            <div style={{ height: 5, backgroundColor: '#fff', border: '1px solid #F1F5F9' }} />
          </>
        )}
        {v === 'letter' && (
          <>
            <Line w="42%" c={accent} h={4} />
            <Line w="70%" c="#94A3B8" h={1.5} />
            <div style={{ height: 1.5, backgroundColor: accent }} />
            <div style={{ height: 6 }} />
            <Line w="35%" c="#64748B" h={2} />
            <Line w="50%" c="#94A3B8" h={2} />
            <div style={{ height: 5 }} />
            <Line c="#CBD5E1" />
            <Line c="#CBD5E1" />
            <Line w="88%" c="#CBD5E1" />
            <Line c="#CBD5E1" />
            <Line w="60%" c="#CBD5E1" />
            <div style={{ height: 6 }} />
            <Line w="30%" c="#0F172A" h={2.5} />
          </>
        )}
        {v === 'table' && (
          <>
            <Line w="60%" c={accent} h={5} />
            <Line w="45%" c="#94A3B8" h={2} />
            <div style={{ height: 1.5, backgroundColor: accent }} />
            <div className="grid grid-cols-2" style={{ gap: 2, marginTop: 2 }}>
              <div style={{ height: 14, backgroundColor: '#F1F5F9' }} />
              <div style={{ height: 14, backgroundColor: '#F1F5F9' }} />
            </div>
            <div style={{ height: 6, backgroundColor: accent }} />
            {[0, 1, 2].map((i) => (
              <div key={i} style={{ height: 5, backgroundColor: i % 2 ? '#F1F5F9' : '#fff', border: '1px solid #E2E8F0' }} />
            ))}
            <div style={{ height: 6, backgroundColor: accent, width: '45%', alignSelf: 'flex-end' }} />
          </>
        )}
        {v === 'cv' && (
          <>
            <Line w="65%" c="#0F172A" h={6} />
            <Line w="40%" c="#1D4ED8" h={2.5} />
            <Line w="85%" c="#94A3B8" h={1.5} />
            {[0, 1, 2].map((i) => (
              <React.Fragment key={i}>
                <div style={{ height: 3 }} />
                <Line w="30%" c="#0F172A" h={2.5} />
                <div style={{ height: 1, backgroundColor: '#0F172A' }} />
                <Line c="#CBD5E1" />
                <Line w="80%" c="#CBD5E1" />
              </React.Fragment>
            ))}
          </>
        )}
        {v === 'academic' && (
          <div className="flex flex-col items-center" style={{ gap: 4, paddingTop: '16%', fontFamily: 'Georgia, serif' }}>
            <Line w="72%" c="#111" h={4} />
            <Line w="40%" c="#555" h={2} />
            <div style={{ height: 10 }} />
            <Line w="45%" c="#777" h={2} />
            <Line w="50%" c="#777" h={2} />
            <Line w="35%" c="#777" h={2} />
            <div style={{ height: 14 }} />
            <span style={{ fontSize: 6, letterSpacing: 1, color: accent, fontWeight: 700 }}>APA 7</span>
          </div>
        )}
        {v === 'code' && (
          <>
            <Line w="25%" c={accent} h={2} />
            <Line w="75%" c="#0F172A" h={5} />
            <div style={{ height: 1, backgroundColor: accent }} />
            <Line w="40%" c={accent} h={3} />
            <div style={{ backgroundColor: '#0F172A', padding: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Line w="70%" c="#38BDF8" h={1.5} />
              <Line w="50%" c="#A3E635" h={1.5} />
              <Line w="60%" c="#94A3B8" h={1.5} />
            </div>
            <Line c="#CBD5E1" />
            <Line w="85%" c="#CBD5E1" />
            <div style={{ height: 6, backgroundColor: accent }} />
            <div style={{ height: 5, backgroundColor: '#F1F5F9' }} />
          </>
        )}
      </div>
    </div>
  );
};
