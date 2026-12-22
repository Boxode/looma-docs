import React, { createContext, useContext } from 'react';

export type LoomaIconWeight = 'regular' | 'bold' | 'duotone' | 'fill' | 'light' | 'thin';

export interface LoomaIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number | string;
  weight?: LoomaIconWeight;
  color?: string;
}

export interface LoomaIconContextValue {
  weight?: LoomaIconWeight;
  size?: number | string;
  color?: string;
}

export const IconContext = createContext<LoomaIconContextValue>({
  weight: 'regular',
});

export interface IconGlyphSpec {
  /** Subtle duotone interior fill paths rendered at low opacity */
  duo?: React.ReactNode;
  /** Primary crisp geometric stroke paths on a 24x24 grid */
  strokes: React.ReactNode;
}

export const createLoomaIcon = (
  displayName: string,
  render: (ctx: { isFill: boolean; isDuotone: boolean; sw: number }) => React.ReactNode
): React.FC<LoomaIconProps> => {
  const Component: React.FC<LoomaIconProps> = ({
    size,
    weight,
    color = 'currentColor',
    className = '',
    ...rest
  }) => {
    const ctx = useContext(IconContext);
    const resolvedWeight = weight ?? ctx.weight ?? 'regular';
    const resolvedSize = size ?? ctx.size;
    const isBold = resolvedWeight === 'bold';
    const isFill = resolvedWeight === 'fill';
    const isDuotone = resolvedWeight === 'duotone';
    const sw = isBold ? 2.1 : resolvedWeight === 'light' || resolvedWeight === 'thin' ? 1.35 : 1.7;

    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        width={resolvedSize}
        height={resolvedSize}
        fill="none"
        stroke={color}
        strokeWidth={sw}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={`shrink-0 ${className}`.trim()}
        {...rest}
      >
        {render({ isFill, isDuotone, sw })}
      </svg>
    );
  };
  Component.displayName = `LoomaIcon(${displayName})`;
  return Component;
};
