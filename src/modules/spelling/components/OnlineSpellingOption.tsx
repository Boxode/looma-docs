import React, { useState } from 'react';
import { getOnlineSettings, saveOnlineSettings } from '../services/onlineSpelling';
import { openSource } from '../services/synonyms';

/** Ajuste de las sugerencias en línea, al pie del panel de ortografía. */
export const OnlineSpellingOption: React.FC = () => {
  const [settings, setSettings] = useState(getOnlineSettings);

  const update = (next: typeof settings) => {
    setSettings(next);
    saveOnlineSettings(next);
  };

  return (
    <div className="shrink-0 border-t border-[var(--looma-hairline)] px-3 py-2 space-y-1.5">
      <label className="flex items-center gap-2 text-[11.5px] cursor-pointer">
        <input
          type="checkbox"
          checked={settings.enabled}
          onChange={(e) => update({ ...settings, enabled: e.target.checked })}
        />
        Sugerencias en línea
      </label>
      {settings.enabled && (
        <>
          <input
            type="url"
            aria-label="Dirección del servidor LanguageTool"
            value={settings.url}
            spellCheck={false}
            onChange={(e) => update({ ...settings, url: e.target.value })}
            className="w-full h-7 px-2 font-mono text-[11px] bg-[var(--looma-surface)] border border-[var(--looma-hairline-strong)] rounded-[2px]"
          />
          <p className="text-[10.5px] leading-snug text-[var(--looma-muted)]">
            Al pedir sugerencias se envían la palabra marcada y la anterior a este servidor LanguageTool. Usa https, o http
            solo en este equipo. Si no responde, se usa el diccionario interno. La API pública de LanguageTool no está
            permitida.
          </p>
          <button type="button" onClick={() => void openSource('https://languagetool.org')} className="text-[10px] underline text-[var(--looma-muted)] cursor-pointer">
            Compatible con LanguageTool (languagetool.org)
          </button>
        </>
      )}
    </div>
  );
};
