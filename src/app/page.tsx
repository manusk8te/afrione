'use client'

import { useState, useEffect, type FormEvent } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowRight, ArrowUpRight, MapPin, Search, ShieldCheck, MessageCircle, ClipboardCheck, ChevronRight, Wrench, Zap, Droplets, Hammer, Paintbrush, Ruler, Wind, Lock, LayoutGrid, HelpCircle, Star } from 'lucide-react'
import Navbar from '@/components/layout/Navbar'
import Brand from '@/components/brand/Brand'
import { useAuth } from '@/contexts/AuthContext'
import { supabase } from '@/lib/supabase'

const trades = [
  { name:'Plomberie', image:'/metier-plomberie.jpg', Icon:Droplets },
  { name:'Électricité', image:'/metier-electricite.jpg', Icon:Zap },
  { name:'Climatisation', image:'/metier-climatisation.jpg', Icon:Wind },
  { name:'Menuiserie', image:'/metier-menuiserie.jpg', Icon:Ruler },
  { name:'Peinture', image:'/metier-peinture.jpg', Icon:Paintbrush },
  { name:'Maçonnerie', image:'/metier-maconnerie.jpg', Icon:Hammer },
  { name:'Serrurerie', image:'/metier-serrurerie.jpg', Icon:Lock },
  { name:'Carrelage', image:'/metier-carrelage.jpg', Icon:LayoutGrid },
]

export default function HomePage() {
  const { user, userName } = useAuth()
  const router = useRouter()
  const [need, setNeed] = useState('')
  const [error, setError] = useState('')
  const [professionals,setProfessionals] = useState<any[]>([])
  useEffect(()=>{
    let active=true
    void supabase.from('artisan_pros').select('id,metier,rating_avg,mission_count,users!artisan_pros_user_id_fkey(name,quartier)').eq('kyc_status','approved').eq('is_test',false).order('rating_avg',{ascending:false,nullsFirst:false}).limit(3).then(({data,error})=>{if(active&&!error)setProfessionals(data??[])})
    return()=>{active=false}
  },[])
  function start(e:FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const description=need.trim()
    if (!description) { setError('Décrivez brièvement votre besoin.'); return }
    // Keep the text out of the URL/referrers. Session storage preserves it
    // across the same-tab authentication journey without sharing it externally.
    try { sessionStorage.setItem('afrione:diagnostic-draft', description) } catch { setError('Impossible de conserver ce texte. Ouvrez le diagnostic pour continuer.'); return }
    router.push('/diagnostic?from=home')
  }
  return (
    <div className="ux-home">
      <Navbar />
      <main id="main-content" className="ux-main">
        <section className="ux-hero ux-container" aria-labelledby="home-title">
          <div className="ux-hero-content">
            <div className="ux-location"><MapPin size={16} aria-hidden="true"/> Abidjan, Côte d’Ivoire</div>
            <h1 id="home-title">Un artisan pour<br className="ux-desktop-break"/> chaque <span>besoin.</span></h1>
            <p className="ux-lead">Trouvez un professionnel, échangez avec lui et suivez votre intervention au même endroit.</p>
            <form onSubmit={start} className="ux-search-form">
              <label htmlFor="home-need">Que souhaitez-vous faire ?</label>
              <div className="ux-search-input"><Search size={20} aria-hidden="true"/><input id="home-need" value={need} onChange={e=>{setNeed(e.target.value);setError('')}} maxLength={500} placeholder="Ex. Réparer une fuite d’eau" autoComplete="off" aria-describedby={error? 'home-need-error':undefined} aria-invalid={!!error}/><button type="submit" className="ux-primary">Décrire <ArrowRight size={18} aria-hidden="true"/></button></div>
              {error && <p id="home-need-error" role="alert" className="ux-error">{error}</p>}
            </form>
            <div className="ux-hero-links"><Link className="ux-outline" href="/artisans"><Wrench size={17} aria-hidden="true"/> Choisir un artisan <ChevronRight size={17} aria-hidden="true"/></Link><Link href="/diagnostic" className="ux-text-link">Diagnostic guidé <ArrowRight size={16} aria-hidden="true"/></Link></div>
            <div className="ux-assurance"><span><ShieldCheck size={17} aria-hidden="true"/> Annuaire de professionnels</span><span><ClipboardCheck size={17} aria-hidden="true"/> Devis à confirmer</span><span><MessageCircle size={17} aria-hidden="true"/> Discussion intégrée</span></div>
          </div>
          <div className="ux-hero-photo"><Image src="/services-hero-v2.png" fill priority sizes="(max-width: 767px) 1px, (max-width: 1023px) 42vw, 560px" alt="Un client accueille un artisan chez lui"/><div className="ux-photo-caption"><div className="ux-photo-icon"><ShieldCheck size={24} aria-hidden="true"/></div><div><strong>Le bon professionnel.</strong><span>Du premier échange à la fin de l’intervention.</span></div></div></div>
        </section>
        {user && <section className="ux-container ux-resume" aria-label="Votre activité"><div><strong>Bonjour{userName ? ` ${userName.split(' ')[0]}` : ''}.</strong><p>Retrouvez vos demandes et vos conversations.</p></div><div><Link href="/dashboard" className="ux-outline">Mes missions <ChevronRight size={17} aria-hidden="true"/></Link><Link href="/messages" className="ux-outline"><MessageCircle size={17} aria-hidden="true"/> Messages</Link></div></section>}
        <section className="ux-container ux-services" aria-labelledby="service-title">
          <div className="ux-section-heading"><div><h2 id="service-title">Quel service recherchez-vous ?</h2><p>Choisissez directement un métier pour trouver les professionnels.</p></div><Link href="/artisans" className="ux-text-link">Tous les services <ArrowRight size={17} aria-hidden="true"/></Link></div>
          <div className="ux-trade-grid">{trades.map(({name,image,Icon})=><Link className="ux-trade" key={name} href={`/artisans?metier=${encodeURIComponent(name)}`}><div className="ux-trade-image"><Image src={image} alt="" fill sizes="(max-width: 540px) 45vw, (max-width: 900px) 24vw, 260px"/><span className="ux-trade-symbol"><Icon size={19} aria-hidden="true"/></span></div><div className="ux-trade-label"><strong>{name}</strong><ArrowUpRight size={16} aria-hidden="true"/></div></Link>)}</div>
        </section>
        {professionals.length>0&&<section className="ux-container ux-professionals"><div className="ux-section-heading"><div><h2>Des professionnels à découvrir</h2><p>Consultez leur profil avant d’engager une discussion.</p></div><Link href="/artisans" className="ux-text-link">Voir les artisans <ArrowRight size={17} aria-hidden="true"/></Link></div><div className="ux-how-grid">{professionals.map(a=><Link className="ux-professional" key={a.id} href={`/artisans/${a.id}`}><div className="ux-thread-icon"><Wrench size={22} aria-hidden="true"/></div><div><strong>{a.users?.name||a.metier||'Artisan'}</strong><p>{a.metier}{a.users?.quartier?' · '+a.users.quartier:''}</p>{Number(a.rating_avg)>0&&<span><Star size={14} aria-hidden="true"/> {Number(a.rating_avg).toLocaleString('fr-FR',{maximumFractionDigits:1})}/5</span>}</div><ChevronRight size={18} aria-hidden="true"/></Link>)}</div></section>}
        <section className="ux-container ux-how" aria-labelledby="how-title"><div className="ux-section-heading"><div><h2 id="how-title">Votre intervention, en trois étapes.</h2><p>Un parcours simple, avec le devis et les échanges au même endroit.</p></div></div><div className="ux-how-grid">{[
          {Icon:Search,title:'Choisir ou décrire',text:'Sélectionnez un artisan directement ou décrivez le problème pour être guidé.',href:'/artisans'},
          {Icon:MessageCircle,title:'Échanger et confirmer',text:'Discutez du besoin avec le professionnel et vérifiez le devis avant de payer.',href:'/diagnostic'},
          {Icon:ClipboardCheck,title:'Suivre et valider',text:'Retrouvez les étapes de l’intervention, les échanges et le suivi de votre mission.',href:'/dashboard'},
        ].map(({Icon,title,text,href})=><Link key={title} className="ux-step" href={href}><span><Icon size={24} aria-hidden="true"/></span><h3>{title}</h3><p>{text}</p><ArrowRight size={17} className="ux-step-arrow" aria-hidden="true"/></Link>)}</div></section>
        <section className="ux-container ux-provider"><div><h2>Vous êtes professionnel ?</h2><p>Présentez vos services, gérez vos demandes et échangez avec vos clients.</p></div><div><Link className="ux-primary" href="/artisan-space/register">Devenir artisan <ArrowRight size={18} aria-hidden="true"/></Link><Link className="ux-outline" href="/entreprise-space/register">Inscrire une entreprise</Link></div></section>
      </main>
      <footer className="ux-footer"><div className="ux-container"><Link href="/" aria-label="AfriOne, accueil"><Brand/></Link><nav aria-label="Liens utiles"><Link href="/artisans">Services</Link><Link href="/entreprises">Entreprises</Link><Link href="/aide"><HelpCircle size={16} aria-hidden="true"/> Aide</Link></nav><span>AfriOne · Abidjan</span></div></footer>
    </div>
  )
}
