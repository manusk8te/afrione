'use client'
import { useState } from 'react'
import Navbar from '@/components/layout/Navbar'
import PageHeader from '@/components/layout/PageHeader'
import { SUPPORT_EMAIL, SUPPORT_PHONE } from '@/lib/contact'
import { ChevronDown } from 'lucide-react'

const FAQS = {
  client: [
    { q: 'Comment fonctionne le diagnostic ?', a: 'Décrivez votre problème avec vos mots. AfriOne identifie le métier concerné, estime un prix à partir des tarifs pratiqués à Abidjan, puis prépare un résumé pour les artisans.' },
    { q: 'Comment est sécurisé mon paiement ?', a: 'Votre paiement avec Jèko est placé en séquestre sur le compte AfriOne. L\'artisan ne reçoit pas encore l\'argent. Les fonds ne sont libérés que lorsque vous validez la photo de fin de chantier et confirmez que vous êtes satisfait.' },
    { q: 'Que faire si je ne suis pas satisfait ?', a: 'Si la prestation n\'est pas conforme, vous pouvez ouvrir un litige directement depuis votre espace. Notre équipe étudie la situation et rend une décision dans les 48h. Remboursement partiel ou total possible.' },
    { q: 'Comment choisir entre les 3 artisans proposés ?', a: 'AfriOne propose trois artisans selon la distance, la note, la ponctualité, les missions réussies dans ce métier et la disponibilité. Comparez leurs avis et leur prix, puis choisissez.' },
    { q: 'Puis-je annuler une mission ?', a: 'Vous pouvez annuler une mission avant que l\'artisan n\'ait accepté, sans frais. Après acceptation mais avant démarrage, une pénalité de 10% s\'applique. Une fois la mission commencée, le paiement est engagé.' },
  ],
  artisan: [
    { q: 'Comment m\'inscrire comme artisan ?', a: 'Cliquez sur "Devenir artisan", renseignez votre profil (nom, métier, quartier, tarif), puis envoyez vos documents (carte d\'identité recto et verso, diplôme si vous en avez un). Votre dossier est vérifié en 24-48h.' },
    { q: 'Comment sont calculées mes commissions ?', a: 'AfriOne prend 12% du montant total de chaque mission. Vous gardez 88%. Sur une mission à 25 000 FCFA, vous recevez 22 000 FCFA. Le paiement est fait directement sur votre compte mobile money.' },
    { q: 'Quand est-ce que je reçois mon argent ?', a: 'Les fonds sont libérés dès que le client valide la photo de fin de chantier. En général dans les 30 minutes après la fin de la mission. Vous pouvez ensuite retirer votre solde.' },
    { q: 'Mon score baisse, que faire ?', a: 'Votre score est calculé sur : ponctualité, qualité du travail (notes clients), taux de réussite des missions, et rapidité de réponse aux demandes. Pour l\'améliorer : soyez ponctuel, soignez la qualité, répondez rapidement aux missions.' },
  ],
}

export default function AidePage() {
  const [tab, setTab] = useState<'client' | 'artisan'>('client')

  return (
    <div style={{ minHeight: '100vh', background: 'var(--ui-canvas)' }}>
      <Navbar />
      <PageHeader underNav width="narrow" title="Aide" subtitle="Le diagnostic, le paiement, les annulations et l’inscription des artisans." />
      <div style={{ padding: '32px 0 64px' }}>
        <div className="page-container" style={{ maxWidth: '896px' }}>

          {/* Tab */}
          <div className="tabs" role="group" aria-label="Choisir vos questions">
            {[
              { id: 'client' as const, label: 'Je cherche un artisan' },
              { id: 'artisan' as const, label: 'Je suis artisan' },
            ].map(t => (
              <button type="button" key={t.id} aria-pressed={tab === t.id} onClick={() => setTab(t.id)}>{t.label}</button>
            ))}
          </div>

          {/* FAQ */}
          <div className="faq">
            {FAQS[tab].map(item => (
              <details key={item.q}>
                <summary>{item.q.replace(/ ([?!])/g, '\u00a0$1')}<ChevronDown size={18} aria-hidden="true" /></summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>

          {/* Contact */}
          <section style={{ marginTop: '56px' }}>
            <h2 className="h-sub">Votre réponse n’est pas ici ?</h2>
            <p className="section-note" style={{ marginBottom: '20px' }}>Écrivez-nous à {SUPPORT_EMAIL}. Précisez votre commune et, si vous en avez une, la mission concernée.</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
              <a href={`mailto:${SUPPORT_EMAIL}`} className="btn-primary">Écrire un e-mail</a>
              {SUPPORT_PHONE && <a href={`https://wa.me/${SUPPORT_PHONE}`} target="_blank" rel="noopener noreferrer" className="btn-outline">Écrire sur WhatsApp</a>}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
