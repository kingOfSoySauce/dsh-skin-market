import type { ReactElement } from 'react'

/**
 * The market mark. The geometry is the circular site-tab badge from
 * site/public/favicon.svg: a disc with the t-shirt silhouette knocked out. The
 * original shoulders keep the rim intact at 16px. The whale fluke is part
 * of the shirt hem, so the same silhouette works in the host’s single ink.
 * assets/icon.svg ships the same path, so the plugin page and the public tab
 * show one icon. The inline SVG paints with currentColor only, which lets the
 * DSH settings navigation own the light/dark text color.
 */
export const MARKET_MARK_VIEWBOX = '0 0 256 256'

/** Outer disc subpath, identical to the first subpath of site/public/favicon.svg. */
export const MARKET_MARK_CIRCLE_D = 'M128 0 A128 128 0 1 0 128 256 A128 128 0 1 0 128 0 Z'

/** T-shirt silhouette, identical to the knocked-out subpath of site/public/favicon.svg. */
export const MARKET_MARK_SHIRT_D = 'M 205.96 68.46 L 185.42 61.62 L 164.89 54.8 L 164.4 54.66 L 163.91 54.6 L 163.41 54.56 L 162.92 54.58 L 162.41 54.65 L 161.91 54.76 L 161.42 54.91 L 160.94 55.11 L 160.47 55.34 L 160.02 55.59 L 159.58 55.89 L 159.16 56.22 L 158.76 56.57 L 158.39 56.95 L 158.06 57.36 L 157.75 57.77 L 157.49 58.21 L 157.26 58.68 L 157.06 59.14 L 156.92 59.63 L 155.94 62.77 L 154.63 65.79 L 153 68.65 L 151.05 71.31 L 148.82 73.74 L 146.35 75.9 L 143.65 77.78 L 140.75 79.35 L 137.7 80.59 L 134.53 81.5 L 131.28 82.04 L 128 82.21 L 124.72 82.04 L 121.47 81.5 L 118.3 80.59 L 115.25 79.35 L 112.35 77.78 L 109.65 75.9 L 107.18 73.74 L 104.95 71.31 L 103 68.65 L 101.37 65.79 L 100.06 62.77 L 99.08 59.63 L 98.94 59.14 L 98.74 58.68 L 98.51 58.21 L 98.25 57.77 L 97.94 57.36 L 97.61 56.95 L 97.24 56.57 L 96.84 56.22 L 96.42 55.89 L 95.98 55.59 L 95.53 55.34 L 95.06 55.11 L 94.58 54.91 L 94.09 54.76 L 93.59 54.65 L 93.08 54.58 L 92.59 54.56 L 92.09 54.6 L 91.6 54.66 L 91.11 54.8 L 70.58 61.62 L 50.04 68.46 L 49.21 68.76 L 48.41 69.11 L 47.62 69.5 L 46.87 69.94 L 46.14 70.43 L 45.43 70.96 L 44.76 71.53 L 44.13 72.13 L 43.53 72.78 L 42.97 73.46 L 42.45 74.16 L 41.97 74.91 L 41.55 75.67 L 41.16 76.46 L 40.83 77.27 L 40.54 78.1 L 40.29 78.94 L 40.11 79.8 L 39.97 80.67 L 39.87 81.54 L 39.84 82.42 L 39.85 83.31 L 39.92 84.18 L 40.04 85.06 L 41.78 95.4 L 43.51 105.76 L 43.59 106.19 L 43.69 106.62 L 43.83 107.04 L 43.98 107.44 L 44.17 107.85 L 44.38 108.23 L 44.6 108.62 L 44.85 108.98 L 45.12 109.32 L 45.41 109.65 L 45.71 109.96 L 46.03 110.25 L 46.38 110.53 L 46.74 110.79 L 47.11 111.02 L 47.5 111.23 L 47.89 111.41 L 48.31 111.57 L 48.71 111.71 L 49.14 111.83 L 49.57 111.91 L 50 111.98 L 50.44 112.02 L 50.88 112.03 L 64.11 112.03 L 77.33 112.03 L 77.33 149.27 L 77.33 186.53 L 77.38 187.75 L 77.53 188.95 L 77.77 190.11 L 78.1 191.23 L 78.51 192.32 L 79 193.37 L 79.57 194.38 L 80.22 195.33 L 80.93 196.22 L 81.72 197.05 L 82.55 197.84 L 83.44 198.55 L 84.4 199.2 L 85.4 199.77 L 86.45 200.26 L 87.54 200.67 L 88.66 201 L 89.82 201.24 L 91.02 201.38 L 92.24 201.44 L 116 201.44 C 117 185 110 179 100 173 Q 85 165 85 135 C 96 145 114 136 128 156 C 142 136 160 145 171 135 Q 171 165 156 173 C 146 179 139 185 140 201.44 L 163.76 201.44 L 164.74 201.4 L 165.71 201.31 L 166.67 201.15 L 167.63 200.93 L 168.55 200.65 L 169.47 200.3 L 170.35 199.9 L 171.22 199.44 L 172.05 198.92 L 172.83 198.35 L 173.59 197.74 L 174.31 197.07 L 174.97 196.36 L 175.58 195.6 L 176.15 194.82 L 176.67 193.98 L 177.13 193.12 L 177.53 192.24 L 177.88 191.32 L 178.16 190.4 L 178.38 189.45 L 178.54 188.48 L 178.63 187.51 L 178.67 186.53 L 178.67 149.27 L 178.67 112.03 L 191.89 112.03 L 205.12 112.03 L 205.56 112.02 L 206 111.98 L 206.43 111.91 L 206.86 111.83 L 207.29 111.71 L 207.69 111.57 L 208.11 111.41 L 208.5 111.23 L 208.89 111.02 L 209.26 110.79 L 209.62 110.53 L 209.97 110.25 L 210.29 109.96 L 210.59 109.65 L 210.88 109.32 L 211.15 108.98 L 211.4 108.62 L 211.62 108.23 L 211.83 107.85 L 212.02 107.44 L 212.17 107.04 L 212.31 106.62 L 212.41 106.19 L 212.49 105.76 L 214.22 95.4 L 215.96 85.06 L 216.08 84.18 L 216.15 83.31 L 216.16 82.42 L 216.13 81.54 L 216.03 80.67 L 215.89 79.8 L 215.71 78.94 L 215.46 78.1 L 215.17 77.27 L 214.84 76.46 L 214.45 75.67 L 214.03 74.91 L 213.55 74.16 L 213.03 73.46 L 212.47 72.78 L 211.87 72.13 L 211.24 71.53 L 210.57 70.96 L 209.86 70.43 L 209.13 69.94 L 208.38 69.5 L 207.59 69.11 L 206.79 68.76 L 205.96 68.46 Z'

/** Canonical path data: exactly the `d` attribute used by site/public/favicon.svg and assets/icon.svg. */
export const MARKET_MARK_PATH = `${MARKET_MARK_CIRCLE_D} ${MARKET_MARK_SHIRT_D}`

/**
 * duotone mirrors the site tab icon: the disc is inked with currentColor and the
 * t-shirt is a knockout, so the page background supplies the second tone.
 * mono draws a ring around the glyph in a single ink and works on any background.
 */
export type MarketMarkTone = 'duotone' | 'mono'

export interface MarketMarkProps {
  /** Rendered width and height in CSS pixels; the host settings nav renders 16. */
  size?: number
  /** The settings shell marks the active section; forwarded as data-active. */
  active?: boolean
  /** Rendering style, defaults to the favicon-style duotone badge. */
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
      {tone === 'mono' ? (
        <>
          <circle cx="128" cy="128" r="123" fill="none" stroke="currentColor" strokeWidth="8" />
          <path d={MARKET_MARK_SHIRT_D} fill="currentColor" />
        </>
      ) : (
        <path d={MARKET_MARK_PATH} fill="currentColor" fillRule="evenodd" />
      )}
    </svg>
  )
}