'use client'
import { useState, useEffect } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import Navbar from '@/components/layout/Navbar'
import Brand from '@/components/brand/Brand'
import TradeCard from '@/components/home/TradeCard'
import { Zap, Star, Building2, Droplets, Hammer, Paintbrush, Ruler, Wind, Lock, LayoutGrid, Wrench, ChevronDown } from 'lucide-react'
import { supabase } from '@/lib/supabase'

/* ─── Static data ─────────────────────────────────────────────────────────── */
const SERVICES = [
  { label: 'Plomberie',     metier: 'Plomberie',     photo: '/editorial/metier-plomberie-2027.webp', position: '50% 50%' },
  { label: 'Électricité',   metier: 'Électricité',   photo: '/editorial/metier-electricite-2027.webp', position: '50% 50%' },
  { label: 'Maçonnerie',    metier: 'Maçonnerie',    photo: '/editorial/metier-maconnerie-2027.webp', position: '50% 50%' },
  { label: 'Peinture',      metier: 'Peinture',      photo: '/editorial/metier-peinture-2027.webp', position: '50% 50%' },
  { label: 'Menuiserie',    metier: 'Menuiserie',    photo: '/editorial/metier-menuiserie-2027.webp', position: '50% 50%' },
  { label: 'Climatisation', metier: 'Climatisation', photo: '/editorial/metier-climatisation-2027.webp', position: '50% 50%' },
  { label: 'Serrurerie',    metier: 'Serrurerie',    photo: '/editorial/metier-serrurerie-2027.webp', position: '50% 50%' },
  { label: 'Carrelage',     metier: 'Carrelage',     photo: '/editorial/metier-carrelage-2027.webp', position: '50% 50%' },
]

const METIER_ICON_MAP: Record<string, React.ElementType> = {
  'Plomberie': Droplets, 'Électricité': Zap, 'Maçonnerie': Hammer,
  'Peinture': Paintbrush, 'Menuiserie': Ruler, 'Climatisation': Wind,
  'Serrurerie': Lock, 'Carrelage': LayoutGrid,
}

const STEPS = [
  { title: 'Décrivez votre problème', desc: 'Dites ce qui ne va pas et dans quelle commune.' },
  { title: 'Choisissez un artisan',   desc: 'Comparez les profils adaptés à votre besoin.' },
  { title: 'Confirmez et payez',      desc: 'Validez le devis, puis payez avec Jèko.' },
  { title: 'Validez le travail',      desc: 'Confirmez l’intervention et notez l’artisan.' },
]

const FAQ_ITEMS = [
  { q: "Comment les artisans sont-ils vérifiés ?",   a: "Chaque artisan passe une vérification d'identité et de compétences avant d'être admis. Nous contrôlons leurs documents, leurs qualifications et vérifions leurs antécédents professionnels." },
  { q: "Comment fonctionne le paiement ?",           a: "Une fois le devis confirmé, le bouton Payer avec Jèko ouvre le checkout Jèko. Le statut du paiement apparaît ensuite dans votre mission." },
  { q: "Combien de temps pour trouver un artisan ?", a: "Le délai varie selon le métier, la commune et les disponibilités des artisans." },
  { q: "Que faire si je ne suis pas satisfait ?",    a: "Si la prestation ne correspond pas, ouvrez la mission et utilisez l’action permettant de signaler un problème. Le remboursement éventuel dépend de la résolution du litige." },
  { q: "Dans quels quartiers êtes-vous disponibles ?", a: "Nous couvrons Cocody, Plateau, Marcory, Yopougon, Adjamé, Abobo, Treichville et leurs environs. La couverture s'étend régulièrement." },
]

const GUARANTEES = [
  { title: 'Identité contrôlée',   desc: 'Nous vérifions l’identité et les compétences d’un artisan avant de l’admettre.' },
  { title: 'Paiement avec Jèko',   desc: 'Vous payez en ligne et retrouvez la confirmation dans votre mission.' },
  { title: 'Avis des clients',     desc: 'Lisez les notes et les avis disponibles avant de choisir.' },
  { title: 'Problème à signaler',  desc: 'Si le travail ne correspond pas, signalez-le depuis votre mission.' },
]

/* ─── Animation variants ──────────────────────────────────────────────────── */
const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.09 } } }
const fadeUp  = { hidden: { opacity: 0, y: 24 }, show: { opacity: 1, y: 0, transition: { type: 'spring' as const, stiffness: 90, damping: 18 } } }
const fadeIn  = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { duration: 0.5 } } }

/* ─── Page ────────────────────────────────────────────────────────────────── */
export default function HomePage() {
  const [topArtisans,     setTopArtisans]     = useState<any[]>([])
  const [topEntreprises,  setTopEntreprises]  = useState<any[]>([])
  const [loadingArtisans, setLoadingArtisans] = useState(true)

  useEffect(() => {
    const fetchArtisans = async () => {
      const [artisanRes, entrepriseRes] = await Promise.all([
        supabase.from('artisan_pros')
          .select('id, metier, tarif_min, rating_avg, rating_count, mission_count, users!artisan_pros_user_id_fkey(name, quartier, avatar_url)')
          .eq('kyc_status', 'approved').eq('is_test', false).order('rating_avg', { ascending: false }).limit(3),
        supabase.from('entreprises')
          .select('id, name, description, banner_url, secteurs, artisan_pros(id)')
          .eq('kyc_status', 'approved').eq('is_active', true).order('created_at', { ascending: false }).limit(3),
      ])
      setTopArtisans(artisanRes.data || [])
      setTopEntreprises(entrepriseRes.data || [])
      setLoadingArtisans(false)
    }

    fetchArtisans()
  }, [])

  const syne = { fontFamily: "'Satoshi', sans-serif" }      as const
  const body = { fontFamily: "'Inter', sans-serif" } as const

  return (
    <div className="afrione-home" style={{ background: '#fff', color: 'var(--ui-ink)', minHeight: '100vh' }}>
      <Navbar />

      {/* ━━━━ HERO — fond orange animé ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <section className="afrione-gradient home-hero" style={{ display: 'flex', flexDirection: 'column' }}>
        <div className="flex-1 flex flex-col page-container">
          <div className="home-hero-content home-hero-centered">
            <motion.div variants={stagger} initial="hidden" animate="show" className="home-hero-copy">

              {/* Headline */}
              <h1 className="home-hero-title home-hero-centered-title" style={{ ...syne, fontWeight: 700, color: 'white' }}>
                Trouvez le bon artisan au bon prix
              </h1>

              {/* Subtitle */}
              <motion.p variants={fadeUp} className="home-hero-subtitle"
                style={{ ...body, fontSize: '16px', maxWidth: '52ch', color: 'rgba(255,255,255,0.95)', marginBottom: '24px', lineHeight: 1.65 }}>
                Décrivez la panne, comparez des artisans à l’identité contrôlée, payez en ligne avec Jèko. Partout à Abidjan.
              </motion.p>

              <motion.div variants={fadeUp} className="home-hero-actions">
                <Link className="home-hero-action home-hero-action-primary" href="/diagnostic">
                  Décrire mon problème
                </Link>
                <Link className="home-hero-action" href="/artisans">
                  Voir les artisans
                </Link>
              </motion.div>

            </motion.div>
          </div>

        </div>
      </section>

      {/* ━━━━ MÉTIERS ━━━━ le seul geste fort de la page : les cartes qui ondulent et se glissent */}
      <section className="home-section home-section--tint" aria-labelledby="home-trades-title">
        <div className="page-container">
          <h2 id="home-trades-title" className="h-section">Tous vos corps de métier</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 md:gap-5">
            {SERVICES.map(({ label, metier, photo, position }, i) => (
              <TradeCard key={label} href={`/artisans?metier=${encodeURIComponent(metier)}`} label={label} photo={photo} position={position} index={i} />
            ))}
          </div>
        </div>
      </section>

      {/* ━━━━ COMMENT ÇA MARCHE ━━━━ quatre étapes dans l'ordre, donc numérotées */}
      <section className="home-section" aria-labelledby="home-how-title">
        <div className="page-container home-how">
          <div>
            <h2 id="home-how-title" className="h-section">Comment ça marche</h2>
            <ol className="home-steps">
              {STEPS.map(step => (
                <li key={step.title}>
                  <h3>{step.title}</h3>
                  <p>{step.desc}</p>
                </li>
              ))}
            </ol>
            <Link href="/diagnostic" className="btn-primary">Décrire mon problème</Link>
          </div>
          <figure className="home-how-photo-panel">
            <img src="/editorial/intervention.webp" alt="Un professionnel échange avec son client à domicile" width={1122} height={1402} loading="lazy" decoding="async" />
          </figure>
        </div>
      </section>

      {/* ━━━━ ARTISANS ━━━━ */}
      <section className="home-section home-section--tint" aria-labelledby="home-artisans-title">
        <div className="page-container">
          <figure className="home-featured-visual">
            <img src="/editorial/accueil-diagnostic-vocal-original.webp" alt="Illustration du concept de diagnostic vocal AfriOne, avec un artisan reçu à domicile" width={1440} height={810} loading="lazy" decoding="async" />
            <figcaption>Bientôt : décrivez votre panne à voix haute</figcaption>
          </figure>

          <div className="section-head">
            <h2 id="home-artisans-title" className="h-section">{topArtisans.some(a => a.rating_count > 0) ? 'Les mieux notés' : 'Artisans à Abidjan'}</h2>
            <Link href="/artisans" className="link-inline">Voir tous les artisans</Link>
          </div>

          {loadingArtisans ? (
            <div className="people people--loading" aria-busy="true" aria-label="Chargement des artisans"><span /><span /><span /></div>
          ) : topArtisans.length > 0 ? (
            <ul className="people">
              {topArtisans.map(a => {
                const MetierIcon = METIER_ICON_MAP[a.metier] || Wrench
                return (
                  <li key={a.id}>
                    <Link href={`/artisans/${a.id}`} className="person">
                      <span className="person__photo">
                        {a.users?.avatar_url ? <img src={a.users.avatar_url} alt="" /> : <MetierIcon size={24} aria-hidden="true" />}
                      </span>
                      <span className="person__who">
                        <strong>{a.users?.name || a.metier}</strong>
                        <span>{a.metier}{a.users?.quartier ? ` à ${a.users.quartier}` : ''}</span>
                      </span>
                      <span className="person__note">
                        {a.rating_count > 0
                          ? <><Star size={16} aria-hidden="true" /><span className="sr-only">Note </span>{a.rating_avg.toFixed(1)}</>
                          : 'Nouveau'}
                      </span>
                      <span className="person__fact">{a.mission_count > 0 ? `${a.mission_count} mission${a.mission_count > 1 ? 's' : ''}` : ''}</span>
                      <span className="person__price">{a.tarif_min > 0 ? `Dès ${a.tarif_min.toLocaleString('fr-FR')} FCFA` : 'Sur devis'}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          ) : (
            <div className="empty">
              <p>Aucun artisan n’est encore affiché ici. Décrivez votre problème pour lancer votre demande.</p>
              <Link href="/diagnostic" className="btn-primary">Décrire mon problème</Link>
            </div>
          )}

          {topEntreprises.length > 0 && (
            <div className="home-firms">
              <div className="section-head">
                <div>
                  <h3 className="h-sub">Pour un chantier à plusieurs métiers</h3>
                  <p className="section-note">Ces entreprises réunissent plusieurs artisans.</p>
                </div>
                <Link href="/entreprises" className="link-inline">Voir toutes les entreprises</Link>
              </div>
              <ul className="people">
                {topEntreprises.map(e => {
                  const n = (e.artisan_pros || []).length
                  return (
                    <li key={e.id}>
                      <Link href={`/entreprise-space/dashboard?id=${e.id}`} className="person person--firm">
                        <span className="person__photo">
                          {e.banner_url ? <img src={e.banner_url} alt="" /> : <Building2 size={24} aria-hidden="true" />}
                        </span>
                        <span className="person__who">
                          <strong>{e.name}</strong>
                          <span>{(e.secteurs || []).slice(0, 3).join(', ')}</span>
                        </span>
                        <span className="person__price">{n} artisan{n > 1 ? 's' : ''}</span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
        </div>
      </section>

      {/* ━━━━ GARANTIES ━━━━ */}
      <section className="home-section" aria-labelledby="home-trust-title">
        <div className="page-container home-split">
          <h2 id="home-trust-title" className="h-section">Ce qui vous protège</h2>
          <dl className="facts">
            {GUARANTEES.map(({ title, desc }) => (
              <div key={title}><dt>{title}</dt><dd>{desc}</dd></div>
            ))}
          </dl>
        </div>
      </section>

      {/* ━━━━ QUESTIONS ━━━━ */}
      <section className="home-section home-section--tint" aria-labelledby="home-faq-title">
        <div className="page-container home-split">
          <div>
            <h2 id="home-faq-title" className="h-section">Questions fréquentes</h2>
            <Link href="/aide" className="link-inline">Voir toute l’aide</Link>
          </div>
          <div className="faq">
            {FAQ_ITEMS.map(item => (
              <details key={item.q}>
                <summary>{item.q.replace(/ ([?!])/g, '\u00a0$1')}<ChevronDown size={18} aria-hidden="true" /></summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ━━━━ PROFESSIONNELS ━━━━ */}
      <section className="home-pro afrione-gradient" aria-labelledby="home-pro-title">
        <div className="page-container">
          <div>
            <h2 id="home-pro-title" className="h-section">Vous êtes artisan à Abidjan ?</h2>
            <p>Recevez des demandes près de chez vous et suivez vos missions sur AfriOne. L’inscription est gratuite.</p>
          </div>
          <div className="home-pro__actions">
            <Link className="home-hero-action home-hero-action-primary" href="/auth?tab=signup&role=artisan&redirect=%2Fartisan-space%2Fregister">Devenir artisan</Link>
            <Link className="home-hero-action" href="/entreprise-space/register">Inscrire mon entreprise</Link>
          </div>
        </div>
      </section>

      {/* ━━━━ PIED DE PAGE ━━━━ */}
      <footer className="site-foot">
        <div className="page-container">
          <div className="site-foot__brand">
            <Brand />
            <p>Des artisans à l’identité contrôlée, à Abidjan.</p>
          </div>
          <nav aria-label="Trouver un artisan">
            <h2>Trouver un artisan</h2>
            <Link href="/diagnostic">Décrire mon problème</Link>
            <Link href="/artisans">Artisans</Link>
            <Link href="/entreprises">Entreprises</Link>
          </nav>
          <nav aria-label="Professionnels">
            <h2>Professionnels</h2>
            <Link href="/artisan-space/dashboard">Espace artisan</Link>
            <Link href="/entreprise-space/register">Inscrire mon entreprise</Link>
          </nav>
          <nav aria-label="Aide">
            <h2>Aide</h2>
            <Link href="/aide">Aide et contact</Link>
          </nav>
          <p className="site-foot__legal">© {new Date().getFullYear()} AfriOne, Abidjan, Côte d’Ivoire</p>
        </div>
      </footer>
    </div>
  )
}
