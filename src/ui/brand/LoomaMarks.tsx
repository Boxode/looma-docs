import React, { useId } from 'react';

interface LoomaStarProps {
  size?: number;
  className?: string;
  glow?: boolean;
}

/** Estrella luminosa de 4 puntas: símbolo central de Looma One y Looma Docs */
export const LoomaStar: React.FC<LoomaStarProps> = ({
  size = 18,
  className = '',
  glow = true,
}) => {
  const id = useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <radialGradient id={`star-core-${id}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFF4E0" stopOpacity="1" />
          <stop offset="55%" stopColor="#FFF4E0" stopOpacity="0.88" />
          <stop offset="100%" stopColor="#FFF4E0" stopOpacity="0" />
        </radialGradient>
      </defs>
      {glow && (
        <circle cx="16" cy="16" r="14" fill={`url(#star-core-${id})`} opacity="0.28" />
      )}
      <path
        d="M16 2C16.8 11.1 20.9 15.2 30 16C20.9 16.8 16.8 20.9 16 30C15.2 20.9 11.1 16.8 2 16C11.1 15.2 15.2 11.1 16 2Z"
        fill="#FFF4E0"
      />
      <circle cx="16" cy="16" r="2.1" fill="#FFF4E0" />
    </svg>
  );
};

export type LoomaSuiteAppKey = 'one' | 'docs' | 'sheets' | 'slides' | 'pdf';

const APP_LOGO_META: Record<LoomaSuiteAppKey, { src: string; alt: string }> = {
  one: { src: '/looma-one-logo.svg?v=2', alt: 'Looma One' },
  docs: { src: '/looma-docs-logo.svg?v=2', alt: 'Looma Docs' },
  sheets: { src: '/looma-sheets-logo.svg?v=2', alt: 'Looma Sheets' },
  slides: { src: '/looma-slides-logo.svg?v=2', alt: 'Looma Slides' },
  pdf: { src: '/looma-pdf-logo.svg?v=2', alt: 'Looma PDF' },
};

interface LoomaAppOrbProps {
  app: LoomaSuiteAppKey;
  size?: number;
  className?: string;
}

/** Logotipo oficial de cada producto de la constelación Looma One */
export const LoomaAppOrb: React.FC<LoomaAppOrbProps> = ({
  app,
  size = 36,
  className = '',
}) => {
  const { src, alt } = APP_LOGO_META[app];

  return (
    <img
      src={src}
      alt={alt}
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={`shrink-0 object-contain select-none ${className}`}
      draggable={false}
    />
  );
};

interface LoomaWordmarkProps {
  size?: 'sm' | 'md';
  showLogo?: boolean;
  variant?: 'dark' | 'light';
}

/** Lockup de identidad de Looma Docs consistente con el ecosistema Looma One */
export const LoomaWordmark: React.FC<LoomaWordmarkProps> = ({
  size = 'sm',
  showLogo = true,
  variant = 'dark',
}) => {
  const isLight = variant === 'light';
  return (
    <div className="inline-flex items-center gap-2 select-none">
      {showLogo && (
        <div className="relative flex items-center justify-center shrink-0">
          <img
            src="/looma-docs-logo.svg"
            alt="Looma Docs"
            className={`${
              size === 'md' ? 'w-7 h-7' : 'w-6 h-6'
            } object-contain`}
          />
        </div>
      )}
      <div className="flex items-baseline gap-1.5">
        <span
          style={{ color: isLight ? '#111318' : '#EDEFF5' }}
          className={`font-semibold tracking-tight ${
            size === 'md' ? 'text-base' : 'text-[13px]'
          }`}
        >
          Looma
        </span>
        <span
          className={`font-mono text-[9px] font-semibold uppercase tracking-[0.16em] px-1.5 py-0.5 rounded-[2px] border leading-none ${
            isLight
              ? 'bg-[#2F6BFF]/10 text-[#2F6BFF] border-[#2F6BFF]/30'
              : 'bg-[#22D3EE]/10 text-[#22D3EE] border-[#22D3EE]/35'
          }`}
        >
          Docs
        </span>
      </div>
    </div>
  );
};
