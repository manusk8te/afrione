'use client'
import { useState, useEffect } from 'react'
import { Video, CheckCircle, XCircle, AlertTriangle, RefreshCw, ExternalLink, Clock, User, Wrench } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import AdminSidebar from '@/components/admin/AdminSidebar'

const NEU_SMALL = 'var(--ui-shadow-soft)'

type Filter = 'pending' | 'reviewed'
type Decision = 'full' | 'partial' | 'refused'

interface CasC {
  id: string
  mission_id: string
  artisan_id: string
  client_id: string
  video_url: string | null
  reason: string | null
  refund_decision: Decision | null
  refund_amount: number | null
  reviewed_by_admin: boolean
  created_at: string
  missions?: {
    category: string
    total_price: number
    status: string
    quartier: string
    mode: string
    insurance_taken: boolean
    users?: { name: string }
    artisan_pros?: { users?: { name: string }; metier: string }
  }
}

export default function CasCReviewPage() {
  const [reports, setReports]       = useState<CasC[]>([])
  const [filter, setFilter]         = useState<Filter>('pending')
  const [selected, setSelected]     = useState<CasC | null>(null)
  const [loading, setLoading]       = useState(true)
  const [acting, setActing]         = useState(false)
  const [partialAmount, setPartialAmount] = useState('')
  const [flash, setFlash]           = useState('')

  const showFlash = (msg: string) => { setFlash(msg); setTimeout(() => setFlash(''), 4000) }

  const load = async () => {
    setLoading(true)
    const { data } = await supabase
      .from('cas_c_reports')
      .select(`
        *,
        missions (
          category, total_price, status, quartier, mode, insurance_taken,
          users ( name ),
          artisan_pros ( metier, users ( name ) )
        )
      `)
      .order('created_at', { ascending: false })
    setReports((data || []) as CasC[])
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const filtered = reports.filter(r =>
    filter === 'pending' ? !r.reviewed_by_admin : r.reviewed_by_admin
  )

  const decide = async (decision: Decision, amount?: number) => {
    if (!selected) return
    setActing(true)

    const refundAmt = decision === 'full'
      ? (selected.missions?.total_price ?? 0)
      : decision === 'partial'
      ? (amount ?? 0)
      : 0

    await supabase
      .from('cas_c_reports')
      .update({
        refund_decision: decision,
        refund_amount: refundAmt,
        reviewed_by_admin: true,
      })
      .eq('id', selected.id)

    if (decision !== 'refused' && refundAmt > 0) {
      await supabase
        .from('transactions')
        .insert({
          user_id: selected.client_id,
          mission_id: selected.mission_id,
          type: 'refund',
          amount: refundAmt,
          status: 'completed',
          description: `Remboursement Cas C — ${decision === 'full' ? 'total' : 'partiel'}`,
        })
    }

    showFlash(
      decision === 'full'    ? `✓ Remboursement total de ${refundAmt.toLocaleString()} FCFA initié` :
      decision === 'partial' ? `✓ Remboursement partiel de ${refundAmt.toLocaleString()} FCFA initié` :
      '✓ Remboursement refusé — artisan crédité'
    )
    setActing(false)
    setSelected(null)
    setPartialAmount('')
    load()
  }

  const decisionLabel: Record<Decision, { label: string; color: string }> = {
    full:    { label: 'Remboursé (total)',   color: 'var(--ok)' },
    partial: { label: 'Remboursé (partiel)', color: 'var(--wait)' },
    refused: { label: 'Refusé',              color: 'var(--danger)' },
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row" style={{ background: 'var(--ui-canvas)' }}>
      <AdminSidebar activeId="cas-c" adminName="Admin" />

      <main className="afrione-admin-content" style={{ flex: 1, padding: '24px 32px', maxWidth: '1200px', minWidth: 0 }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '28px' }}>
          <div>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '26px', fontWeight: 700, color: 'var(--ui-ink)' }}>
              Cas Complexes (Cas C)
            </h1>
            <p style={{ fontSize: '13px', color: 'var(--ui-muted)', marginTop: '4px' }}>
              Litiges graves — visionnez la vidéo et traitez le remboursement
            </p>
          </div>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            {flash && (
              <span style={{ fontSize: '12px', color: 'var(--ok)', background: 'rgba(31,107,58,0.1)', padding: '6px 14px', borderRadius: 'var(--r-pill)' }}>
                {flash}
              </span>
            )}
            <button className="afrione-action"
              onClick={load}
              style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 16px', background: '#fff', border: '1px solid var(--ui-border)', borderRadius: 'var(--r-control)', cursor: 'pointer', fontSize: '13px', color: 'var(--ui-muted)', boxShadow: NEU_SMALL }}
            >
              <RefreshCw size={14} /> Actualiser
            </button>
          </div>
        </div>

        {/* Filter tabs */}
        <div style={{ display: 'flex', gap: '8px', marginBottom: '24px' }}>
          {(['pending', 'reviewed'] as Filter[]).map(f => (
            <button className="afrione-action"
              key={f}
              onClick={() => setFilter(f)}
              style={{
                padding: '8px 20px', borderRadius: 'var(--r-pill)', border: 'none', cursor: 'pointer', fontSize: '13px', fontWeight: filter === f ? 600 : 400,
                background: filter === f ? '#cf450d' : '#fff',
                color:      filter === f ? '#fff'    : 'var(--ui-muted)',
                boxShadow:  filter === f ? 'none'    : NEU_SMALL,
                transition: 'all 0.15s',
              }}
            >
              {f === 'pending' ? `En attente (${reports.filter(r => !r.reviewed_by_admin).length})` : `Traités (${reports.filter(r => r.reviewed_by_admin).length})`}
            </button>
          ))}
        </div>

        {loading ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '200px' }}>
            <div style={{ width: '36px', height: '36px', border: '4px solid rgba(232,93,38,0.2)', borderTop: '4px solid var(--accent)', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: selected ? '1fr 1fr' : '1fr', gap: '20px' }}>

            {/* List */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {filtered.length === 0 && (
                <div style={{ textAlign: 'center', padding: '48px 0', color: 'var(--ui-muted)', fontSize: '14px' }}>
                  {filter === 'pending' ? 'Aucun Cas C en attente' : 'Aucun Cas C traité'}
                </div>
              )}
              {filtered.map(r => {
                const isSelected = selected?.id === r.id
                const mission = r.missions
                return (
                  <button className="afrione-action"
                    key={r.id}
                    onClick={() => { setSelected(isSelected ? null : r); setPartialAmount('') }}
                    style={{
                      display: 'flex', alignItems: 'flex-start', gap: '14px', padding: '16px 18px',
                      background: isSelected ? 'rgba(232,93,38,0.05)' : '#fff',
                      border: `1.5px solid ${isSelected ? '#cf450d' : 'var(--ui-border)'}`,
                      borderRadius: 'var(--r-card)', cursor: 'pointer', textAlign: 'left',
                      boxShadow: isSelected ? 'none' : NEU_SMALL, transition: 'all 0.15s',
                    }}
                  >
                    <div style={{
                      width: '40px', height: '40px', borderRadius: 'var(--r-control)', flexShrink: 0,
                      background: r.video_url ? 'rgba(232,93,38,0.1)' : 'rgba(107,97,90,0.1)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>
                      {r.video_url ? <Video size={18} color="#cf450d" /> : <AlertTriangle size={18} color="var(--ui-muted)" />}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--ui-ink)' }}>
                          {mission?.users?.name || 'Client'} — {mission?.category || '—'}
                        </span>
                        {r.refund_decision && (
                          <span style={{
                            fontSize: '12px', padding: '2px 8px', borderRadius: 'var(--r-pill)', fontWeight: 600,
                            background: `color-mix(in srgb, ${decisionLabel[r.refund_decision].color} 9%, transparent)`,
                            color: decisionLabel[r.refund_decision].color,
                          }}>
                            {decisionLabel[r.refund_decision].label}
                          </span>
                        )}
                        {mission?.insurance_taken && (
                          <span style={{ fontSize: '12px', padding: '2px 8px', borderRadius: 'var(--r-pill)', background: 'rgba(201,168,76,0.15)', color: 'var(--wait)', fontWeight: 600 }}>
                            Assuré
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--ui-muted)', marginTop: '3px' }}>
                        Artisan : {mission?.artisan_pros?.users?.name || '—'} · {mission?.artisan_pros?.metier || '—'}
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--ui-muted)', marginTop: '2px', display: 'flex', gap: '12px' }}>
                        <span>{mission?.total_price?.toLocaleString() ?? '—'} FCFA</span>
                        <span>{mission?.quartier || 'Abidjan'}</span>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                          <Clock size={10} />
                          {new Date(r.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}
                        </span>
                      </div>
                      {r.reason && (
                        <div style={{ fontSize: '12px', color: 'var(--ui-muted)', marginTop: '6px', background: 'var(--ui-canvas)', padding: '6px 10px', borderRadius: 'var(--r-control)', fontStyle: 'italic' }}>
                          "{r.reason}"
                        </div>
                      )}
                    </div>
                  </button>
                )
              })}
            </div>

            {/* Detail panel */}
            {selected && (
              <div style={{ background: '#fff', border: '1px solid var(--ui-border)', borderRadius: 'var(--r-card)', padding: '24px', boxShadow: NEU_SMALL, position: 'sticky', top: '24px', alignSelf: 'flex-start' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
                  <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--ui-ink)' }}>Détail du rapport</h2>
                  <button className="afrione-action" onClick={() => setSelected(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--ui-muted)' }}>✕</button>
                </div>

                {/* Video player */}
                {selected.video_url ? (
                  <div style={{ marginBottom: '20px' }}>
                    <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ui-muted)', textTransform: 'none', letterSpacing: '0', marginBottom: '8px' }}>
                      Vidéo soumise par le client
                    </div>
                    <video
                      src={selected.video_url}
                      controls
                      style={{ width: '100%', borderRadius: 'var(--r-control)', background: '#000', maxHeight: '280px' }}
                    />
                    <a
                      href={selected.video_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', marginTop: '8px', fontSize: '12px', color: 'var(--accent)', textDecoration: 'none' }}
                    >
                      <ExternalLink size={12} /> Ouvrir en plein écran
                    </a>
                  </div>
                ) : (
                  <div style={{ marginBottom: '20px', padding: '20px', background: 'var(--ui-canvas)', borderRadius: 'var(--r-control)', textAlign: 'center' }}>
                    <Video size={28} color="#D1D5DB" style={{ margin: '0 auto 8px' }} />
                    <p style={{ fontSize: '13px', color: 'var(--ui-muted)' }}>Aucune vidéo soumise</p>
                  </div>
                )}

                {/* Mission info */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '20px' }}>
                  {[
                    { icon: User,   label: 'Client',   value: selected.missions?.users?.name || '—' },
                    { icon: Wrench, label: 'Artisan',  value: selected.missions?.artisan_pros?.users?.name || '—' },
                    { icon: AlertTriangle, label: 'Catégorie', value: selected.missions?.category || '—' },
                    { icon: Clock,  label: 'Montant',  value: `${(selected.missions?.total_price ?? 0).toLocaleString()} FCFA` },
                  ].map(({ icon: Icon, label, value }) => (
                    <div key={label} style={{ padding: '10px 12px', background: 'var(--ui-canvas)', borderRadius: 'var(--r-control)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '3px' }}>
                        <Icon size={12} color="#6b615a" />
                        <span style={{ fontSize: '12px', color: 'var(--ui-muted)', textTransform: 'none', letterSpacing: '0' }}>{label}</span>
                      </div>
                      <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--ui-ink)' }}>{value}</div>
                    </div>
                  ))}
                </div>

                {selected.reason && (
                  <div style={{ marginBottom: '20px', padding: '12px 14px', background: 'rgba(180,35,24,0.04)', border: '1px solid rgba(180,35,24,0.2)', borderRadius: 'var(--r-control)' }}>
                    <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--danger)', marginBottom: '4px' }}>Motif déclaré</div>
                    <p style={{ fontSize: '13px', color: 'var(--ui-ink)', fontStyle: 'italic', margin: 0 }}>"{selected.reason}"</p>
                  </div>
                )}

                {/* Already reviewed */}
                {selected.reviewed_by_admin && selected.refund_decision ? (
                  <div style={{ padding: '14px', background: `color-mix(in srgb, ${decisionLabel[selected.refund_decision].color} 6%, transparent)`, border: `1px solid color-mix(in srgb, ${decisionLabel[selected.refund_decision].color} 19%, transparent)`, borderRadius: 'var(--r-control)' }}>
                    <div style={{ fontSize: '13px', fontWeight: 700, color: decisionLabel[selected.refund_decision].color, marginBottom: '4px' }}>
                      Décision : {decisionLabel[selected.refund_decision].label}
                    </div>
                    {selected.refund_amount ? (
                      <div style={{ fontSize: '12px', color: 'var(--ui-muted)' }}>
                        Montant remboursé : {selected.refund_amount.toLocaleString()} FCFA
                      </div>
                    ) : null}
                  </div>
                ) : (
                  /* Action buttons */
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ui-muted)', textTransform: 'none', letterSpacing: '0' }}>
                      Décision de remboursement
                    </div>

                    {/* Full refund */}
                    <button className="afrione-action"
                      onClick={() => !acting && decide('full')}
                      disabled={acting}
                      style={{
                        display: 'flex', alignItems: 'center', gap: '10px', padding: '12px 16px',
                        background: acting ? '#f7f6f4' : 'rgba(31,107,58,0.06)',
                        border: '1.5px solid rgba(31,107,58,0.3)', borderRadius: 'var(--r-control)',
                        cursor: acting ? 'default' : 'pointer', opacity: acting ? 0.6 : 1,
                      }}
                    >
                      <CheckCircle size={18} color="#1f6b3a" />
                      <div style={{ textAlign: 'left' }}>
                        <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--ok)' }}>Remboursement total</div>
                        <div style={{ fontSize: '12px', color: 'var(--ui-muted)' }}>{(selected.missions?.total_price ?? 0).toLocaleString()} FCFA au client</div>
                      </div>
                    </button>

                    {/* Partial refund */}
                    <div style={{ background: 'rgba(201,168,76,0.06)', border: '1.5px solid rgba(201,168,76,0.3)', borderRadius: 'var(--r-control)', padding: '12px 16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
                        <AlertTriangle size={18} color="#7a5200" />
                        <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--wait)' }}>Remboursement partiel</span>
                      </div>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <input className="afrione-field"
                          type="number"
                          placeholder="Montant FCFA"
                          value={partialAmount}
                          onChange={e => setPartialAmount(e.target.value)}
                          style={{
                            flex: 1, padding: '8px 12px', borderRadius: 'var(--r-control)', border: '1px solid rgba(201,168,76,0.4)',
                            background: '#fff', fontSize: '13px', color: 'var(--ui-ink)', outline: 'none',
                          }}
                        />
                        <button className="afrione-action"
                          onClick={() => !acting && partialAmount && decide('partial', parseInt(partialAmount))}
                          disabled={acting || !partialAmount}
                          style={{
                            padding: '8px 14px', background: '#C9A84C', color: '#fff', border: 'none',
                            borderRadius: 'var(--r-control)', cursor: !partialAmount || acting ? 'not-allowed' : 'pointer',
                            fontSize: '12px', fontWeight: 600, opacity: !partialAmount ? 0.5 : 1,
                          }}
                        >
                          Valider
                        </button>
                      </div>
                    </div>

                    {/* Refuse */}
                    <button className="afrione-action"
                      onClick={() => !acting && decide('refused')}
                      disabled={acting}
                      style={{
                        display: 'flex', alignItems: 'center', gap: '10px', padding: '12px 16px',
                        background: acting ? '#f7f6f4' : 'rgba(180,35,24,0.04)',
                        border: '1.5px solid rgba(180,35,24,0.25)', borderRadius: 'var(--r-control)',
                        cursor: acting ? 'default' : 'pointer', opacity: acting ? 0.6 : 1,
                      }}
                    >
                      <XCircle size={18} color="#b42318" />
                      <div style={{ textAlign: 'left' }}>
                        <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--danger)' }}>Refuser le remboursement</div>
                        <div style={{ fontSize: '12px', color: 'var(--ui-muted)' }}>Artisan crédité, travail validé</div>
                      </div>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  )
}
