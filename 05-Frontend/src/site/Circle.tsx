// Trusted Circle: voluntary connectivity help from a group or a person the visitor chooses.
// Not legal guardianship. Never location, messages or identity documents. Withdrawal never changes service.
// The group's access is real (consent on the line, via the API). Personal invitations are a front-end demo
// until the backend has an invitation endpoint.
import { useState } from 'react'
import { api } from '../shared/api'
import { usePolling } from '../shared/usePolling'
import { PERSONA_LIST } from '../pages/visitor/personas'
import { Ico } from './Art'
import { PageHead } from './Help'
import { PersonaPick, useConsent } from './Pass'
import type { SiteCtx } from './Site'
import { fill } from './siteText'
import { useStored } from './siteStore'

interface Invite { name: string; balance: boolean; topup: boolean; code: string }

const makeCode = () => {
  const a = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
  const pick = () => a[Math.floor(Math.random() * a.length)]
  return `${pick()}${pick()}${pick()}-${pick()}${pick()}${pick()}`
}

export default function Circle({ ctx }: { ctx: SiteCtx }) {
  const c = ctx.t.circle
  const persona = PERSONA_LIST.find((p) => p.id === ctx.personaId) ?? PERSONA_LIST[0]
  const { consent, refresh } = useConsent(persona)
  const { data: events } = usePolling(() => api.getDemoEvents())
  const [invites, setInvites] = useStored<Invite[]>(`hayyak.invites.${persona.id}`, [])
  const [draft, setDraft] = useState<Omit<Invite, 'code'>>({ name: '', balance: false, topup: true })
  const [ask, setAsk] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(false)
  const [note, setNote] = useState<string | null>(null)

  const helped = (events ?? []).filter((e) => e.msisdn === persona.msisdn && e.source === 'host' && e.type === 'topup')

  const change = async (next: boolean) => {
    setBusy(true); setErr(false)
    try {
      await api.setConsent(persona.msisdn, next)
      await refresh()
      setAsk(false)
      setNote(next ? null : c.stopped)
    } catch {
      setErr(true)
    } finally {
      setBusy(false)
    }
  }

  const invite = (e: React.FormEvent) => {
    e.preventDefault()
    if (!draft.name.trim()) return
    setInvites([...invites, { ...draft, name: draft.name.trim(), code: makeCode() }])
    setDraft({ name: '', balance: false, topup: true })
  }

  return (
    <div className="s-page">
      <PageHead photo="madinah" kicker={c.kicker} title={c.title} sub={c.sub} />
      <div className="page-body circle">
        <p className="callout callout-gold"><Ico name="guardian" size={18} />{c.notLegal}</p>

        <section className="circle-kinds" aria-label={c.kicker}>
          {[c.org, c.personal].map(([title, body], i) => (
            <div key={title} className="kind">
              <span className="kind-icon"><Ico name={i === 0 ? 'host' : 'guardian'} size={22} /></span>
              <h2>{title}</h2>
              <p>{body}</p>
            </div>
          ))}
        </section>

        <section className="rights">
          <div>
            <h2 className="step-title">{c.canSee}</h2>
            <ul className="s-ticks">{c.canSeeList.map((x) => <li key={x}><Ico name="check" size={16} />{x}</li>)}</ul>
          </div>
          <div>
            <h2 className="step-title">{c.never}</h2>
            <ul className="s-ticks ticks-no">{c.neverList.map((x) => <li key={x}><Ico name="x" size={16} />{x}</li>)}</ul>
          </div>
        </section>

        <div className="pass-tools"><PersonaPick ctx={ctx} /></div>

        <section className="members" aria-labelledby="members-title">
          <h2 id="members-title" className="s-section-title">{c.members}</h2>
          <ul className="member-list">
            <li className="member">
              <span className="member-icon"><Ico name="host" size={20} /></span>
              <span className="member-text">
                <b>{c.memberGroup}</b>
                <small>{c.memberGroupSub} · {c.expires}</small>
              </span>
              <span className={consent ? 'pill pill-ok' : 'pill pill-off'}>{consent === null ? '…' : consent ? c.active : c.paused}</span>
              {consent !== null && !ask && (
                consent
                  ? <button className="s-btn btn-quiet btn-sm" onClick={() => setAsk(true)}>{c.stop}</button>
                  : <button className="s-btn btn-sm" disabled={busy} onClick={() => change(true)}>{c.resume}</button>
              )}
              {ask && (
                <div className="confirm member-confirm" role="group">
                  <span>{c.stopBody}</span>
                  <div className="ticket-actions">
                    <button className="s-btn btn-danger btn-sm" disabled={busy} onClick={() => change(false)}>{c.stopYes}</button>
                    <button className="s-btn btn-quiet btn-sm" disabled={busy} onClick={() => setAsk(false)}>{c.cancel}</button>
                  </div>
                </div>
              )}
            </li>
            {invites.map((iv) => (
              <li key={iv.code} className="member">
                <span className="member-icon"><Ico name="guardian" size={20} /></span>
                <span className="member-text">
                  <b>{iv.name}</b>
                  <small>{[c.permStatus, iv.balance && c.permBalance, iv.topup && c.permTopup].filter(Boolean).join(' · ')}</small>
                </span>
                <span className="pill pill-wait">{c.pending}</span>
                <span className="code" dir="ltr" aria-label={c.code}>{iv.code}</span>
                <button className="s-btn btn-quiet btn-sm" onClick={() => setInvites(invites.filter((x) => x.code !== iv.code))}>{c.cancel}</button>
              </li>
            ))}
          </ul>
          {note && <p className="ok-line" role="status"><Ico name="check" size={16} />{note} {c.serviceSame}</p>}
          {err && <p className="err-line" role="alert">{c.notAvailable}</p>}
        </section>

        <section className="invite" aria-labelledby="invite-title">
          <h2 id="invite-title" className="s-section-title">{c.invite}</h2>
          <form onSubmit={invite} className="invite-form">
            <label className="input">
              <span>{c.inviteName}</span>
              <input value={draft.name} placeholder={c.inviteNamePh} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </label>
            <fieldset className="field">
              <legend>{c.perms}</legend>
              <div className="checks checks-col">
                <label className="check check-on check-locked">
                  <input type="checkbox" checked disabled />
                  <span>{c.permStatus} <small>{c.always}</small></span>
                </label>
                <label className={draft.balance ? 'check check-on' : 'check'}>
                  <input type="checkbox" checked={draft.balance} onChange={() => setDraft({ ...draft, balance: !draft.balance })} />
                  <span>{c.permBalance}</span>
                </label>
                <label className={draft.topup ? 'check check-on' : 'check'}>
                  <input type="checkbox" checked={draft.topup} onChange={() => setDraft({ ...draft, topup: !draft.topup })} />
                  <span>{c.permTopup}</span>
                </label>
              </div>
            </fieldset>
            <button className="s-btn" type="submit" disabled={!draft.name.trim()}><Ico name="plus" size={18} />{c.send}</button>
            <p className="fine">{c.codeSub}</p>
          </form>
        </section>

        <section className="history" aria-labelledby="history-title">
          <h2 id="history-title" className="s-section-title">{c.history}</h2>
          {helped.length === 0 && <p className="s-muted">{c.noHistory}</p>}
          <ul className="history-list">
            {helped.map((e) => (
              <li key={e.at}>
                <Ico name="wallet" size={16} />
                <span>{fill(c.toppedUp, { g: c.memberGroup, n: Math.round(e.after.balance_sar - e.before.balance_sar) })}</span>
                <time dir="ltr">{new Date(e.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</time>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}
