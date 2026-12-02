// The image a KitLightbox shows. It lives in a plain TypeScript file, not in the component, so
// openLightbox() and the component read the same type; ESLint's type checker can't see into a
// .vue file another file imports.

/** One image for the viewer. */
export interface KitLightboxImage {
  src: string
  /** What the image shows, which names the viewer while it is on screen. */
  alt: string
  caption?: string
  /** The original file, for a link that opens it on its own. */
  href?: string
  /** Other forms of the image, as a picture's sources: `{ srcset, type: 'image/avif' }`. */
  sources?: { srcset: string; type: string }[]
  /**
   * A file shown in its place when `src` (or a source) fails to load, such as the original while
   * a smaller copy is still being made. Shown without `sources`, and kept while the viewer is
   * open, so moving back to the image doesn't try the missing file again.
   */
  fallback?: string
  /**
   * Drawn upside down, as a reversed card is. Its words are the app's: `alt` says so, and a button
   * of the app's own in the `actions` slot can pass the image again upright.
   */
  turned?: boolean
}
