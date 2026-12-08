// One place for the demo video and the public links the QR codes point at.
// Set VITE_DEMO_VIDEO_URL at build time (a file in public/, e.g. "media/hayyak-demo.mp4", or a full URL) to show the
// video; until then every video slot shows an honest placeholder. Nothing is fetched from a CDN by default.
const env = import.meta.env as Record<string, string | undefined>

export const DEMO_VIDEO = {
  src: (env.VITE_DEMO_VIDEO_URL ?? '').trim(),
  poster: (env.VITE_DEMO_VIDEO_POSTER ?? '').trim(),
}

export const PUBLIC_ORIGIN = 'https://hayyak-syntra.netlify.app'
export const QR_LINKS = {
  watch: { url: `${PUBLIC_ORIGIN}/#/watch`, png: 'qr/hayyak-watch.png', svg: 'qr/hayyak-watch.svg' },
  trial: { url: `${PUBLIC_ORIGIN}/#/trial`, png: 'qr/hayyak-trial.png', svg: 'qr/hayyak-trial.svg' },
  both: 'qr/hayyak-qr-both.png',
} as const
