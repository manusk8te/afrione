'use client'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { Home, ClipboardList, MessageCircle, UserRound } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'

const visible = new Set(['/','/artisans','/entreprises','/dashboard','/diagnostics','/messages','/aide','/artisan-space/dashboard','/entreprise-space/dashboard'])
export default function MobileDock() {
  const path=usePathname(), params=useSearchParams()
  const {user} = useAuth()
  if (!visible.has(path)) return null
  const profile=path==='/dashboard' && params.get('tab')==='profil'
  const target=(href:string)=>user?href:`/auth?redirect=${encodeURIComponent(href)}`
  const items=[
    {label:'Accueil', Icon:Home, href:'/', active:['/','/artisans','/entreprises'].includes(path)},
    {label:'Missions', Icon:ClipboardList, href:target('/dashboard'), active: !profile && ['/dashboard','/diagnostics'].includes(path)},
    {label:'Messages', Icon:MessageCircle, href:target('/messages'), active:path==='/messages'},
    {label:'Compte', Icon:UserRound, href:target('/dashboard?tab=profil'), active:profile},
  ]
  return <nav className="ux-mobile-dock" aria-label="Navigation principale mobile">{items.map(({label,Icon,href,active})=><Link key={label} href={href} aria-current={active?'page':undefined}><Icon size={23} strokeWidth={active?2.45:1.75} aria-hidden="true"/><span>{label}</span></Link>)}</nav>
}
