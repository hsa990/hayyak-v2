// Operator wordmarks: the operator's name set in its brand colour. Text only, no logo files: none are approved in
// 08-Brand/final, and showing a name does not imply a partnership. Swap in licensed SVGs here, in one place.
import type { ProviderId } from '../geo/geoData'
import './providerMark.css'

const MARK: Record<ProviderId, { text: string; color: string; weight?: number }> = {
  stc: { text: 'stc', color: '#4f008c', weight: 800 },
  mobily: { text: 'Mobily', color: '#0d5ea8', weight: 700 },
  zain: { text: 'zain', color: '#5c7f1f', weight: 700 },
  virgin: { text: 'Virgin', color: '#d4141c', weight: 700 },
  lebara: { text: 'Lebara', color: '#0c86c8', weight: 700 },
  salam: { text: 'salam', color: '#1a9b4b', weight: 700 },
}

// Logo files from Wikimedia Commons (public-domain text logos; trademarks of their owners). See /credits.html.
const LOGO: Partial<Record<ProviderId, { src: string; h: number }>> = {
  stc: { src: '/logos/stc.svg', h: 1.5 },
  mobily: { src: '/logos/mobily.svg', h: 2.4 },
  zain: { src: '/logos/zain.svg', h: 1.4 },
  virgin: { src: '/logos/virgin.svg', h: 2 },
}

export function ProviderMark({ id, size = 15 }: { id: ProviderId; size?: number }) {
  const m = MARK[id]
  const logo = LOGO[id]
  if (logo) return <img className="pmark-img" src={logo.src} alt={m.text === 'Virgin' ? 'Virgin Mobile' : m.text} height={Math.round(size * logo.h)} style={{ height: Math.round(size * logo.h) }} />
  return (
    <span className="pmark" dir="ltr" lang="en" style={{ color: m.color, fontSize: size, fontWeight: m.weight }} title={m.text}>
      {m.text}
    </span>
  )
}
