import type { ReactElement } from 'react'

/**
 * The market mark: a circular ring around the brand's t-shirt glyph.
 *
 * The glyph is the clean Lucide shirt outline the site mark was built from
 * (ops brand notes: "轮廓：Lucide shirt (ISC)"), so it stays sharp at 16px.
 * The old tab icon was traced from a bitmap and made both the padding and the
 * curve noise visible at nav size; this geometry keeps the content near the
 * circle edge instead and drops the heavy filled disc entirely.
 */
export const MARKET_MARK_VIEWBOX = '0 0 256 256'

/** Ring geometry, also used verbatim by assets/icon.svg and site/public/favicon.svg. */
export const MARKET_MARK_RING = {
  cx: 128,
  cy: 128,
  radius: 114,
  strokeWidth: 18,
  duotoneOpacity: 0.55,
} as const

/** Clean Lucide shirt outline (ISC), centered in the dark/light ring at 8.8x. */
export const MARKET_MARK_SHIRT_PATH = 'M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z'

export const MARKET_MARK_SHIRT_TRANSFORM = 'translate(27.2 26.528) scale(8.4)'

/** Paint modes: duotone mirrors the site's lighter ring, mono is one ink. */
export type MarketMarkTone = 'duotone' | 'mono'

export interface MarketMarkProps {
  /** Rendered square edge in CSS pixels; the host settings nav renders 16. */
  size?: number
  /** The settings shell marks the active section; forwarded as data-active. */
  active?: boolean
  /** Ring treatment, defaults to the two-tone site badge. */
  tone?: MarketMarkTone
}

export function MarketMark({ size = 16, active, tone = 'duotone' }: MarketMarkProps): ReactElement {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={MARKET_MARK_VIEWBOX}
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      data-tone={tone}
      data-active={active === undefined ? undefined : String(active)}
    >
      <circle
        cx={MARKET_MARK_RING.cx}
        cy={MARKET_MARK_RING.cy}
        r={MARKET_MARK_RING.radius}
        fill="none"
        stroke="currentColor"
        strokeWidth={MARKET_MARK_RING.strokeWidth}
        opacity={tone === 'mono' ? 1 : MARKET_MARK_RING.duotoneOpacity}
      />
      <path d={MARKET_MARK_SHIRT_PATH} transform={MARKET_MARK_SHIRT_TRANSFORM} fill="currentColor" />
    </svg>
  )
}