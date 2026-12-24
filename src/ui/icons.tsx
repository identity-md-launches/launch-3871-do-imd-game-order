import type { ReactNode } from 'react';

const Svg = ({ children, size = 24 }: { children: ReactNode; size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

export const PauseIcon = () => (
  <Svg>
    <path d="M8 5v14M16 5v14" strokeWidth="4" />
  </Svg>
);
export const SoundIcon = ({ muted }: { muted: boolean }) => (
  <Svg>
    <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" />
    {muted ? <path d="M16 9.5l5 5M21 9.5l-5 5" /> : <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.3 6.5a8 8 0 0 1 0 11" />}
  </Svg>
);
export const EyeIcon = ({ phase }: { phase: 'asleep' | 'restless' | 'awake' }) => (
  <Svg>
    {phase === 'asleep' && <path d="M3 10c4.5 6 13.5 6 18 0M6 14.5l-1.5 2.5M12 15.500v3M18 14.500l1.500 2.500" />}
    {phase === 'restless' && (
      <>
        <path d="M3 12c4.500 6 13.500 6 18 0M3 12h18" />
        <path d="M9.500 12.500a2.500 2.500 0 0 0 5 0" fill="currentColor" />
      </>
    )}
    {phase === 'awake' && (
      <>
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="2.600" fill="currentColor" />
      </>
    )}
  </Svg>
);
export const DropIcon = () => (
  <Svg>
    <path d="M12 3c3.500 4.500 6 7.500 6 11a6 6 0 0 1-12 0c0-3.500 2.500-6.500 6-11z" fill="currentColor" />
  </Svg>
);

const LEVEL_ART: Record<string, ReactNode> = {
  snore: <path d="M4 6h7l-7 8h7M14 12h6l-6 7h6" />,
  foot: (
    <>
      <path d="M8 10c-1 4 0 5 0 8a3 3 0 0 0 6 0c0-3 3-4 3-8" />
      <path d="M7.500 6.500v.5M11 4.500v1M14.300 5v1M17.300 6.800v.5" strokeWidth="3.400" />
    </>
  ),
  phone: (
    <>
      <rect x="7" y="3" width="10" height="18" rx="2.500" />
      <path d="M10.500 18h3" />
    </>
  ),
  cat: (
    <>
      <path d="M5 11V4l4 3h6l4-3v7a7 7 0 0 1-14 1z" />
      <path d="M9.500 11.500v.5M14.500 11.500v.5" strokeWidth="3" />
    </>
  ),
  fan: (
    <>
      <circle cx="12" cy="10" r="7.500" />
      <path d="M12 10c0-3 1-5 3-5M12 10c3 0 5 1 5 3M12 10c0 3-1 5-3 5M12 10c-3 0-5-1-5-3M12 17.500V21M8 21h8" />
    </>
  ),
  ear: <path d="M7 10a5.500 5.500 0 0 1 11 0c0 4-4 4.500-4 8a3 3 0 0 1-5.500 1.500M10.500 10.500a2 2 0 0 1 4 0c0 1.500-2 2-2 3.500" />,
  moon: <path d="M19 14.500A8 8 0 0 1 9.500 5a8 8 0 1 0 9.500 9.500z" />,
};
export const LevelIcon = ({ name }: { name: string }) => <Svg size={26}>{LEVEL_ART[name] ?? LEVEL_ART.moon}</Svg>;
