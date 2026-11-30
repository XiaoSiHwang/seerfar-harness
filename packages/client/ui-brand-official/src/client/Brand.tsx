import type { SidebarBrandMarkOwnerProps } from '@deepseek-ai/dsh-client-ui-sidebar/client'
import wordmarkArtwork from './assets/seerfar-wordmark.webp'

/** User-unit box of the mark artwork: four round-capped bars on a shared gradient. */
const MARK_VIEWBOX = '137 104 440 335'

/** Artwork width the lockup scale divides by, so both occupants share one proportion. */
const MARK_SOURCE_WIDTH = 440

/** Artwork height of the mark; the sidebar's requested square edge becomes this height's box. */
const MARK_SOURCE_HEIGHT = 335

/** Capsule axes in artwork units, each running between the two round cap centres. */
const MARK_BARS = [
  'M192.2 231.2L178.5 312.1',
  'M312.7 192.3L285 350.1',
  'M433.6 147.3L390.2 395',
  'M533.8 231.1L520.2 312.1',
] as const

/** Capsule stroke width in artwork units. */
const MARK_STROKE_WIDTH = 86.8

/**
 * One gradient spans the whole mark rather than each bar: the short bars take the
 * slice of deep violet through pink that their vertical position covers.
 */
const MARK_GRADIENT = {
  x1: -5.18, y1: 31.8, x2: -59.6, y2: 365.7, from: '#6108C0', to: '#F19DB4',
} as const

/** Wordmark extent in the same artwork units as {@link MARK_SOURCE_WIDTH}. */
const WORDMARK_SOURCE = { width: 1411, height: 319 } as const

/** Raster behind the wordmark mask; its glyphs are white so either mask model yields coverage. */
const WORDMARK_ARTWORK = { width: 426, height: 96 } as const

/**
 * Render the brand mark, scaled to fit the host's square edge.
 * @param props - Host-supplied mark presentation.
 * @param props.size - Square edge in px; the wider-than-tall mark spans it and centres vertically.
 * @returns the mark svg (aria-hidden; the wordmark beside it carries the name).
 */
export function OfficialBrandMark({ size }: SidebarBrandMarkOwnerProps) {
  return (
    <svg
      width={size}
      height={(size * MARK_SOURCE_HEIGHT) / MARK_SOURCE_WIDTH}
      viewBox={MARK_VIEWBOX}
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id="official-brand-mark-gradient"
          gradientUnits="userSpaceOnUse"
          x1={MARK_GRADIENT.x1}
          y1={MARK_GRADIENT.y1}
          x2={MARK_GRADIENT.x2}
          y2={MARK_GRADIENT.y2}
        >
          <stop stopColor={MARK_GRADIENT.from} />
          <stop offset="1" stopColor={MARK_GRADIENT.to} />
        </linearGradient>
      </defs>
      <g stroke="url(#official-brand-mark-gradient)" strokeWidth={MARK_STROKE_WIDTH} strokeLinecap="round">
        {MARK_BARS.map(d => <path key={d} d={d} />)}
      </g>
    </svg>
  )
}

/**
 * Render the brand name beside the mark, tinted with the surface's own ink.
 * @param props - Name presentation.
 * @param props.size - Square edge in px the sibling mark receives; the name keeps the artwork's proportions to it.
 * @returns the name svg (aria-hidden; the sidebar renders it inside its accessible brand row).
 */
export function OfficialBrandName({ size = 24 }: { size?: number }) {
  const width = (WORDMARK_SOURCE.width * size) / MARK_SOURCE_WIDTH
  const height = (WORDMARK_SOURCE.height * size) / MARK_SOURCE_WIDTH
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${WORDMARK_ARTWORK.width} ${WORDMARK_ARTWORK.height}`}
      fill="none"
      aria-hidden="true"
    >
      <mask id="official-brand-name-mask" maskUnits="userSpaceOnUse" x="0" y="0"
        width={WORDMARK_ARTWORK.width} height={WORDMARK_ARTWORK.height}>
        <image href={wordmarkArtwork} width={WORDMARK_ARTWORK.width} height={WORDMARK_ARTWORK.height} />
      </mask>
      <rect width={WORDMARK_ARTWORK.width} height={WORDMARK_ARTWORK.height} fill="currentColor"
        mask="url(#official-brand-name-mask)" />
    </svg>
  )
}
