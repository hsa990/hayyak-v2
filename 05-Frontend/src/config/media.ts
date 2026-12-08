// One place for the videos and the public links the QR codes point at.
// The product demo and the customer story ship in public/media/, so they play with no CDN and no internet.
// VITE_DEMO_VIDEO_URL / VITE_DEMO_VIDEO_POSTER override the demo at build time (a file in public/ or a full URL);
// set VITE_DEMO_VIDEO_URL to an empty string to show the honest placeholder instead.
const env = import.meta.env as Record<string, string | undefined>

export const DEMO_VIDEO = {
  src: (env.VITE_DEMO_VIDEO_URL ?? 'media/hayyak-demo.mp4').trim(),
  poster: (env.VITE_DEMO_VIDEO_POSTER ?? 'media/hayyak-demo-poster.jpg').trim(),
}

/** "Why we built HAYYAK": a real customer interview (his original voice, kept as recorded) with burned-in subtitles.
 *  en = English subtitles; ar = the Arabic cut with on-screen corrections only. The middle scenes are labelled in the
 *  video itself as an illustrative concept, not a product recording. */
export const STORY_VIDEO = {
  en: 'media/customer-story-en.mp4',
  ar: 'media/customer-story-ar.mp4',
  poster: 'media/customer-story-poster.jpg',
  posterAr: 'media/customer-story-poster-ar.jpg',
  duration: '0:40',
}

export const PUBLIC_ORIGIN = 'https://hayyak-syntra.netlify.app'
export const QR_LINKS = {
  watch: { url: `${PUBLIC_ORIGIN}/#/watch`, png: 'qr/hayyak-watch.png', svg: 'qr/hayyak-watch.svg' },
  trial: { url: `${PUBLIC_ORIGIN}/#/trial`, png: 'qr/hayyak-trial.png', svg: 'qr/hayyak-trial.svg' },
  both: 'qr/hayyak-qr-both.png',
} as const
