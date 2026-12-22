import React from 'react';
import { createLoomaIcon } from './iconBase';

/* ============================================================================
   LOOMA DOCS PROPRIETARY ICON SET — PART 1: NAVIGATION, ARROWS, CONTROLS, STATUS
   Handcrafted on a uniform 24×24 geometric grid exclusively for Looma Docs.
   ============================================================================ */

export const X = createLoomaIcon('X', () => (
  <path d="M6 6l12 12M18 6L6 18" />
));

export const Plus = createLoomaIcon('Plus', () => (
  <path d="M12 5v14M5 12h14" />
));

export const Minus = createLoomaIcon('Minus', () => (
  <path d="M5 12h14" />
));

export const List = createLoomaIcon('List', () => (
  <path d="M4 7h16M4 12h16M4 17h16" />
));

export const Check = createLoomaIcon('Check', () => (
  <path d="M5 12.5l4.5 4.5L19 7.5" />
));

export const CheckCircle = createLoomaIcon('CheckCircle', ({ isDuotone, isFill }) => (
  <>
    {(isDuotone || isFill) && (
      <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity={isFill ? 0.24 : 0.14} stroke="none" />
    )}
    <circle cx="12" cy="12" r="9" />
    <path d="M8.5 12.3l2.4 2.4 4.8-4.9" />
  </>
));

export const CheckSquare = createLoomaIcon('CheckSquare', ({ isDuotone }) => (
  <>
    {isDuotone && <rect x="4" y="4" width="16" height="16" rx="3" fill="currentColor" fillOpacity="0.14" stroke="none" />}
    <rect x="4" y="4" width="16" height="16" rx="3" />
    <path d="M8.5 12.2l2.3 2.3 4.7-4.7" />
  </>
));

export const PlusCircle = createLoomaIcon('PlusCircle', ({ isDuotone }) => (
  <>
    {isDuotone && <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity="0.14" stroke="none" />}
    <circle cx="12" cy="12" r="9" />
    <path d="M12 8.5v7M8.5 12h7" />
  </>
));

export const PlusSquare = createLoomaIcon('PlusSquare', ({ isDuotone }) => (
  <>
    {isDuotone && <rect x="4" y="4" width="16" height="16" rx="3" fill="currentColor" fillOpacity="0.14" stroke="none" />}
    <rect x="4" y="4" width="16" height="16" rx="3" />
    <path d="M12 8.5v7M8.5 12h7" />
  </>
));

export const StopCircle = createLoomaIcon('StopCircle', ({ isDuotone }) => (
  <>
    {isDuotone && <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity="0.14" stroke="none" />}
    <circle cx="12" cy="12" r="9" />
    <rect x="9" y="9" width="6" height="6" rx="1" fill="currentColor" stroke="none" />
  </>
));

export const CaretDown = createLoomaIcon('CaretDown', () => (
  <path d="M6.5 9.5L12 15l5.5-5.5" />
));

export const CaretUp = createLoomaIcon('CaretUp', () => (
  <path d="M6.5 14.5L12 9l5.5 5.5" />
));

export const CaretLeft = createLoomaIcon('CaretLeft', () => (
  <path d="M14.5 6.5L9 12l5.5 5.5" />
));

export const CaretRight = createLoomaIcon('CaretRight', () => (
  <path d="M9.5 6.5L15 12l-5.5 5.5" />
));

export const CaretDoubleLeft = createLoomaIcon('CaretDoubleLeft', () => (
  <path d="M12.5 7L7.5 12l5 5M17.5 7l-5 5 5 5" />
));

export const CaretDoubleRight = createLoomaIcon('CaretDoubleRight', () => (
  <path d="M6.5 7l5 5-5 5M11.5 7l5 5-5 5" />
));

export const ArrowLeft = createLoomaIcon('ArrowLeft', () => (
  <path d="M19 12H5M11 6l-6 6 6 6" />
));

export const ArrowRight = createLoomaIcon('ArrowRight', () => (
  <path d="M5 12h14M13 6l6 6-6 6" />
));

export const ArrowUp = createLoomaIcon('ArrowUp', () => (
  <path d="M12 19V5M6 11l6-6 6 6" />
));

export const ArrowDown = createLoomaIcon('ArrowDown', () => (
  <path d="M12 5v14M6 13l6 6 6-6" />
));

export const ArrowCounterClockwise = createLoomaIcon('ArrowCounterClockwise', () => (
  <>
    <path d="M4.5 9.5H9.5V4.5" />
    <path d="M5.2 9.5A7.5 7.5 0 1 1 6.7 17.3" />
  </>
));

export const ArrowClockwise = createLoomaIcon('ArrowClockwise', () => (
  <>
    <path d="M19.5 9.5h-5V4.5" />
    <path d="M18.8 9.5a7.5 7.5 0 1 0-1.5 7.8" />
  </>
));

export const ArrowsClockwise = createLoomaIcon('ArrowsClockwise', () => (
  <>
    <path d="M19.5 8.5h-4.5V4" />
    <path d="M18.8 8.5A7.3 7.3 0 0 0 6.2 7.2" />
    <path d="M4.5 15.5H9V20" />
    <path d="M5.2 15.5a7.3 7.3 0 0 0 12.6 1.3" />
  </>
));

export const ArrowsDownUp = createLoomaIcon('ArrowsDownUp', () => (
  <>
    <path d="M8 5v14M5 16l3 3 3-3" />
    <path d="M16 19V5M13 8l3-3 3 3" />
  </>
));

export const ArrowsLeftRight = createLoomaIcon('ArrowsLeftRight', () => (
  <>
    <path d="M19 8H5M8 5L5 8l3 3" />
    <path d="M5 16h14M16 13l3 3-3 3" />
  </>
));

export const ArrowsInLineHorizontal = createLoomaIcon('ArrowsInLineHorizontal', () => (
  <>
    <path d="M12 4v16" />
    <path d="M3 12h6M6.5 9.5L9 12l-2.5 2.5" />
    <path d="M21 12h-6M17.5 9.5L15 12l2.5 2.5" />
  </>
));

export const ArrowsOutLineHorizontal = createLoomaIcon('ArrowsOutLineHorizontal', () => (
  <>
    <path d="M12 4v16" />
    <path d="M9 12H3M5.5 9.5L3 12l2.5 2.5" />
    <path d="M15 12h6M18.5 9.5L21 12l-2.5 2.5" />
  </>
));

export const ArrowsOutLineVertical = createLoomaIcon('ArrowsOutLineVertical', () => (
  <>
    <path d="M4 12h16" />
    <path d="M12 9V3M9.5 5.5L12 3l2.5 2.5" />
    <path d="M12 15v6M9.5 18.5L12 21l2.5-2.5" />
  </>
));

export const ArrowSquareOut = createLoomaIcon('ArrowSquareOut', () => (
  <>
    <path d="M14 4h6v6M20 4l-9 9" />
    <path d="M18 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5" />
  </>
));

export const CornersOut = createLoomaIcon('CornersOut', () => (
  <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
));

export const CornersIn = createLoomaIcon('CornersIn', () => (
  <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
));

export const FrameCorners = createLoomaIcon('FrameCorners', ({ isDuotone }) => (
  <>
    {isDuotone && <rect x="4" y="5" width="16" height="14" rx="2" fill="currentColor" fillOpacity="0.12" stroke="none" />}
    <rect x="4" y="5" width="16" height="14" rx="2" />
    <path d="M8 9h3M8 9v3M16 15h-3M16 15v-3" />
  </>
));

export const House = createLoomaIcon('House', ({ isDuotone }) => (
  <>
    {isDuotone && <path d="M4 10.5L12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19z" fill="currentColor" fillOpacity="0.14" stroke="none" />}
    <path d="M3.5 10.8L12 4l8.5 6.8" />
    <path d="M5.5 9.5V19a1.5 1.5 0 0 0 1.5 1.5h10A1.5 1.5 0 0 0 18.5 19V9.5" />
    <path d="M10 20.5v-5.5h4v5.5" />
  </>
));

export const Info = createLoomaIcon('Info', ({ isDuotone }) => (
  <>
    {isDuotone && <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity="0.14" stroke="none" />}
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11.5v4.5M12 8.2h.01" />
  </>
));

export const Question = createLoomaIcon('Question', ({ isDuotone }) => (
  <>
    {isDuotone && <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity="0.14" stroke="none" />}
    <circle cx="12" cy="12" r="9" />
    <path d="M9.6 9.5a2.5 2.5 0 0 1 4.8.8c0 1.6-2.4 2-2.4 3.5" />
    <path d="M12 16.8h.01" />
  </>
));

export const Warning = createLoomaIcon('Warning', ({ isDuotone }) => (
  <>
    {isDuotone && <path d="M12 4L3.2 19.5h17.6z" fill="currentColor" fillOpacity="0.15" stroke="none" />}
    <path d="M10.7 4.7L3.1 18a1.5 1.5 0 0 0 1.3 2.2h15.2a1.5 1.5 0 0 0 1.3-2.2L13.3 4.7a1.5 1.5 0 0 0-2.6 0z" />
    <path d="M12 10v4.2M12 17.2h.01" />
  </>
));

export const WarningCircle = createLoomaIcon('WarningCircle', ({ isDuotone }) => (
  <>
    {isDuotone && <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity="0.14" stroke="none" />}
    <circle cx="12" cy="12" r="9" />
    <path d="M12 8.2v4.8M12 16.2h.01" />
  </>
));

export const MagnifyingGlass = createLoomaIcon('MagnifyingGlass', ({ isDuotone }) => (
  <>
    {isDuotone && <circle cx="10.8" cy="10.8" r="6.8" fill="currentColor" fillOpacity="0.12" stroke="none" />}
    <circle cx="10.8" cy="10.8" r="6.8" />
    <path d="M16 16l4.2 4.2" />
  </>
));

export const MagnifyingGlassPlus = createLoomaIcon('MagnifyingGlassPlus', ({ isDuotone }) => (
  <>
    {isDuotone && <circle cx="10.8" cy="10.8" r="6.8" fill="currentColor" fillOpacity="0.12" stroke="none" />}
    <circle cx="10.8" cy="10.8" r="6.8" />
    <path d="M16 16l4.2 4.2M10.8 8v5.6M8 10.8h5.6" />
  </>
));

export const Eye = createLoomaIcon('Eye', ({ isDuotone }) => (
  <>
    {isDuotone && <path d="M2.5 12s3.8-6 9.5-6 9.5 6 9.5 6-3.8 6-9.5 6-9.5-6-9.5-6z" fill="currentColor" fillOpacity="0.12" stroke="none" />}
    <path d="M2.5 12s3.8-6 9.5-6 9.5 6 9.5 6-3.8 6-9.5 6-9.5-6-9.5-6z" />
    <circle cx="12" cy="12" r="2.7" />
  </>
));

export const GearSix = createLoomaIcon('GearSix', ({ isDuotone }) => (
  <>
    {isDuotone && <circle cx="12" cy="12" r="6.5" fill="currentColor" fillOpacity="0.12" stroke="none" />}
    <circle cx="12" cy="12" r="3" />
    <path d="M12 3v2.2M12 18.8V21M4.2 7.5l1.9 1.1M17.9 15.4l1.9 1.1M4.2 16.5l1.9-1.1M17.9 8.6l1.9-1.1" />
    <circle cx="12" cy="12" r="6.8" strokeDasharray="3.2 2.4" />
  </>
));

export const Sliders = createLoomaIcon('Sliders', () => (
  <>
    <path d="M7 4v16M12 4v16M17 4v16" />
    <circle cx="7" cy="9" r="2" fill="currentColor" />
    <circle cx="12" cy="15" r="2" fill="currentColor" />
    <circle cx="17" cy="10" r="2" fill="currentColor" />
  </>
));

export const SlidersHorizontal = createLoomaIcon('SlidersHorizontal', () => (
  <>
    <path d="M4 7h16M4 12h16M4 17h16" />
    <circle cx="9" cy="7" r="2" fill="currentColor" />
    <circle cx="15" cy="12" r="2" fill="currentColor" />
    <circle cx="10" cy="17" r="2" fill="currentColor" />
  </>
));

export const Clock = createLoomaIcon('Clock', ({ isDuotone }) => (
  <>
    {isDuotone && <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity="0.14" stroke="none" />}
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7.5V12l3 2" />
  </>
));

export const ClockCounterClockwise = createLoomaIcon('ClockCounterClockwise', ({ isDuotone }) => (
  <>
    {isDuotone && <circle cx="12.5" cy="12" r="8" fill="currentColor" fillOpacity="0.12" stroke="none" />}
    <path d="M4 9.5h4.5V5" />
    <path d="M4.8 9.5A8 8 0 1 1 5.7 16.5" />
    <path d="M12 8v4.2l2.8 1.8" />
  </>
));

export const CalendarBlank = createLoomaIcon('CalendarBlank', ({ isDuotone }) => (
  <>
    {isDuotone && <rect x="4" y="5.5" width="16" height="4" fill="currentColor" fillOpacity="0.18" stroke="none" />}
    <rect x="4" y="5.5" width="16" height="14.5" rx="2" />
    <path d="M4 9.8h16M8.5 3.5v3.5M15.5 3.5v3.5" />
  </>
));

export const LockKey = createLoomaIcon('LockKey', ({ isDuotone }) => (
  <>
    {isDuotone && <rect x="5" y="10.5" width="14" height="9.5" rx="2" fill="currentColor" fillOpacity="0.14" stroke="none" />}
    <rect x="5" y="10.5" width="14" height="9.5" rx="2" />
    <path d="M8.5 10.5V7.8a3.5 3.5 0 0 1 7 0v2.7" />
    <circle cx="12" cy="14.8" r="1.1" fill="currentColor" stroke="none" />
    <path d="M12 15.8v1.8" />
  </>
));

export const ShieldCheck = createLoomaIcon('ShieldCheck', ({ isDuotone }) => (
  <>
    {isDuotone && <path d="M12 3.5l7.5 3v5.4c0 4.5-3.2 7.5-7.5 8.8-4.3-1.3-7.5-4.3-7.5-8.8V6.5z" fill="currentColor" fillOpacity="0.14" stroke="none" />}
    <path d="M12 3.5l7.5 3v5.4c0 4.5-3.2 7.5-7.5 8.8-4.3-1.3-7.5-4.3-7.5-8.8V6.5z" />
    <path d="M8.8 12.2l2.2 2.2 4.4-4.5" />
  </>
));

export const SealCheck = createLoomaIcon('SealCheck', ({ isDuotone }) => (
  <>
    {isDuotone && <circle cx="12" cy="12" r="8.5" fill="currentColor" fillOpacity="0.14" stroke="none" />}
    <path d="M12 3l2.2 1.6 2.7-.2 1.1 2.5 2.3 1.4-.4 2.7 1.3 2.4-1.7 2.1.1 2.7-2.6.9-1.4 2.3-2.6-.5-2.5 1.2-2-1.8-2.7.1-.9-2.6-2.2-1.4.5-2.7-1.2-2.4 1.8-2-.2-2.7 2.6-.9L9.8 3z" />
    <path d="M8.8 12.3l2.2 2.2 4.3-4.6" />
  </>
));

export const CloudCheck = createLoomaIcon('CloudCheck', ({ isDuotone }) => (
  <>
    {isDuotone && <path d="M7.5 18h9.8a4.2 4.2 0 0 0 .8-8.3A5.8 5.8 0 0 0 6.8 8.4 4 4 0 0 0 7.5 18z" fill="currentColor" fillOpacity="0.14" stroke="none" />}
    <path d="M7.5 18h9.8a4.2 4.2 0 0 0 .8-8.3A5.8 5.8 0 0 0 6.8 8.4 4 4 0 0 0 7.5 18z" />
    <path d="M9.5 13.5l2 2 3.8-4" />
  </>
));

export const SunHorizon = createLoomaIcon('SunHorizon', ({ isDuotone }) => (
  <>
    {isDuotone && <path d="M7.5 15a4.5 4.5 0 0 1 9 0z" fill="currentColor" fillOpacity="0.18" stroke="none" />}
    <path d="M3 16h18M6 19h12" />
    <path d="M7.5 16a4.5 4.5 0 0 1 9 0" />
    <path d="M12 5.5v2.2M6.3 8.8l1.6 1.6M17.7 8.8l-1.6 1.6" />
  </>
));

export const MoonStars = createLoomaIcon('MoonStars', ({ isDuotone }) => (
  <>
    {isDuotone && <path d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10z" fill="currentColor" fillOpacity="0.16" stroke="none" />}
    <path d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10z" />
    <path d="M16.5 5v3M15 6.5h3M19.8 9v1.8M18.9 9.9h1.8" />
  </>
));

export const Desktop = createLoomaIcon('Desktop', ({ isDuotone }) => (
  <>
    {isDuotone && <rect x="3.5" y="4.5" width="17" height="11.5" rx="2" fill="currentColor" fillOpacity="0.14" stroke="none" />}
    <rect x="3.5" y="4.5" width="17" height="11.5" rx="2" />
    <path d="M8.5 19.5h7M12 16v3.5" />
  </>
));

export const Monitor = createLoomaIcon('Monitor', ({ isDuotone }) => (
  <>
    {isDuotone && <rect x="3.5" y="4.5" width="17" height="11.5" rx="2" fill="currentColor" fillOpacity="0.14" stroke="none" />}
    <rect x="3.5" y="4.5" width="17" height="11.5" rx="2" />
    <path d="M9 19.5h6M12 16v3.5" />
  </>
));

export const Keyboard = createLoomaIcon('Keyboard', ({ isDuotone }) => (
  <>
    {isDuotone && <rect x="3" y="6" width="18" height="12" rx="2" fill="currentColor" fillOpacity="0.14" stroke="none" />}
    <rect x="3" y="6" width="18" height="12" rx="2" />
    <path d="M6.5 10h1M10 10h1M13.5 10h1M17 10h1M7.5 14h9" />
  </>
));

export const GlobeHemisphereWest = createLoomaIcon('GlobeHemisphereWest', ({ isDuotone }) => (
  <>
    {isDuotone && <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity="0.14" stroke="none" />}
    <circle cx="12" cy="12" r="9" />
    <path d="M3.5 12h17M12 3c2.8 2.6 2.8 15.4 0 18M12 3c-2.8 2.6-2.8 15.4 0 18" />
  </>
));

export const UserCircle = createLoomaIcon('UserCircle', ({ isDuotone }) => (
  <>
    {isDuotone && <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity="0.14" stroke="none" />}
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="9.5" r="2.8" />
    <path d="M6.8 18.2a6 6 0 0 1 10.4 0" />
  </>
));

export const Users = createLoomaIcon('Users', ({ isDuotone }) => (
  <>
    {isDuotone && <circle cx="9.5" cy="8.5" r="3" fill="currentColor" fillOpacity="0.16" stroke="none" />}
    <circle cx="9.5" cy="8.5" r="3" />
    <path d="M4 19a5.5 5.5 0 0 1 11 0" />
    <circle cx="16.5" cy="9.5" r="2.2" />
    <path d="M16.5 14.2a4.3 4.3 0 0 1 3.8 4.3" />
  </>
));

export const UsersThree = createLoomaIcon('UsersThree', ({ isDuotone }) => (
  <>
    {isDuotone && <circle cx="12" cy="8.2" r="2.8" fill="currentColor" fillOpacity="0.18" stroke="none" />}
    <circle cx="12" cy="8.2" r="2.8" />
    <path d="M7.5 19a4.5 4.5 0 0 1 9 0" />
    <circle cx="5.8" cy="10.2" r="2" />
    <path d="M2.5 18.5a3.5 3.5 0 0 1 4.2-3.3" />
    <circle cx="18.2" cy="10.2" r="2" />
    <path d="M21.5 18.5a3.5 3.5 0 0 0-4.2-3.3" />
  </>
));

export const AddressBook = createLoomaIcon('AddressBook', ({ isDuotone }) => (
  <>
    {isDuotone && <rect x="5" y="3.5" width="14" height="17" rx="2" fill="currentColor" fillOpacity="0.14" stroke="none" />}
    <rect x="5" y="3.5" width="14" height="17" rx="2" />
    <path d="M3.5 8h2.5M3.5 12h2.5M3.5 16h2.5" />
    <circle cx="12.5" cy="10" r="2.2" />
    <path d="M9.2 16.5a3.5 3.5 0 0 1 6.6 0" />
  </>
));

export const Headset = createLoomaIcon('Headset', ({ isDuotone }) => (
  <>
    {isDuotone && <rect x="4" y="12" width="3.5" height="6" rx="1.5" fill="currentColor" fillOpacity="0.18" stroke="none" />}
    <path d="M4.5 13v-1a7.5 7.5 0 0 1 15 0v1" />
    <rect x="4" y="12" width="3.5" height="6" rx="1.5" />
    <rect x="16.5" y="12" width="3.5" height="6" rx="1.5" />
    <path d="M18.5 18v1a2 2 0 0 1-2 2h-3.5" />
  </>
));

export const GraduationCap = createLoomaIcon('GraduationCap', ({ isDuotone }) => (
  <>
    {isDuotone && <path d="M2.5 9.5L12 5l9.5 4.5L12 14z" fill="currentColor" fillOpacity="0.16" stroke="none" />}
    <path d="M2.5 9.5L12 5l9.5 4.5L12 14z" />
    <path d="M6.5 11.5v4.8c0 1.4 2.5 2.7 5.5 2.7s5.5-1.3 5.5-2.7v-4.8" />
    <path d="M20.5 10.5v5.5" />
  </>
));

export const LightbulbFilament = createLoomaIcon('LightbulbFilament', ({ isDuotone }) => (
  <>
    {isDuotone && <circle cx="12" cy="10" r="5.5" fill="currentColor" fillOpacity="0.15" stroke="none" />}
    <path d="M9 17.5h6M9.8 20.5h4.4" />
    <path d="M9 15.2c-1.8-1.1-3-3-3-5.2a6 6 0 1 1 12 0c0 2.2-1.2 4.1-3 5.2v2.3H9v-2.3z" />
    <path d="M12 15v-3.5M10.2 9.8L12 11.5l1.8-1.7" />
  </>
));

export const Lightning = createLoomaIcon('Lightning', ({ isDuotone }) => (
  <>
    {isDuotone && <path d="M13.5 3L5.5 13.5h6L10.5 21l8-10.5h-6z" fill="currentColor" fillOpacity="0.18" stroke="none" />}
    <path d="M13.5 3L5.5 13.5h6L10.5 21l8-10.5h-6z" />
  </>
));

export const Sparkle = createLoomaIcon('Sparkle', ({ isDuotone }) => (
  <>
    {isDuotone && <path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z" fill="currentColor" fillOpacity="0.16" stroke="none" />}
    <path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z" />
  </>
));

export const Star = createLoomaIcon('Star', ({ isDuotone, isFill }) => (
  <>
    {(isDuotone || isFill) && (
      <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.9z" fill="currentColor" fillOpacity={isFill ? 0.9 : 0.16} stroke="none" />
    )}
    <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.9z" />
  </>
));

export const Smiley = createLoomaIcon('Smiley', ({ isDuotone }) => (
  <>
    {isDuotone && <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity="0.14" stroke="none" />}
    <circle cx="12" cy="12" r="9" />
    <circle cx="9.2" cy="10" r="0.8" fill="currentColor" />
    <circle cx="14.8" cy="10" r="0.8" fill="currentColor" />
    <path d="M8.8 14.5a4 4 0 0 0 6.4 0" />
  </>
));

export const SmileySad = createLoomaIcon('SmileySad', ({ isDuotone }) => (
  <>
    {isDuotone && <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity="0.14" stroke="none" />}
    <circle cx="12" cy="12" r="9" />
    <circle cx="9.2" cy="10" r="0.8" fill="currentColor" />
    <circle cx="14.8" cy="10" r="0.8" fill="currentColor" />
    <path d="M8.8 16a4 4 0 0 1 6.4 0" />
  </>
));

export const Square = createLoomaIcon('Square', ({ isDuotone }) => (
  <>
    {isDuotone && <rect x="4.5" y="4.5" width="15" height="15" rx="2" fill="currentColor" fillOpacity="0.14" stroke="none" />}
    <rect x="4.5" y="4.5" width="15" height="15" rx="2" />
  </>
));

export const Circle = createLoomaIcon('Circle', ({ isDuotone }) => (
  <>
    {isDuotone && <circle cx="12" cy="12" r="8.5" fill="currentColor" fillOpacity="0.14" stroke="none" />}
    <circle cx="12" cy="12" r="8.5" />
  </>
));

export const ShareNetwork = createLoomaIcon('ShareNetwork', ({ isDuotone }) => (
  <>
    {isDuotone && <circle cx="6.5" cy="12" r="2.5" fill="currentColor" fillOpacity="0.2" stroke="none" />}
    <circle cx="6.5" cy="12" r="2.5" />
    <circle cx="17.5" cy="6.5" r="2.5" />
    <circle cx="17.5" cy="17.5" r="2.5" />
    <path d="M8.7 10.9l6.6-3.3M8.7 13.1l6.6 3.3" />
  </>
));

export const PaperPlaneTilt = createLoomaIcon('PaperPlaneTilt', ({ isDuotone }) => (
  <>
    {isDuotone && <path d="M20 4L3.5 10.5l6.8 2.5 2.5 6.8z" fill="currentColor" fillOpacity="0.15" stroke="none" />}
    <path d="M20 4L3.5 10.5l6.8 2.5 2.5 6.8z" />
    <path d="M10.3 13l9.7-9" />
  </>
));

export const EnvelopeSimple = createLoomaIcon('EnvelopeSimple', ({ isDuotone }) => (
  <>
    {isDuotone && <rect x="3.5" y="5.5" width="17" height="13" rx="2" fill="currentColor" fillOpacity="0.14" stroke="none" />}
    <rect x="3.5" y="5.5" width="17" height="13" rx="2" />
    <path d="M4.2 6.8L12 12.8l7.8-6" />
  </>
));

export const ChatText = createLoomaIcon('ChatText', ({ isDuotone }) => (
  <>
    {isDuotone && <path d="M4 5.5h16a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5H9l-5 3.5V7A1.5 1.5 0 0 1 5.5 5.5z" fill="currentColor" fillOpacity="0.14" stroke="none" />}
    <path d="M5.5 5.5h13A1.5 1.5 0 0 1 20 7v9a1.5 1.5 0 0 1-1.5 1.5H9l-4.5 3V7A1.5 1.5 0 0 1 6 5.5z" />
    <path d="M8.5 10h7M8.5 13.5h5" />
  </>
));

export const ChatCenteredText = createLoomaIcon('ChatCenteredText', ({ isDuotone }) => (
  <>
    {isDuotone && <path d="M4 5.5h16v11.5h-5.5L12 20l-2.5-3H4z" fill="currentColor" fillOpacity="0.14" stroke="none" />}
    <path d="M5.5 5.5h13A1.5 1.5 0 0 1 20 7v8.5a1.5 1.5 0 0 1-1.5 1.5H14l-2 3-2-3H5.5A1.5 1.5 0 0 1 4 15.5V7a1.5 1.5 0 0 1 1.5-1.5z" />
    <path d="M8.5 10h7M9.5 13.2h5" />
  </>
));

export const ChatsTeardrop = createLoomaIcon('ChatsTeardrop', ({ isDuotone }) => (
  <>
    {isDuotone && <circle cx="10" cy="11" r="6" fill="currentColor" fillOpacity="0.14" stroke="none" />}
    <path d="M10 17H5.5v-4.5a6 6 0 1 1 4.5 4.5z" />
    <path d="M15.8 9.2A5.5 5.5 0 0 1 19.5 14.5V19h-4.5a5.5 5.5 0 0 1-4.8-2.8" />
  </>
));

export const Microphone = createLoomaIcon('Microphone', ({ isDuotone }) => (
  <>
    {isDuotone && <rect x="9" y="3.5" width="6" height="10" rx="3" fill="currentColor" fillOpacity="0.16" stroke="none" />}
    <rect x="9" y="3.5" width="6" height="10" rx="3" />
    <path d="M6 10.5a6 6 0 0 0 12 0M12 16.5v4M9 20.5h6" />
  </>
));

export const SpeakerHigh = createLoomaIcon('SpeakerHigh', ({ isDuotone }) => (
  <>
    {isDuotone && <path d="M4.5 9.5h3.8l4.7-4v13l-4.7-4H4.5z" fill="currentColor" fillOpacity="0.16" stroke="none" />}
    <path d="M4.5 9.5h3.8l4.7-4v13l-4.7-4H4.5z" />
    <path d="M16 9a4.2 4.2 0 0 1 0 6M18.6 6.5a7.5 7.5 0 0 1 0 11" />
  </>
));

export const Translate = createLoomaIcon('Translate', () => (
  <>
    <path d="M4 6.5h9M8.5 4.5v2M11.5 6.5c-.7 3.2-2.8 6-6.5 7.5M6.5 9.2c1.2 1.8 3 3.4 5 4.3" />
    <path d="M13.5 19.5l3.2-8.5 3.3 8.5M14.5 17h4.5" />
  </>
));

export const Trash = createLoomaIcon('Trash', ({ isDuotone }) => (
  <>
    {isDuotone && <path d="M6.5 7h11l-.8 12.5H7.3z" fill="currentColor" fillOpacity="0.14" stroke="none" />}
    <path d="M4.5 6.5h15M9.5 4h5M6.5 6.5l.8 12.5a1.5 1.5 0 0 0 1.5 1.4h6.4a1.5 1.5 0 0 0 1.5-1.4l.8-12.5" />
    <path d="M10.2 10.5v6M13.8 10.5v6" />
  </>
));

export const UploadSimple = createLoomaIcon('UploadSimple', () => (
  <>
    <path d="M12 15.5V4.5M7.5 9L12 4.5 16.5 9" />
    <path d="M4.5 15.5v3a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-3" />
  </>
));
