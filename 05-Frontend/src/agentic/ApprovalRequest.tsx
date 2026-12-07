// The visitor's side of an agent request: HAYYAK asks, in the visitor's language, and only their own "yes" moves money.
// Shown on the connectivity pass and in the demo phone whenever the agent has raised a top-up request for this line.
import { useState } from 'react'
import { api, ApiError, type TopupOffer } from '../shared/api'
import { usePolling } from '../shared/usePolling'
import './agentic.css'

type Lang = 'ar' | 'en' | 'ur' | 'id'
const T: Record<Lang, { title: string; body: string; yes: string; no: string; done: string; declined: string; failed: string; note: string; dir: 'rtl' | 'ltr' }> = {
  en: { title: 'HAYYAK is asking first', body: 'Your balance is running low. Top up {n} SAR now so you stay connected?', yes: 'Yes, top up {n} SAR', no: 'No, thanks', done: 'Done: {n} SAR added by your operator. You stay connected.', declined: 'Understood. Nothing was charged. You can ask HAYYAK any time.', failed: 'That did not go through. Nothing was charged. Please try again.', note: 'Nothing is charged without your yes. Price from your operator.', dir: 'ltr' },
  ar: { title: 'حيّاك يستأذنك أولاً', body: 'رصيدك يقترب من النفاد. هل نشحن {n} ريالاً الآن لتبقى متصلاً؟', yes: 'نعم، اشحن {n} ريالاً', no: 'لا، شكراً', done: 'تم: أضاف المشغّل {n} ريالاً. أنت متصل.', declined: 'حسناً، لم يُخصم شيء. اطلب من حيّاك متى شئت.', failed: 'لم تكتمل العملية ولم يُخصم شيء. حاول مرة أخرى.', note: 'لا يُخصم شيء دون موافقتك. السعر من مشغّلك.', dir: 'rtl' },
  ur: { title: 'حیّاک پہلے آپ سے پوچھ رہا ہے', body: 'آپ کا بیلنس ختم ہونے والا ہے۔ کیا ابھی {n} ریال کا ٹاپ اپ کریں تاکہ آپ جڑے رہیں؟', yes: 'جی، {n} ریال ٹاپ اپ کریں', no: 'نہیں، شکریہ', done: 'ہو گیا: آپ کے آپریٹر نے {n} ریال شامل کر دیے۔', declined: 'ٹھیک ہے، کچھ نہیں کٹا۔ جب چاہیں حیّاک سے کہیں۔', failed: 'یہ مکمل نہیں ہوا، کچھ نہیں کٹا۔ دوبارہ کوشش کریں۔', note: 'آپ کی اجازت کے بغیر کچھ نہیں کٹتا۔ قیمت آپ کے آپریٹر کی۔', dir: 'rtl' },
  id: { title: 'HAYYAK bertanya dulu', body: 'Pulsa Anda hampir habis. Isi ulang {n} SAR sekarang agar tetap terhubung?', yes: 'Ya, isi {n} SAR', no: 'Tidak, terima kasih', done: 'Selesai: operator menambahkan {n} SAR. Anda tetap terhubung.', declined: 'Baik, tidak ada biaya. Anda bisa meminta kapan saja.', failed: 'Belum berhasil dan tidak ada biaya. Silakan coba lagi.', note: 'Tidak ada biaya tanpa persetujuan Anda. Harga dari operator Anda.', dir: 'ltr' },
}
const fill = (s: string, n: number) => s.replace('{n}', String(n))

export default function ApprovalRequest({ msisdn, lang, onDone, compact = false }: { msisdn: string; lang: string; onDone?: () => void; compact?: boolean }) {
  const t = T[(lang in T ? lang : 'en') as Lang]
  const { data, refresh } = usePolling(() => api.listTopupOffers(msisdn).catch(() => [] as TopupOffer[]), [msisdn], 3000)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<null | { kind: 'done' | 'declined' | 'failed'; n: number; id: string }>(null)
  // A request only matters while the line is still low: if the visitor already said yes in the chat, it stays quiet
  const { data: line } = usePolling(() => api.getLine(msisdn), [msisdn], 3000)
  const pending = line?.status === 'low_balance' ? data?.find((o) => o.status === 'pending') : undefined

  const answer = async (o: TopupOffer, yes: boolean) => {
    setBusy(true)
    try {
      if (yes) await api.confirmTopupOffer(o.offer_id)
      else await api.declineTopupOffer(o.offer_id)
      setResult({ kind: yes ? 'done' : 'declined', n: o.amount_sar, id: o.offer_id })
      onDone?.()
    } catch (e) {
      setResult({ kind: 'failed', n: o.amount_sar, id: o.offer_id })
      if (!(e instanceof ApiError)) console.error(e)
    } finally {
      setBusy(false)
      refresh()
    }
  }

  if (result && (!pending || pending.offer_id === result.id)) {
    return (
      <p className={`apr-result apr-${result.kind}${compact ? ' apr-compact' : ''}`} dir={t.dir} role="status">
        {fill(result.kind === 'done' ? t.done : result.kind === 'declined' ? t.declined : t.failed, result.n)}
      </p>
    )
  }
  if (!pending) return null
  return (
    <div className={compact ? 'apr apr-compact' : 'apr'} dir={t.dir} role="group" aria-labelledby={`apr-${pending.offer_id}`}>
      <b id={`apr-${pending.offer_id}`}>{t.title}</b>
      <span>{fill(t.body, pending.amount_sar)}</span>
      <div className="apr-actions">
        <button type="button" className="apr-yes" disabled={busy} onClick={() => answer(pending, true)}>{fill(t.yes, pending.amount_sar)}</button>
        <button type="button" className="apr-no" disabled={busy} onClick={() => answer(pending, false)}>{t.no}</button>
      </div>
      <small>{t.note}</small>
    </div>
  )
}
