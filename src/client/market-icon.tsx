import type { ReactElement } from 'react'

/**
 * The market mark. The geometry is the circular site-tab badge from
 * site/public/favicon.svg: a disc with the t-shirt silhouette knocked out. The
 * span below scales that silhouette towards the rim without changing the mark.
 * assets/icon.svg ships the same path, so the plugin page and the public tab
 * show one icon. The inline SVG paints with currentColor only, which lets the
 * DSH settings navigation own the light/dark text color.
 */
export const MARKET_MARK_VIEWBOX = '0 0 256 256'

/** Outer disc subpath, identical to the first subpath of site/public/favicon.svg. */
export const MARKET_MARK_CIRCLE_D = 'M128 0 A128 128 0 1 0 128 256 A128 128 0 1 0 128 0 Z'

/** T-shirt silhouette, identical to the knocked-out subpath of site/public/favicon.svg. */
export const MARKET_MARK_SHIRT_D = 'M 225.45 53.57 L 199.77 45.03 L 174.11 36.51 L 173.5 36.33 L 172.89 36.24 L 172.27 36.2 L 171.65 36.23 L 171.01 36.32 L 170.38 36.45 L 169.77 36.64 L 169.18 36.88 L 168.59 37.17 L 168.02 37.49 L 167.47 37.87 L 166.95 38.27 L 166.45 38.71 L 165.99 39.19 L 165.57 39.69 L 165.19 40.22 L 164.86 40.77 L 164.57 41.35 L 164.32 41.93 L 164.15 42.54 L 162.93 46.47 L 161.29 50.24 L 159.25 53.82 L 156.81 57.14 L 154.03 60.17 L 150.94 62.88 L 147.56 65.23 L 143.94 67.19 L 140.12 68.74 L 136.16 69.87 L 132.1 70.55 L 128 70.77 L 123.9 70.55 L 119.84 69.87 L 115.88 68.74 L 112.06 67.19 L 108.44 65.23 L 105.06 62.88 L 101.97 60.17 L 99.19 57.14 L 96.75 53.82 L 94.71 50.24 L 93.07 46.47 L 91.85 42.54 L 91.68 41.93 L 91.43 41.35 L 91.14 40.77 L 90.81 40.22 L 90.43 39.69 L 90.01 39.19 L 89.55 38.71 L 89.05 38.27 L 88.53 37.87 L 87.98 37.49 L 87.41 37.17 L 86.82 36.88 L 86.23 36.64 L 85.62 36.45 L 84.99 36.32 L 84.36 36.23 L 83.73 36.2 L 83.11 36.24 L 82.5 36.33 L 81.89 36.51 L 56.23 45.03 L 30.55 53.57 L 29.52 53.95 L 28.52 54.38 L 27.53 54.88 L 26.59 55.43 L 25.67 56.04 L 24.79 56.7 L 23.95 57.41 L 23.17 58.17 L 22.41 58.98 L 21.72 59.82 L 21.06 60.71 L 20.47 61.63 L 19.93 62.59 L 19.45 63.58 L 19.03 64.59 L 18.67 65.62 L 18.37 66.68 L 18.13 67.75 L 17.96 68.84 L 17.84 69.93 L 17.8 71.03 L 17.81 72.13 L 17.9 73.22 L 18.05 74.32 L 20.22 87.26 L 22.38 100.2 L 22.48 100.74 L 22.61 101.28 L 22.79 101.8 L 22.98 102.31 L 23.21 102.81 L 23.47 103.29 L 23.74 103.77 L 24.06 104.22 L 24.4 104.66 L 24.76 105.06 L 25.14 105.45 L 25.54 105.82 L 25.98 106.16 L 26.43 106.48 L 26.89 106.77 L 27.37 107.03 L 27.86 107.27 L 28.39 107.47 L 28.89 107.64 L 29.43 107.79 L 29.97 107.89 L 30.5 107.98 L 31.05 108.02 L 31.6 108.03 L 48.13 108.03 L 64.66 108.03 L 64.66 154.59 L 64.66 201.17 L 64.72 202.69 L 64.91 204.18 L 65.22 205.63 L 65.62 207.04 L 66.14 208.4 L 66.75 209.71 L 67.46 210.97 L 68.27 212.16 L 69.16 213.27 L 70.15 214.32 L 71.19 215.3 L 72.31 216.19 L 73.49 217 L 74.76 217.71 L 76.06 218.32 L 77.42 218.84 L 78.83 219.25 L 80.28 219.55 L 81.77 219.73 L 83.3 219.8 L 128 219.8 L 172.7 219.8 L 173.92 219.76 L 175.14 219.64 L 176.34 219.44 L 177.53 219.16 L 178.69 218.81 L 179.84 218.38 L 180.94 217.87 L 182.03 217.31 L 183.06 216.65 L 184.04 215.94 L 184.99 215.17 L 185.88 214.33 L 186.71 213.45 L 187.48 212.51 L 188.19 211.52 L 188.84 210.48 L 189.41 209.4 L 189.92 208.3 L 190.35 207.16 L 190.7 206 L 190.97 204.81 L 191.18 203.6 L 191.29 202.39 L 191.34 201.17 L 191.34 154.59 L 191.34 108.03 L 207.87 108.03 L 224.4 108.03 L 224.95 108.02 L 225.5 107.98 L 226.03 107.89 L 226.57 107.79 L 227.11 107.64 L 227.61 107.47 L 228.14 107.27 L 228.63 107.03 L 229.11 106.77 L 229.57 106.48 L 230.02 106.16 L 230.46 105.82 L 230.86 105.45 L 231.24 105.06 L 231.6 104.66 L 231.94 104.22 L 232.26 103.77 L 232.53 103.29 L 232.79 102.81 L 233.02 102.31 L 233.21 101.8 L 233.39 101.28 L 233.52 100.74 L 233.62 100.2 L 235.78 87.26 L 237.95 74.32 L 238.1 73.22 L 238.19 72.13 L 238.2 71.03 L 238.16 69.93 L 238.04 68.84 L 237.87 67.75 L 237.63 66.68 L 237.33 65.62 L 236.97 64.59 L 236.55 63.58 L 236.07 62.59 L 235.53 61.63 L 234.94 60.71 L 234.29 59.82 L 233.59 58.98 L 232.84 58.17 L 232.05 57.41 L 231.21 56.7 L 230.33 56.04 L 229.41 55.43 L 228.47 54.88 L 227.48 54.38 L 226.48 53.95 L 225.45 53.57 Z'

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