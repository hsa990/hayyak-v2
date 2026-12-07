// "Try it on your phone": two QR codes, the promo video and the app, on the start screen and as a full-screen
// board for the judges' table (#/board). The app code opens this site's start screen; each phone that scans it
// gets its own isolated demo session. It never carries the presenter key.
import QRCode from 'qrcode'
import { useEffect, useState } from 'react'
import { Waves } from '../site/Art'
import type { GText } from './text'
import { G } from './text'

const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/
const OPT = { margin: 1, color: { dark: '#0c2d21', light: '#ffffff' } }

function useQr(url: string, width: number) {
  const [img, setImg] = useState('')
  useEffect(() => { QRCode.toDataURL(url, { ...OPT, width }).then(setImg).catch(() => setImg('')) }, [url, width])
  return img
}

const urls = () => {
  const base = `${location.origin}${location.pathname}`
  return { video: `${location.origin}/promo.mp4`, app: `${base}#/` }
}

/** The band on the start screen. On a phone the codes are pointless, so it shows the video instead. */
export function TryOnPhone({ t }: { t: GText }) {
  const u = urls()
  const qrVideo = useQr(u.video, 280)
  const qrApp = useQr(u.app, 280)
  const [play, setPlay] = useState(false)
  return (
    <section className="gw-qr" aria-labelledby="gw-qr-title">
      <div className="gw-qr-intro">
        <h2 id="gw-qr-title">{t.qr.title}</h2>
        <p>{t.qr.sub}</p>
        <a className="gw-qr-board" href="#/board">{t.qr.board}</a>
      </div>
      <figure className="gw-qr-card">
        {qrVideo && <img src={qrVideo} alt={`QR: ${u.video}`} width={132} height={132} />}
        <figcaption><b>{t.qr.video}</b><small>{t.qr.videoSub}</small>
          <button type="button" className="gw-qr-play" onClick={() => setPlay(true)}>{t.qr.watch}</button>
        </figcaption>
      </figure>
      <figure className="gw-qr-card">
        {qrApp && <img src={qrApp} alt={`QR: ${u.app}`} width={132} height={132} />}
        <figcaption><b>{t.qr.app}</b><small>{t.qr.appSub}</small><small className="gw-qr-scan">{t.qr.scan}</small></figcaption>
      </figure>
      {play && (
        <div className="gw-video" role="dialog" aria-modal="true" aria-label={t.qr.video} onClick={() => setPlay(false)}>
          <video src="/promo.mp4" controls autoPlay playsInline onClick={(e) => e.stopPropagation()} />
        </div>
      )}
      {LOCAL.test(location.hostname) && <p className="gw-qr-warn" dir="ltr">Local address: phones can't open it. Use the published site.</p>}
    </section>
  )
}

/** Full-screen board for an iPad on the judges' table: open <site>/#/board */
export function JudgeBoard() {
  const t = G.ar
  const u = urls()
  const qrVideo = useQr(u.video, 520)
  const qrApp = useQr(u.app, 520)
  useEffect(() => { document.documentElement.lang = 'ar'; document.documentElement.dir = 'rtl'; document.title = 'حيّاك · امسح وجرّب' }, [])
  const card = (n: string, title: string, sub: string, img: string, note: string) => (
    <div className="jb-card">
      <span className="jb-n">{n}</span>
      <b className="jb-title">{title}</b>
      <span className="jb-sub">{sub}</span>
      {img ? <img src={img} alt="" className="jb-qr" /> : <div className="jb-qr jb-wait">…</div>}
      <span className="jb-note">{note}</span>
    </div>
  )
  return (
    <div className="jb" dir="rtl" lang="ar">
      <header className="jb-head">
        <Waves className="jb-waves" />
        <div><span className="jb-word">حيّاك</span><span className="jb-tag" lang="en" dir="ltr">No Visitor Left Offline · SYNTRA</span></div>
      </header>
      <div className="jb-grid">
        {card('١', t.qr.video, t.qr.videoSub, qrVideo, t.qr.scan)}
        {card('٢', t.qr.app, t.qr.appSub, qrApp, 'نسخة خاصة بجوالك · بيانات تجريبية محاكاة')}
      </div>
      {LOCAL.test(location.hostname) && <p className="jb-warn">هذا عنوان محلي لا يفتح من الجوال. افتح اللوحة من الموقع المنشور.</p>}
      <footer className="jb-foot">Telethon 2026 · SYNTRA</footer>
    </div>
  )
}
