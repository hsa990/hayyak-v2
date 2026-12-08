// #/watch: the demo video (from src/config/media.ts) or an honest placeholder, plus #/qr: the two QR cards.
import Shell, { Icon, ICON, useLang, type L } from './Shell'
import { DEMO_VIDEO, QR_LINKS, STORY_VIDEO } from '../config/media'
import './watch.css'

export function VideoSlot({ big }: { big?: boolean }) {
  const ui = useLang()
  if (DEMO_VIDEO.src) {
    return (
      <div className={`wv-frame${big ? ' wv-frame--big' : ''}`}>
        <video controls playsInline preload="metadata" poster={DEMO_VIDEO.poster || undefined} src={DEMO_VIDEO.src}>
          {ui === 'ar' ? 'المتصفح لا يدعم تشغيل الفيديو.' : 'Your browser cannot play this video.'}
        </video>
      </div>
    )
  }
  return (
    <div className={`wv-frame wv-frame--empty${big ? ' wv-frame--big' : ''}`} role="img" aria-label={ui === 'ar' ? 'مكان فيديو العرض' : 'Product video placeholder'}>
      <span className="wv-play" aria-hidden><Icon d={ICON.play} /></span>
      <p>{ui === 'ar' ? 'سيتوفر فيديو عرض المنتج هنا.' : 'Product demonstration video will be available here.'}</p>
      <a href="#/trial">{ui === 'ar' ? 'جرّبه بنفسك الآن' : 'Try it yourself now'}</a>
    </div>
  )
}

/** The customer story: never autoplays; the English or Arabic cut follows the page language. */
export function StoryVideo() {
  const ui = useLang()
  const src = ui === 'ar' ? STORY_VIDEO.ar : STORY_VIDEO.en
  return (
    <div className="wv-frame wv-frame--story">
      <video key={src} controls playsInline preload="none" poster={ui === 'ar' ? STORY_VIDEO.posterAr : STORY_VIDEO.poster} src={src}
        aria-label={ui === 'ar' ? 'فيديو: قصة عميل حقيقي، 40 ثانية' : 'Video: a real customer story, 40 seconds'}>
        {ui === 'ar' ? 'المتصفح لا يدعم تشغيل الفيديو.' : 'Your browser cannot play this video.'}
      </video>
    </div>
  )
}

const WATCH_T: L = { ar: 'شاهد حيّاك', en: 'Watch HAYYAK' }
export default function Watch() {
  const ui = useLang()
  return (
    <Shell active="watch" title={WATCH_T}>
      <div className="wv">
        <h1>{ui === 'ar' ? 'شاهد حيّاك أثناء العمل.' : 'See HAYYAK in action.'}</h1>
        <p className="wv-lead">{ui === 'ar' ? 'مكالمة بلغة الزائر، إجراء بموافقته، تحقق من المشغّل، وتحويل لموظف بالعربية حين يلزم.' : 'A call in the visitor’s language, an action on their yes, verification with the operator, and a handover to an Arabic-speaking agent when needed.'}</p>
        <VideoSlot big />
        <div className="wv-cta">
          <a className="wv-btn wv-btn--primary" href="#/trial">{ui === 'ar' ? 'ابدأ التجربة الموجّهة' : 'Start the guided trial'}</a>
          <a className="wv-btn" href="#/">{ui === 'ar' ? 'عن المنتج' : 'About the product'}</a>
        </div>
      </div>
    </Shell>
  )
}

const QR_T: L = { ar: 'رموز QR', en: 'QR codes' }
export function QrPage() {
  const ui = useLang()
  const cards = [
    { k: 'watch' as const, title: { ar: 'شاهد العرض', en: 'Watch the demo' }, sub: { ar: 'فيديو قصير عن المنتج', en: 'A short product video' } },
    { k: 'trial' as const, title: { ar: 'جرّبه بنفسك', en: 'Try it yourself' }, sub: { ar: 'تجربة موجّهة على جوالك', en: 'A guided trial on your phone' } },
  ]
  return (
    <Shell active="qr" title={QR_T}>
      <div className="wv">
        <h1>{ui === 'ar' ? 'امسح بكاميرا الجوال' : 'Scan with your phone camera'}</h1>
        <p className="wv-lead">{ui === 'ar' ? 'كل رمز تم التحقق من قراءته إلى الرابط المكتوب تحته.' : 'Each code was checked to decode to the exact link printed under it.'}</p>
        <div className="qr-grid">
          {cards.map((c) => {
            const q = QR_LINKS[c.k]
            return (
              <figure key={c.k} className="qr-card">
                <img src={q.svg} alt={`QR: ${q.url}`} width={260} height={260} />
                <figcaption>
                  <b>{c.title[ui]}</b>
                  <span>{c.sub[ui]}</span>
                  <code dir="ltr">{q.url.replace('https://', '')}</code>
                </figcaption>
                <div className="qr-dl">
                  <a href={q.png} download>PNG</a>
                  <a href={q.svg} download>SVG</a>
                </div>
              </figure>
            )
          })}
        </div>
        <p className="wv-note"><a href={QR_LINKS.both} download>{ui === 'ar' ? 'تنزيل البطاقة المزدوجة للطباعة (PNG)' : 'Download the two-code print card (PNG)'}</a></p>
      </div>
    </Shell>
  )
}
