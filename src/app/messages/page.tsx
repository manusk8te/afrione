'use client'
import { useState,useEffect,useCallback,useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { MessageCircle, Search, ChevronRight, RefreshCw, Wrench, ArrowRight } from 'lucide-react'
import Navbar from '@/components/layout/Navbar'
import { useAuth } from '@/contexts/AuthContext'
import { clientApi } from '@/lib/client-api'
import { missionLabel } from '@/lib/client-navigation'

type Conversation={id:string;participant:string|null;category:string|null;status:string;role:'client'|'artisan';isTest:boolean;updatedAt:string|null;preview:string|null;fromMe:boolean}
export default function MessagesPage(){
  const {user,loading:authLoading}=useAuth(); const router=useRouter()
  const [conversations,setConversations]=useState<Conversation[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[search,setSearch]=useState('')
  const currentUser=useRef(user?.id);currentUser.current=user?.id
  const [view,setView]=useState<'all'|'active'|'history'>('active')
  const load=useCallback(async(signal?:AbortSignal,quiet=false)=>{
    const requestUser=user?.id
    if(!requestUser)return
    const current=()=>!signal?.aborted&&currentUser.current===requestUser
    if(!quiet){setLoading(true);setError('')}
    try{const res=await clientApi('/api/inbox',{signal,cache:'no-store'});const body=await res.json();if(!res.ok)throw Error(body.error||'Chargement impossible.');if(current()){setConversations(body.conversations??[]);setError('')}}
    catch(e){if(current())setError(e instanceof Error?e.message:'Chargement impossible.')}
    finally{if(current())setLoading(false)}
  },[user?.id])
  useEffect(()=>{
    if(authLoading)return
    setConversations([]);setLoading(true)
    if(!user){router.replace('/auth?redirect=%2Fmessages');return}
    const ctl=new AbortController();void load(ctl.signal)
    const refresh=()=>{if(document.visibilityState==='visible')void load(ctl.signal,true)}
    const timer=window.setInterval(refresh,20000);window.addEventListener('focus',refresh)
    return()=>{ctl.abort();window.clearInterval(timer);window.removeEventListener('focus',refresh)}
  },[authLoading,user?.id,router,load])
  const closed=(c:Conversation)=>['completed','cancelled'].includes(c.status)
  const visible=conversations.filter(c=>(view==='all'||(view==='history'?closed(c):!closed(c)))&&`${c.participant??''} ${c.category??''} ${c.preview??''}`.toLocaleLowerCase('fr').includes(search.trim().toLocaleLowerCase('fr')))
  return <div className="ux-inbox-page"><Navbar/><main id="main-content" className="ux-container ux-inbox"><div className="ux-inbox-header"><div><h1>Messages</h1><p>Toutes les discussions liées à vos interventions.</p></div><button type="button" className="ux-outline ux-refresh" onClick={()=>void load()} disabled={loading} aria-label="Actualiser les conversations"><RefreshCw size={17} aria-hidden="true"/></button></div><div className="ux-inbox-tools"><div className="ux-inbox-search"><Search size={18} aria-hidden="true"/><label htmlFor="inbox-search" className="sr-only">Rechercher une conversation</label><input id="inbox-search" type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Rechercher une conversation"/></div><div className="ux-segment" role="group" aria-label="Filtrer les conversations">{([['active','En cours'],['history','Historique'],['all','Toutes']]as const).map(([v,label])=><button type="button" key={v} onClick={()=>setView(v)} aria-pressed={view===v}>{label}</button>)}</div></div>
  {loading?<div className="ux-empty" role="status">Chargement de vos conversations…</div>:error?<div className="ux-empty" role="alert"><h2>Impossible de charger les messages</h2><p>{error}</p><button className="ux-primary" onClick={()=>void load()}>Réessayer</button></div>:visible.length?<ul className="ux-thread-list">{visible.map(c=><li key={c.id}><Link href={`/warroom/${c.id}`} className="ux-thread"><div className="ux-thread-icon"><Wrench size={21} aria-hidden="true"/></div><div className="ux-thread-body"><div><strong>{c.participant||c.category||'Intervention'}</strong><time dateTime={c.updatedAt??undefined}>{c.updatedAt?new Date(c.updatedAt).toLocaleDateString('fr-FR',{day:'numeric',month:'short'}):''}</time></div><p>{c.preview?(c.fromMe?'Vous : ':'')+c.preview:'Ouvrir la discussion'}</p><span>{c.participant&&c.category?c.category+' · ':''}{missionLabel(c.status)} · {c.role==='artisan'?'Prestataire':'Client'}{c.isTest?' · Test':''}</span></div><ChevronRight size={19} aria-hidden="true"/></Link></li>)}</ul>:<div className="ux-empty"><span className="ux-empty-icon"><MessageCircle size={28} aria-hidden="true"/></span><h2>{search?'Aucun résultat':conversations.length?'Aucune discussion dans cette catégorie':'Vos conversations apparaîtront ici'}</h2><p>{search?'Essayez une autre recherche.':conversations.length?'Consultez les autres onglets.':'Choisissez un professionnel pour démarrer une discussion.'}</p>{!conversations.length&&<Link className="ux-primary" href="/artisans">Trouver un artisan <ArrowRight size={17} aria-hidden="true"/></Link>}</div>}
  <Link href="/dashboard" className="ux-text-link ux-back-link">Revenir à mes missions <ChevronRight size={17} aria-hidden="true"/></Link></main></div>
}
