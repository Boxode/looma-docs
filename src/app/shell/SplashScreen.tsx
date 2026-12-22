import React, { useEffect, useState } from 'react';
import { APP_LOGOS } from '@/shared/brand/logos';
import { invoke } from '@tauri-apps/api/core';
import { useTranslation } from '@/modules/document/hooks/useTranslation';
import { LoomaStar } from '@/shared/brand/LoomaMarks';
import { APP_VERSION } from '@/modules/updates/config';

interface SplashScreenProps {
  onFinished: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onFinished }) => {
  const { t } = useTranslation();
  const [progress, setProgress] = useState(20);
  const [fading, setFading] = useState(false);

  const isTauri =
    typeof window !== 'undefined' && Boolean((window as any).__TAURI_INTERNALS__);

  useEffect(() => {
    const t1 = setTimeout(() => setProgress(64), 180);
    const t2 = setTimeout(() => setProgress(100), 540);
    const t3 = setTimeout(async () => {
      setFading(true);
      if (isTauri) {
        try {
          await invoke('enter_main_window');
        } catch {
          // Continuar aunque no esté en ventana nativa
        }
      }
      onFinished();
    }, 820);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [onFinished, isTauri]);

  return (
    <div
      data-tauri-drag-region
      className={`fixed inset-0 z-[150] bg-[#0A0C12] text-[#EDEFF5] flex items-center justify-center select-none titlebar-drag-region transition-opacity duration-150 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div
        className={`relative flex flex-col justify-between bg-[#0A0C12] border border-[#EDEFF5]/18 p-6 ${
          isTauri ? 'w-full h-full' : 'w-[400px] h-[230px] shadow-[0_32px_90px_-20px_rgba(0,0,0,0.95)]'
        }`}
      >
        {/* Filete luminoso superior */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#2F6BFF] via-[#22D3EE] to-transparent"
        />

        <div className="flex items-center justify-between border-b border-[#EDEFF5]/10 pb-4">
          <div className="flex items-center gap-3.5">
            <img src={APP_LOGOS.docs.src} alt="Looma Docs" className="w-12 h-12 object-contain" />
            <div>
              <h1 className="font-serif text-[30px] leading-none tracking-tight text-[#EDEFF5]">
                Looma Docs
              </h1>
              <p className="mt-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-[#22D3EE]">
                {t('splashSubtitle')}
              </p>
            </div>
          </div>
          <LoomaStar size={16} glow />
        </div>

        <div className="space-y-2">
          <div className="h-[2px] w-full bg-[#EDEFF5]/12 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#2F6BFF] to-[#22D3EE] transition-all duration-300 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="flex items-center justify-between font-mono text-[9.5px] uppercase tracking-[0.1em] text-[#8A90A2]">
            <span>{t('splashLoading')}</span>
            <span className="tabular-nums text-[#EDEFF5]">v{APP_VERSION}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
