import type { ReactElement } from 'react'

/**
 * The market mark. The geometry is the circular site-tab badge from
 * site/public/favicon.svg: a disc with the t-shirt silhouette knocked out.
 * assets/icon.svg ships the same path, so the plugin page and the public tab
 * show one icon. The inline SVG paints with currentColor only, which lets the
 * DSH settings navigation own the light/dark text color.
 */
export const MARKET_MARK_VIEWBOX = '0 0 256 256'

/** Outer disc subpath, identical to the first subpath of site/public/favicon.svg. */
export const MARKET_MARK_CIRCLE_D = 'M128 0 A128 128 0 1 0 128 256 A128 128 0 1 0 128 0 Z'

/** T-shirt silhouette, identical to the knocked-out subpath of site/public/favicon.svg. */
export const MARKET_MARK_SHIRT_D = 'M195.21 76.67 L177.50 70.78 L159.80 64.90 L159.38 64.78 L158.96 64.72 L158.53 64.69 L158.10 64.71 L157.66 64.77 L157.23 64.86 L156.81 64.99 L156.40 65.16 L155.99 65.36 L155.60 65.58 L155.22 65.84 L154.86 66.12 L154.52 66.42 L154.20 66.75 L153.91 67.10 L153.65 67.46 L153.42 67.84 L153.22 68.24 L153.05 68.64 L152.93 69.06 L152.09 71.77 L150.96 74.37 L149.55 76.84 L147.87 79.13 L145.95 81.22 L143.82 83.09 L141.49 84.71 L138.99 86.06 L136.36 87.13 L133.63 87.91 L130.83 88.38 L128.00 88.53 L125.17 88.38 L122.37 87.91 L119.64 87.13 L117.01 86.06 L114.51 84.71 L112.18 83.09 L110.05 81.22 L108.13 79.13 L106.45 76.84 L105.04 74.37 L103.91 71.77 L103.07 69.06 L102.95 68.64 L102.78 68.24 L102.58 67.84 L102.35 67.46 L102.09 67.10 L101.80 66.75 L101.48 66.42 L101.14 66.12 L100.78 65.84 L100.40 65.58 L100.01 65.36 L99.60 65.16 L99.19 64.99 L98.77 64.86 L98.34 64.77 L97.90 64.71 L97.47 64.69 L97.04 64.72 L96.62 64.78 L96.20 64.90 L78.50 70.78 L60.79 76.67 L60.08 76.93 L59.39 77.23 L58.71 77.57 L58.06 77.95 L57.43 78.37 L56.82 78.83 L56.24 79.32 L55.70 79.84 L55.18 80.40 L54.70 80.98 L54.25 81.59 L53.84 82.23 L53.47 82.89 L53.14 83.57 L52.85 84.27 L52.60 84.98 L52.39 85.71 L52.23 86.45 L52.11 87.20 L52.03 87.95 L52.00 88.71 L52.01 89.47 L52.07 90.22 L52.17 90.98 L53.67 99.90 L55.16 108.83 L55.23 109.20 L55.32 109.57 L55.44 109.93 L55.57 110.28 L55.73 110.63 L55.91 110.96 L56.10 111.29 L56.32 111.60 L56.55 111.90 L56.80 112.18 L57.06 112.45 L57.34 112.70 L57.64 112.94 L57.95 113.16 L58.27 113.36 L58.60 113.54 L58.94 113.70 L59.30 113.84 L59.65 113.96 L60.02 114.06 L60.39 114.13 L60.76 114.19 L61.14 114.22 L61.52 114.23 L72.92 114.23 L84.32 114.23 L84.32 146.34 L84.32 178.46 L84.36 179.51 L84.49 180.54 L84.70 181.54 L84.98 182.51 L85.34 183.45 L85.76 184.35 L86.25 185.22 L86.81 186.04 L87.42 186.81 L88.10 187.53 L88.82 188.21 L89.59 188.82 L90.41 189.38 L91.28 189.87 L92.18 190.29 L93.12 190.65 L94.09 190.93 L95.09 191.14 L96.12 191.26 L97.17 191.31 L128.00 191.31 L158.83 191.31 L159.67 191.28 L160.51 191.20 L161.34 191.06 L162.16 190.87 L162.96 190.63 L163.75 190.33 L164.51 189.98 L165.26 189.59 L165.97 189.14 L166.65 188.65 L167.30 188.12 L167.92 187.54 L168.49 186.93 L169.02 186.28 L169.51 185.60 L169.96 184.88 L170.35 184.14 L170.70 183.38 L171.00 182.59 L171.24 181.79 L171.43 180.97 L171.57 180.14 L171.65 179.30 L171.68 178.46 L171.68 146.34 L171.68 114.23 L183.08 114.23 L194.48 114.23 L194.86 114.22 L195.24 114.19 L195.61 114.13 L195.98 114.06 L196.35 113.96 L196.70 113.84 L197.06 113.70 L197.40 113.54 L197.73 113.36 L198.05 113.16 L198.36 112.94 L198.66 112.70 L198.94 112.45 L199.20 112.18 L199.45 111.90 L199.68 111.60 L199.90 111.29 L200.09 110.96 L200.27 110.63 L200.43 110.28 L200.56 109.93 L200.68 109.57 L200.77 109.20 L200.84 108.83 L202.33 99.90 L203.83 90.98 L203.93 90.22 L203.99 89.47 L204.00 88.71 L203.97 87.95 L203.89 87.20 L203.77 86.45 L203.61 85.71 L203.40 84.98 L203.15 84.27 L202.86 83.57 L202.53 82.89 L202.16 82.23 L201.75 81.59 L201.30 80.98 L200.82 80.40 L200.30 79.84 L199.76 79.32 L199.18 78.83 L198.57 78.37 L197.94 77.95 L197.29 77.57 L196.61 77.23 L195.92 76.93 L195.21 76.67 Z'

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
          <circle cx="128" cy="128" r="117" fill="none" stroke="currentColor" strokeWidth="22" />
          <path d={MARKET_MARK_SHIRT_D} fill="currentColor" />
        </>
      ) : (
        <path d={MARKET_MARK_PATH} fill="currentColor" fillRule="evenodd" />
      )}
    </svg>
  )
}
