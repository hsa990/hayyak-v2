// "Open on a phone": a QR code to this site's start screen, for judges and the team to scan.
// It never carries the presenter key (api.ts removes it from the address bar on load), so each scan
// gets its own isolated demo session on the public site.
import QRCode from 'qrcode'
import { useEffect, useState } from 'react'

const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/

export default function PhoneQR({ onClose }: { onClose: () => void }) {
  const url = `${location.origin}${location.pathname}#/`
  const [img, setImg] = useState<string | null>(null)
  useEffect(() => {
    QRCode.toDataURL(url, { width: 320, margin: 1, color: { dark: '#0c2d21', light: '#ffffff' } }).then(setImg).catch(() => setImg(null))
  }, [url])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="qr-back" onClick={onClose}>
      <div className="qr-card" role="dialog" aria-modal="true" aria-labelledby="qr-title" dir="rtl" lang="ar" onClick={(e) => e.stopPropagation()}>
        <h2 id="qr-title">افتح حيّاك على الجوال</h2>
        <p className="qr-sub">امسح الرمز بكاميرا الجوال. كل جوال يحصل على نسخة تجريبية خاصة به.</p>
        {img && <img src={img} alt={`QR: ${url}`} width={240} height={240} />}
        <p className="qr-url" dir="ltr">{url}</p>
        {LOCAL.test(location.hostname) && (
          <p className="qr-warn">هذا عنوان محلي لا يفتح من جوال آخر. استخدم الموقع المنشور أو عنوان اللابتوب على الشبكة.</p>
        )}
        <button type="button" className="qr-done" onClick={onClose}>تم</button>
      </div>
    </div>
  )
}
