import type { SVGProps } from 'react'

type P = SVGProps<SVGSVGElement> & { size?: number }
const base = ({ size = 24, ...p }: P) => ({
  width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
  strokeWidth: 1.75, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true, ...p,
})

export const IconToday = (p: P) => <svg {...base(p)}><circle cx="12" cy="12" r="9" /><path d="M8 12.5l2.5 2.5L16 9.5" /></svg>
export const IconDumbbell = (p: P) => <svg {...base(p)}><path d="M6.5 7v10M3.5 9.5v5M17.5 7v10M20.5 9.5v5M6.5 12h11" /></svg>
export const IconProgress = (p: P) => <svg {...base(p)}><path d="M4 19h16M7 16v-5M12 16V6M17 16v-8" /></svg>
export const IconTarget = (p: P) => <svg {...base(p)}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></svg>
export const IconBack = (p: P) => <svg {...base({ size: 22, strokeWidth: 1.9, ...p })}><path d="M15 5l-7 7 7 7" /></svg>
export const IconChevron = (p: P) => <svg {...base({ size: 18, strokeWidth: 1.9, ...p })}><path d="M9 5l7 7-7 7" /></svg>
export const IconX = (p: P) => <svg {...base({ size: 20, ...p })}><path d="M6 6l12 12M18 6 6 18" /></svg>
export const IconUp = (p: P) => <svg {...base({ size: 20, ...p })}><path d="m6 15 6-6 6 6" /></svg>
export const IconDown = (p: P) => <svg {...base({ size: 20, ...p })}><path d="m6 9 6 6 6-6" /></svg>
export const IconTrash = (p: P) => <svg {...base({ size: 20, ...p })}><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" /></svg>
export const IconSync = (p: P) => <svg {...base({ size: 18, ...p })}><path d="M20 11a8 8 0 0 0-14.5-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5L20 16M20 20v-4h-4" /></svg>
export const IconSettings = (p: P) => (
  <svg {...base({ size: 22, ...p })}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
  </svg>
)
export const IconDots = (p: P) => (
  <svg width={p.size ?? 18} height={p.size ?? 18} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" />
  </svg>
)
/** Streak bolt, drawn in ink on the accent badge. */
export const IconBolt = (p: P) => <svg {...base({ size: 12, strokeWidth: 2.5, ...p })}><path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" /></svg>
export const IconArrow = ({ dir, ...p }: P & { dir: 'up' | 'down' }) => (
  <svg {...base({ size: 12, strokeWidth: 2.5, ...p })}>{dir === 'down' ? <path d="M12 5v14M6 13l6 6 6-6" /> : <path d="M12 19V5M6 11l6-6 6 6" />}</svg>
)
/** The accent tick used inside ink "done" marks. */
export const Tick = ({ size = 11, width = 3.5 }: { size?: number; width?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
)
