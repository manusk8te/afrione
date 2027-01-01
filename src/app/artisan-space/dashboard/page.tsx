'use client'
import PageHeader from '@/components/layout/PageHeader'
export const dynamic = 'force-dynamic'
import { Bell as UiBell, Circle as UiCircle, ClipboardList as UiClipboardList, Info as UiInfo, Lightbulb as UiLightbulb, MapPin as UiMapPin, MessageCircle as UiMessageCircle, Siren as UiSiren, Wallet as UiWallet, Zap as UiZap } from 'lucide-react'
import { useState, useEffect, useRef, useCallback } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Zap, Star, Clock, CheckCircle, Wallet, Camera, Calendar,
  Edit3, Save, X, Plus, Trash2, MapPin, Briefcase, Upload,
  Image as ImageIcon, MessageCircle, Bell, Building2, Search, LogOut, ClipboardList
} from 'lucide-react'
import { DISPATCH_TIMEOUT_SECONDS } from '@/lib/dispatch-window'
import { systemMessageText } from '@/lib/ui-text'
import MissionRow from '@/components/artisan/MissionRow'
import NotificationBell from '@/components/artisan/NotificationBell'
import { missionStatus, GROUP_TITLE } from '@/lib/mission-status'
import Journey, { type JourneyStep } from '@/components/journey/Journey'
import SpaceSwitch from '@/components/layout/SpaceSwitch'
import Brand from '@/components/brand/Brand'
import { clientApi } from '@/lib/client-api'
import { supabase } from '@/lib/supabase'
import toast from 'react-hot-toast'
import { usePushNotifications } from '@/hooks/usePushNotifications'
import { useIsMobile } from '@/hooks/useIsMobile'

const NEU_SHADOW = 'var(--ui-shadow-card)'
const NEU_SMALL  = 'var(--ui-shadow-soft)'

const TABS = [
  { id: 'missions',      label: 'Missions',    icon: Clock },
  { id: 'messages',      label: 'Messages',    icon: MessageCircle },
  { id: 'profile',       label: 'Mon Profil',  icon: Edit3 },
  { id: 'portfolio',     label: 'Portfolio',   icon: ImageIcon },
  { id: 'wallet',        label: 'Portefeuille',icon: Wallet },
  { id: 'materiaux',     label: 'Matériaux',   icon: Briefcase, href: '/artisan-space/materiaux' },
  { id: 'questionnaire', label: 'Questionnaire', icon: ClipboardList, href: '/artisan-space/questionnaire' },
]

const QUARTIERS_ABJ = [
  'Cocody','Plateau','Marcory','Treichville','Adjamé','Abobo',
  'Yopougon','Koumassi','Port-Bouët','Attécoubé','Bingerville','Anyama'
]

type UrgentOffer = {
  id: string
  mission_id: string
  expires_at: string
  category: string | null
  quartier: string | null
  total_price: number | null
}

type StandardRequest = { id: string; category: string | null; quartier: string | null }

export default function ArtisanDashboardPage() {
  const router = useRouter()
  const isMobile = useIsMobile()
  const [tab, setTab] = useState('missions')
  const [available, setAvailable] = useState(false)
  const [kycDocsComplete, setKycDocsComplete] = useState(false)
  const [kycSubmitted, setKycSubmitted] = useState(false)
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get('tab')
    if (wanted && ['missions', 'messages', 'profile', 'portfolio', 'wallet'].includes(wanted)) setTab(wanted)
  }, [])
  const [currentUserId, setCurrentUserId] = useState<string | null>(null)
  const { status: pushStatus, enable: enablePush } = usePushNotifications(currentUserId)
  const [enablingPush, setEnablingPush] = useState(false)
  const [user, setUser] = useState<any>(null)
  const [artisan, setArtisan] = useState<any>(null)
  const [missions, setMissions] = useState<any[]>([])
  const [completedMissions, setCompletedMissions] = useState<any[]>([])
  const [wallet, setWallet] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [conversations, setConversations] = useState<any[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [saving, setSaving] = useState(false)

  // ── Mission urgente en attente ────────────────────────────────────────────
  const [standardRequests, setStandardRequests] = useState<StandardRequest[]>([])
  const [urgentOffers, setUrgentOffers] = useState<UrgentOffer[]>([])
  const [urgentNow, setUrgentNow] = useState(Date.now)
  const urgentLoadVersion = useRef(0)
  const [respondingUrgent, setRespondingUrgent] = useState(false)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [saveMsg, setSaveMsg] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const portfolioInputRef = useRef<HTMLInputElement>(null)

  // Champs éditables
  const [bio, setBio] = useState('')
  const [specialties, setSpecialties] = useState<string[]>([])
  const [newSpecialty, setNewSpecialty] = useState('')
  const [quartiers, setQuartiers] = useState<string[]>([])
  // `tariMin` — le « f » manquait. Le setter s'appelait bien `setTarifMin`,
  // mais la variable qu'il alimentait ne portait pas le nom qu'on lisait
  // ailleurs : la valeur était en écriture seule, orpheline, et `tarif_min`
  // n'a jamais atteint la base. Personne ne l'a vu, `tariMin` n'étant
  // référencé nulle part.
  //
  // L'enjeu : `resolveHourlyRate` (src/lib/pricing-agent.ts) lit
  // `artisan_pros.tarif_min` en PRIORITÉ 1, avant les données terrain et le
  // repli marché. Aucun artisan ne pouvait donc peser sur son propre prix.
  const [tarifMin, setTarifMin] = useState(0)
  const [yearsExp, setYearsExp] = useState(0)
  const [certifications, setCertifications] = useState<string[]>([])
  const [newCertif, setNewCertif] = useState('')
  const [portfolioUrls, setPortfolioUrls] = useState<string[]>([])
  const [confirmDeletePhoto, setConfirmDeletePhoto] = useState<string | null>(null)

  // Questionnaire
  const [questionnaireStatus, setQuestionnaireStatus] = useState<'pending'|'approved'|'rejected'|null|'none'>('none')

  // Entreprise
  const [artisanEntreprise, setArtisanEntreprise] = useState<any>(null)
  const [pendingRequest, setPendingRequest] = useState<any>(null)
  const [entrepriseSearch, setEntrepriseSearch] = useState('')
  const [entrepriseResults, setEntrepriseResults] = useState<any[]>([])
  const [joiningEntreprise, setJoiningEntreprise] = useState(false)

  // Recalcule le nombre de messages non lus en temps réel
  const refreshUnread = async (artisanId: string, artisanUserId: string, missionIds: string[]) => {
    if (!missionIds.length) return
    const { count } = await supabase
      .from('chat_history')
      .select('*', { count: 'exact', head: true })
      .in('mission_id', missionIds)
      .is('read_at', null)
      .neq('sender_id', artisanUserId)
    setUnreadCount(count || 0)
  }

  useEffect(() => {
    let realtimeChannel: any = null

    const init = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) { router.push('/auth?redirect=' + encodeURIComponent(window.location.pathname + window.location.search)); return }
      setUser(session.user)
      setCurrentUserId(session.user.id)

      const { data: artisanData } = await supabase
        .from('artisan_pros')
        .select('*')
        .eq('user_id', session.user.id)
        .single()

      if (artisanData) {
        setArtisan(artisanData)

        // Fetch questionnaire status
        try {
          const questRes = await fetch('/api/artisan-questionnaire', {
            headers: { Authorization: `Bearer ${session.access_token}` },
          })
          if (questRes.ok) {
            const questData = await questRes.json()
            setQuestionnaireStatus(questData ? questData.status : null)
          }
        } catch {
          setQuestionnaireStatus(null)
        }

        if (artisanData.entreprise_id) {
          const { data: ent } = await supabase
            .from('entreprises')
            .select('id, name, banner_url, secteurs')
            .eq('id', artisanData.entreprise_id)
            .single()
          if (ent) setArtisanEntreprise(ent)
        } else {
          // Chercher une demande en attente
          const { data: req } = await supabase
            .from('entreprise_requests')
            .select('id, status, entreprises(id, name, secteurs)')
            .eq('artisan_id', artisanData.id)
            .eq('status', 'pending')
            .maybeSingle()
          if (req) setPendingRequest(req)
        }

        setBio(artisanData.bio || '')
        setSpecialties(artisanData.specialties || [])
        setQuartiers(artisanData.quartiers || [])
        setTarifMin(artisanData.tarif_min || 0)
        setYearsExp(artisanData.years_experience || 0)
        setCertifications(artisanData.certifications || [])
        setPortfolioUrls(artisanData.portfolio || [])

        const { data: allMissions } = await supabase
          .from('missions')
          .select('*, scheduled_at, users!missions_client_id_fkey(name, quartier), proof_of_work(photo_after_urls, artisan_notes), diagnostics(ai_summary, category_detected)')
          .eq('artisan_id', artisanData.id)
          .order('created_at', { ascending: false })
        setMissions(allMissions || [])
        setCompletedMissions((allMissions || []).filter((m: any) => m.status === 'completed'))

        // Charger conversations avec dernier message
        const activeMissions = (allMissions || []).filter((m: any) =>
          ['negotiation','en_cours','payment','matching','scheduled','en_route'].includes(m.status)
        )
        const convos = await Promise.all(activeMissions.map(async (m: any) => {
          const { data: lastMsg } = await supabase
            .from('chat_history')
            .select('text, created_at, sender_id, read_at, type, sender_type')
            .eq('mission_id', m.id)
            .order('created_at', { ascending: false })
            .limit(1)
            .single()
          return { ...m, lastMessage: lastMsg }
        }))
        setConversations(convos)

        const activeMissionIds = activeMissions.map((m: any) => m.id)

        // Compter messages non lus
        await refreshUnread(artisanData.id, artisanData.user_id, activeMissionIds)

        // Abonnement temps réel — nouvelles missions ET nouveaux messages
        realtimeChannel = supabase
          .channel(`artisan-realtime-${artisanData.id}`)
          // Nouvelles missions assignées à cet artisan
          .on('postgres_changes', {
            event: 'INSERT', schema: 'public', table: 'missions',
            filter: `artisan_id=eq.${artisanData.id}`,
          }, async (payload: any) => {
            const newM = payload.new
            setMissions(prev => [newM, ...prev])
            // Ajouter à conversations si statut actif
            if (['negotiation','en_cours','payment','matching'].includes(newM.status)) {
              setConversations(prev => [{ ...newM, lastMessage: null }, ...prev])
            }
            toast('Nouvelle mission reçue !', {
              style: { background: '#FFFFFF', color: 'var(--ui-ink)', fontWeight: 600, boxShadow: NEU_SMALL },
              duration: 5000,
            })
          })
          // Nouveaux messages sur les missions actives
          .on('postgres_changes', {
            event: 'INSERT', schema: 'public', table: 'chat_history',
          }, async (payload: any) => {
            if (!activeMissionIds.includes(payload.new.mission_id)) return
            setConversations(prev => prev.map(c =>
              c.id === payload.new.mission_id ? { ...c, lastMessage: payload.new } : c
            ))
            if (payload.new.sender_id !== artisanData.user_id) {
              setUnreadCount(n => n + 1)
            }
          })
          .subscribe()

        const { data: walletData } = await supabase
          .from('wallets')
          .select('*')
          .eq('artisan_id', artisanData.id)
          .single()
        setWallet(walletData)
      }
      setLoading(false)
    }
    init()
    return () => { if (realtimeChannel) supabase.removeChannel(realtimeChannel) }
  }, [])

  const loadUrgentDispatch = useCallback(async () => {
    const version = ++urgentLoadVersion.current
    const { data, error } = await supabase.rpc('list_urgent_offers')
    if (!error && version === urgentLoadVersion.current) {
      setUrgentNow(Date.now())
      setUrgentOffers(data ?? [])
    }
  }, [])

  useEffect(() => {
    if (!artisan?.id) return
    let active = true
    let pending = false
    const refresh = async () => {
      if (pending || document.hidden) return
      pending = true
      try {
        const { data, error } = await supabase.from('missions').select('id,category,quartier')
          .eq('artisan_id', artisan.id).eq('status', 'negotiation')
          .is('provider_accepted_at', null).order('updated_at', { ascending: false })
        if (active && !error) setStandardRequests(data ?? [])
        if (active) void loadUrgentDispatch()
      } finally {
        pending = false
      }
    }
    void refresh()
    const timer = window.setInterval(refresh, 4000)
    window.addEventListener('focus', refresh)
    return () => {
      active = false
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [artisan?.id, loadUrgentDispatch])

  useEffect(() => {
    const target = new URLSearchParams(window.location.search).get('offer')
    if (!target || !urgentOffers.some(offer => offer.mission_id === target)) return
    const card = document.getElementById(`offer-${target}`)
    if (card && card.dataset.opened !== 'true') {
      card.dataset.opened = 'true'
      card.scrollIntoView({ block: 'center' })
      card.focus({ preventScroll: true })
    }
  }, [urgentOffers])

  const hasUrgentOffers = urgentOffers.length > 0

  useEffect(() => {
    if (artisan) setAvailable(artisan.is_available === true)
  }, [artisan])

  useEffect(() => {
    if (!artisan?.id || !currentUserId) return
    Promise.all([
      supabase.from('kyc_security').select('cni_front_url, cni_back_url, submitted_at').eq('artisan_id', artisan.id).maybeSingle(),
      supabase.from('users').select('avatar_url').eq('id', currentUserId).maybeSingle(),
    ]).then(([kyc, profile]) => {
      setKycDocsComplete(!!(kyc.data?.cni_front_url && kyc.data?.cni_back_url && profile.data?.avatar_url))
      setKycSubmitted(!!kyc.data?.submitted_at)
    })
  }, [artisan?.id, currentUserId])

  const toggleAvailability = async () => {
    if (!artisan) return
    const next = !available
    setAvailable(next)
    const { error } = await supabase.from('artisan_pros').update({ is_available: next }).eq('id', artisan.id)
    if (error) {
      setAvailable(!next)
      toast.error('Impossible de changer votre disponibilité. Réessayez.')
      return
    }
    setArtisan((a: any) => ({ ...a, is_available: next }))
    toast.success(next ? 'Vous êtes disponible : vous recevez les nouvelles demandes.' : 'Vous êtes indisponible : aucune nouvelle demande ne vous sera envoyée.')
  }

  useEffect(() => {
    if (!hasUrgentOffers) return
    const timer = setInterval(() => {
      const now = Date.now()
      setUrgentNow(now)
      setUrgentOffers(offers => offers.some(offer => Date.parse(offer.expires_at) <= now)
        ? offers.filter(offer => Date.parse(offer.expires_at) > now)
        : offers)
    }, 500)
    return () => clearInterval(timer)
  }, [hasUrgentOffers])

  useEffect(() => {
    if (!artisan?.id) return
    loadUrgentDispatch()

    // Realtime : nouvelle tentative de dispatch pour cet artisan
    const channel = supabase
      .channel(`urgent-dispatch:${artisan.id}`)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'dispatch_attempts',
        filter: `artisan_id=eq.${artisan.id}`,
      }, () => {
        loadUrgentDispatch()
        toast('Mission urgente disponible !', {
          duration: 8000,
          style: { background: 'var(--accent)', color: 'white', fontWeight: 700 },
        })
      })
      .on('postgres_changes', {
        event: 'UPDATE', schema: 'public', table: 'dispatch_attempts',
        filter: `artisan_id=eq.${artisan.id}`,
      }, () => loadUrgentDispatch())
      .subscribe(status => {
        if (status === 'SUBSCRIBED') void loadUrgentDispatch()
      })

    return () => {
      urgentLoadVersion.current++
      supabase.removeChannel(channel)
    }
  }, [artisan?.id, loadUrgentDispatch])

  const respondUrgent = async (missionId: string, response: 'accepted' | 'refused') => {
    if (!artisan || respondingUrgent) return
    setRespondingUrgent(true)

    // La carte reste ouverte tant qu'on ne sait pas ce qui s'est passé : la
    // fermer d'avance faisait disparaître définitivement une offre encore
    // valable dès qu'une requête échouait.
    const closeCard = () => {
      urgentLoadVersion.current++
      setUrgentOffers(offers => offers.filter(offer => offer.mission_id !== missionId))
    }

    let res: Response
    let data: any
    try {
      res  = await clientApi('/api/dispatch/respond', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ mission_id: missionId, artisan_id: artisan.id, response }),
      })
      data = await res.json().catch(() => ({}))
    } catch {
      setRespondingUrgent(false)
      toast.error('Connexion perdue — votre réponse n\'est pas partie. Réessayez.')
      return
    }

    setRespondingUrgent(false)

    // Un échec HTTP ne doit JAMAIS retomber dans la branche succès : c'est ce
    // qui annonçait « Mission acceptée ! » puis redirigeait vers une warroom
    // sur une mission que l'artisan n'avait pas obtenue.
    if (!res.ok || data.ok === false) {
      switch (data.code) {
        case 'already_taken': {
          const name = data.taken_by?.name || 'un autre artisan'
          const at   = data.taken_by?.at
            ? new Date(data.taken_by.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
            : null
          toast(`Mission prise par ${name}${at ? ` à ${at}` : ''}`, { icon: <UiZap className="ui-glyph" aria-hidden="true" />, duration: 6000 })
          closeCard()
          break
        }
        case 'expired':
          toast.error('Le délai de réponse est dépassé.')
          closeCard()
          break
        case 'mission_gone':
          toast.error(data.error || "La mission n'est plus disponible.")
          // `retryable` = la mission existe toujours mais la prise a été
          // refusée : l'offre reste ouverte, l'artisan peut retenter.
          if (!data.retryable) closeCard()
          break
        case 'already_answered':
          toast(data.error || 'Offre déjà clôturée.', { icon: <UiInfo className="ui-glyph" aria-hidden="true" /> })
          closeCard()
          break
        // L'artisan est bloqué par SA propre mission en cours, pas par un
        // concurrent. La carte reste ouverte : s'il clôture l'autre mission
        // avant expiration, il peut encore prendre celle-ci.
        case 'artisan_busy':
          toast.error(data.error || 'Vous avez déjà une mission en cours.', { duration: 7000 })
          break
        case 'attempt_not_found':
        case 'mission_not_found':
          toast.error(data.error || 'Offre introuvable.')
          closeCard()
          break
        default:
          toast.error(data.error || `Réponse non enregistrée (${res.status}). Réessaie.`)
      }
      loadUrgentDispatch()
      return
    }

    closeCard()

    if (response === 'accepted') {
      toast.success('Mission acceptée ! Rends-toi chez le client.')
      router.push(`/suivi/${missionId}`)
    } else {
      void loadUrgentDispatch()
      toast(data.refunded ? 'Mission refusée — le client est remboursé.' : 'Mission refusée')
    }
  }

  // Upload avatar
  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !user) return
    setUploadingAvatar(true)
    try {
      const ext = file.name.split('.').pop()
      const path = `avatars/${user.id}-${Date.now()}.${ext}`
      const { error: upErr } = await supabase.storage
        .from('avatars')
        .upload(path, file)
      if (upErr) throw upErr
      const { data: { publicUrl } } = supabase.storage.from('avatars').getPublicUrl(path)
      await supabase.from('users').update({ avatar_url: publicUrl }).eq('id', user.id)
      setUser((u: any) => ({ ...u, user_metadata: { ...u.user_metadata, avatar_url: publicUrl } }))
      setSaveMsg('Photo mise à jour ✓')
      setTimeout(() => setSaveMsg(''), 3000)
    } catch (err: any) {
      setSaveMsg('Erreur upload: ' + err.message)
    }
    setUploadingAvatar(false)
  }

  // Upload photo portfolio manuelle
  const handlePortfolioUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    if (!files.length || !artisan) return
    setSaving(true)
    try {
      const newUrls: string[] = []
      for (const file of files) {
        const ext = file.name.split('.').pop()
        const path = `portfolio/${artisan.id}/${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`
        const { error: upErr } = await supabase.storage
          .from('portfolio')
          .upload(path, file, { upsert: false })
        if (upErr) throw upErr
        const { data: { publicUrl } } = supabase.storage.from('portfolio').getPublicUrl(path)
        newUrls.push(publicUrl)
      }
      const updated = [...portfolioUrls, ...newUrls]
      await supabase.from('artisan_pros').update({ portfolio: updated }).eq('id', artisan.id)
      setPortfolioUrls(updated)
      setSaveMsg(`${newUrls.length} photo(s) ajoutée(s) ✓`)
      setTimeout(() => setSaveMsg(''), 3000)
    } catch (err: any) {
      setSaveMsg('Erreur upload: ' + err.message)
    }
    setSaving(false)
  }

  // Supprimer photo portfolio (avec confirmation deux étapes)
  const removePortfolioPhoto = async (url: string) => {
    if (confirmDeletePhoto !== url) { setConfirmDeletePhoto(url); return }
    setConfirmDeletePhoto(null)
    const updated = portfolioUrls.filter(u => u !== url)
    await supabase.from('artisan_pros').update({ portfolio: updated }).eq('id', artisan.id)
    setPortfolioUrls(updated)
  }

  // ── Entreprise ─────────────────────────────────────────────────────────
  const searchEntreprises = async (q: string) => {
    setEntrepriseSearch(q)
    if (q.trim().length < 2) { setEntrepriseResults([]); return }
    const { data } = await supabase
      .from('entreprises')
      .select('id, name, secteurs, banner_url')
      .eq('kyc_status', 'approved')
      .ilike('name', `%${q.trim()}%`)
      .limit(5)
    setEntrepriseResults(data || [])
  }

  const requestJoinEntreprise = async (ent: any) => {
    if (!artisan) return
    setJoiningEntreprise(true)
    const { data, error } = await supabase
      .from('entreprise_requests')
      .insert({ artisan_id: artisan.id, entreprise_id: ent.id, status: 'pending' })
      .select('id, status, entreprises(id, name, secteurs)')
      .single()
    if (error) {
      toast.error('Erreur lors de la demande')
    } else {
      setPendingRequest(data)
      setEntrepriseSearch('')
      setEntrepriseResults([])
      toast.success(`Demande envoyée à ${ent.name} ✓`)
    }
    setJoiningEntreprise(false)
  }

  const cancelRequest = async () => {
    if (!pendingRequest) return
    await supabase.from('entreprise_requests').delete().eq('id', pendingRequest.id)
    setPendingRequest(null)
    toast('Demande annulée')
  }

  const leaveEntreprise = async () => {
    if (!artisan || !artisanEntreprise) return
    await supabase.from('artisan_pros').update({ entreprise_id: null }).eq('id', artisan.id)
    const name = artisanEntreprise.name
    setArtisanEntreprise(null)
    toast(`Vous avez quitté ${name}`)
  }

  // Sauvegarder le profil
  const saveProfile = async () => {
    if (!artisan) return

    // Plancher légal SMIG×2 ≈ 866 F/h : le moteur de prix l'applique de toute
    // façon (Math.max dans resolveHourlyRate), autant le dire ici plutôt que
    // de laisser l'artisan croire qu'il a fixé un tarif que rien n'honore.
    const tarif = tarifMin > 0 ? tarifMin : null
    if (tarif !== null && tarif < 866) {
      setSaveMsg('Le tarif horaire ne peut pas être inférieur à 866 FCFA/h.')
      return
    }
    const annees = yearsExp > 0 ? yearsExp : null
    if (annees !== null && annees > 60) {
      setSaveMsg("Années d'expérience invalides.")
      return
    }

    setSaving(true)
    const { error } = await supabase
      .from('artisan_pros')
      .update({
        bio,
        specialties,
        quartiers,
        certifications,
        // Absents jusqu'ici : le formulaire les affichait sans jamais les
        // enregistrer, donc le tarif déclaré restait invisible du moteur.
        tarif_min:        tarif,
        years_experience: annees,
        updated_at: new Date().toISOString(),
      })
      .eq('id', artisan.id)
    setSaving(false)
    if (!error) {
      setSaveMsg('Profil sauvegardé ✓')
      setTimeout(() => setSaveMsg(''), 3000)
    } else {
      setSaveMsg('Erreur: ' + error.message)
    }
  }

  const toggleQuartier = (q: string) => {
    setQuartiers(prev => prev.includes(q) ? prev.filter(x => x !== q) : [...prev, q])
  }

  const userName = user?.user_metadata?.name || user?.email?.split('@')[0] || 'Artisan'
  const avatarUrl = user?.user_metadata?.avatar_url

  // Toutes les photos de missions complétées (auto)
  const missionPhotos = completedMissions.flatMap((m: any) =>
    (m.proof_of_work?.[0]?.photo_after_urls || []).map((url: string) => ({
      url, category: m.category || m.diagnostics?.[0]?.category_detected || 'Intervention',
      date: m.completed_at, source: 'auto' as const,
    }))
  ).filter(p => p.url)

  // Photos manuelles du portfolio
  const manualPhotos = portfolioUrls.map(url => ({ url, category: 'Portfolio', date: null, source: 'manual' as const }))

  // Toutes les photos combinées
  const allPhotos = [...missionPhotos, ...manualPhotos]

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center" style={{background:'var(--ui-canvas)'}}>
      <div style={{width:'40px',height:'40px',border:'4px solid rgba(232,93,38,0.2)',borderTop:'4px solid var(--accent)',borderRadius:'50%',animation:'spin 1s linear infinite'}} />
    </div>
  )

  // ── Carte offre urgente — affichée dans Missions ET dans la messagerie ────
  // 60s pour répondre, premier qui accepte prend la mission.
  const URGENT_WINDOW_MS = DISPATCH_TIMEOUT_SECONDS * 1000
  const urgentOfferCard = urgentOffers.map(offer => {
    const urgentTimeLeft = Math.max(0, Date.parse(offer.expires_at) - urgentNow)
    return (
      <div key={offer.id} id={`offer-${offer.mission_id}`} tabIndex={-1} style={{
        marginBottom: '12px',
        background: 'linear-gradient(135deg, #1f1a17, #2D1200)',
        border: '2px solid rgba(232,93,38,0.6)',
        borderRadius: 'var(--r-card)',
        padding: '20px',
        boxShadow: '0 0 40px rgba(232,93,38,0.25)',
        animation: 'urgentPulse 2s ease-in-out infinite',
      }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
          <div style={{ width: '36px', height: '36px', borderRadius: 'var(--r-control)', background: 'linear-gradient(135deg,#cf450d,#cf450d)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, boxShadow: '0 4px 12px rgba(232,93,38,0.5)' }}>
            <Zap size={18} color="white" />
          </div>
          <div>
            <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--accent)', letterSpacing: '0' }}>Mission urgente</div>
            <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.4)' }}>Le premier artisan qui accepte prend la mission</div>
          </div>
          {/* Countdown */}
          <div style={{ marginLeft: 'auto', textAlign: 'right' }}>
            <div style={{
              fontSize: '28px', fontWeight: 700, fontFamily: 'var(--font-body)',
              color: urgentTimeLeft > 30000 ? '#cf450d' : urgentTimeLeft > 12000 ? '#7a5200' : '#b42318',
              lineHeight: 1,
            }}>
              {Math.ceil(urgentTimeLeft / 1000)}s
            </div>
            <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.3)' }}>restantes</div>
          </div>
        </div>

        {/* Barre de progression */}
        <div style={{ width: '100%', height: '4px', background: 'rgba(255,255,255,0.08)', borderRadius: '4px', overflow: 'hidden', marginBottom: '16px' }}>
          <div style={{
            height: '100%',
            width: `${Math.min(100, (urgentTimeLeft / URGENT_WINDOW_MS) * 100)}%`,
            background: urgentTimeLeft > 30000 ? '#cf450d' : urgentTimeLeft > 12000 ? '#7a5200' : '#b42318',
            borderRadius: '4px',
            transition: 'width 0.2s linear, background 0.5s',
          }} />
        </div>

        {/* Infos mission */}
        <div style={{ background: 'rgba(255,255,255,0.04)', borderRadius: 'var(--r-control)', padding: '12px 14px', marginBottom: '16px' }}>
          <div style={{ fontSize: '16px', fontWeight: 700, color: 'white', marginBottom: '4px' }}>
            {offer.category || 'Intervention'}
          </div>
          <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.45)', display: 'flex', gap: '12px' }}>
            {offer.quartier && <span><UiMapPin className="ui-glyph" aria-hidden="true" /> {offer.quartier}</span>}
            {(offer.total_price ?? 0) > 0 && (
              <span><UiWallet className="ui-glyph" aria-hidden="true" /> {offer.total_price?.toLocaleString()} FCFA</span>
            )}
          </div>
        </div>

        {/* Boutons */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
          <button className="afrione-action"
            onClick={() => !respondingUrgent && respondUrgent(offer.mission_id, 'refused')}
            disabled={respondingUrgent}
            style={{ padding: '14px', background: 'rgba(180,35,24,0.12)', border: '1.5px solid rgba(180,35,24,0.4)', borderRadius: 'var(--r-control)', color: 'var(--danger)', fontSize: '14px', fontWeight: 700, cursor: respondingUrgent ? 'not-allowed' : 'pointer', opacity: respondingUrgent ? 0.5 : 1 }}
          >
            ✕ Refuser
          </button>
          <button className="afrione-action"
            onClick={() => !respondingUrgent && respondUrgent(offer.mission_id, 'accepted')}
            disabled={respondingUrgent}
            style={{ padding: '14px', background: respondingUrgent ? 'rgba(232,93,38,0.3)' : 'linear-gradient(135deg,#cf450d,#cf450d)', border: 'none', borderRadius: 'var(--r-control)', color: 'white', fontSize: '14px', fontWeight: 700, cursor: respondingUrgent ? 'not-allowed' : 'pointer', boxShadow: respondingUrgent ? 'none' : '0 4px 16px rgba(232,93,38,0.45)' }}
          >
            {respondingUrgent ? '…' : 'Accepter'}
          </button>
        </div>
      </div>
    )
  })

  return (
    <div className="min-h-screen mobile-artisan mission-mobile" style={{background:'var(--ui-canvas)'}}>
      {/* Barre du haut : logo, bascule Client | Artisan, disponibilité, photo */}
      <header className="artisan-top">
        <div className="page-container artisan-top__inner">
          <Link href="/" aria-label="Accueil AfriOne" className="artisan-top__brand"><Brand /></Link>
          <div className="artisan-top__switch"><SpaceSwitch artisanHref="/artisan-space/dashboard" block={isMobile} /></div>
          <div className="artisan-top__right">
            {saveMsg && <span className="artisan-top__saved">{saveMsg}</span>}
            <button type="button" className="avail" data-on={available} aria-pressed={available} onClick={toggleAvailability}
              title={available ? 'Cliquez pour devenir indisponible' : 'Cliquez pour recevoir des demandes'}>
              <span className="avail__dot" aria-hidden="true" />
              {available ? 'Disponible' : 'Indisponible'}
            </button>
            <button type="button" className="artisan-top__avatar" onClick={() => fileInputRef.current?.click()} title="Changer la photo" aria-label="Changer la photo de profil">
              {uploadingAvatar
                ? <span className="wr-spinner" style={{borderColor:'rgba(207,69,13,0.3)',borderTopColor:'#cf450d'}} />
                : avatarUrl
                  ? <img src={avatarUrl} alt="" />
                  : <span>{userName[0].toUpperCase()}</span>}
            </button>
            <input ref={fileInputRef} type="file" accept="image/*" style={{display:'none'}} onChange={handleAvatarUpload} />
          </div>
        </div>
      </header>

      {/* ── En-tête orange compact : titre + cloche de notifications ── */}
      <PageHeader width="narrow" title="Mon tableau de bord" subtitle="Vos demandes, vos missions et votre argent.">
          <NotificationBell
            pushStatus={pushStatus}
            enabling={enablingPush}
            onEnablePush={async () => {
              setEnablingPush(true)
              const ok = await enablePush()
              setEnablingPush(false)
              if (ok) toast.success('Notifications activées !')
              else toast.error('Permission refusée — activez-les dans les paramètres du navigateur.')
            }}
            items={[
              ...urgentOffers.map(o => ({
                id: 'urgent-' + o.mission_id,
                kind: 'urgent' as const,
                title: 'Mission urgente',
                subtitle: `${o.category || 'Intervention'} · ${o.quartier || 'Abidjan'}`,
                onSelect: () => {
                  setTab('missions')
                  setTimeout(() => document.getElementById('offres-urgentes')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60)
                },
              })),
              ...standardRequests.map(r => ({
                id: r.id,
                kind: 'request' as const,
                title: 'Nouvelle demande',
                subtitle: `${r.category || 'Intervention'} · ${r.quartier || 'Abidjan'}`,
                href: `/warroom/${r.id}`,
              })),
            ]}
          />
      </PageHeader>

      <div className="page-container" style={{padding:isMobile?'20px 16px 48px':'28px 32px 64px',maxWidth:'896px',position:'relative'}}>

        {/* Header card */}
        <div className="acard" style={{padding:'20px',marginBottom:'20px',display:'flex',alignItems:'center',gap:'14px',flexWrap:isMobile?'wrap':'nowrap'}}>
          <div
            onClick={() => fileInputRef.current?.click()}
            style={{width:'72px',height:'72px',borderRadius:'var(--r-card)',overflow:'hidden',cursor:'pointer',border:'2px dashed var(--ui-border)',flexShrink:0,background:'var(--ui-canvas)',display:'flex',alignItems:'center',justifyContent:'center',position:'relative'}}
            title="Changer la photo"
          >
            {avatarUrl
              ? <img src={avatarUrl} alt="" style={{width:'100%',height:'100%',objectFit:'cover'}} />
              : <Camera size={24} style={{color: 'var(--ui-muted)'}} />
            }
            <div style={{position:'absolute',inset:0,background:'rgba(0,0,0,0.4)',display:'flex',alignItems:'center',justifyContent:'center',opacity:0,transition:'opacity 0.2s'}}
              onMouseEnter={e => (e.currentTarget.style.opacity='1')}
              onMouseLeave={e => (e.currentTarget.style.opacity='0')}
            >
              <Camera size={20} color="white" />
            </div>
          </div>
          <div style={{flex:1}}>
            <h1 className="font-display" style={{fontSize:'20px',fontWeight:700,color:'var(--ui-ink)'}}>{userName}</h1>
            <p style={{fontSize:'14px',color:'var(--ui-muted)'}}>{artisan?.metier || 'Artisan'} · {user?.user_metadata?.quartier || 'Abidjan'}</p>
            {artisan && (
              <div style={{display:'flex',alignItems:'center',gap:'16px',marginTop:'8px'}}>
                <span style={{display:'flex',alignItems:'center',gap:'4px',fontSize:'13px',color:'var(--ui-ink)'}}>
                  <Star size={14} color="#C9A84C" fill="#C9A84C" /> {artisan.rating_avg?.toFixed(1) || '0.0'}
                  <span style={{color:'var(--ui-muted)',fontSize:'12px'}}>({artisan.rating_count || 0})</span>
                </span>
                <span style={{fontSize:'13px',color:'var(--ui-muted)'}}>{artisan.mission_count || completedMissions.length} missions</span>
                {artisan.kyc_status === 'approved' && (
                  <span style={{fontSize:'13px',color: 'var(--ok)',background:'rgba(31,107,58,0.1)',padding:'2px 8px',borderRadius:'var(--r-pill)'}}>✓ KYC Vérifié</span>
                )}
              </div>
            )}
          </div>
          <div style={{textAlign:isMobile?'left':'right',borderTop:isMobile?'1px solid var(--ui-border)':'none',paddingTop:isMobile?'12px':'0',width:isMobile?'100%':'auto'}}>
            <div className="font-display afrione-gradient-text" style={{fontSize:'28px',fontWeight:700}}>
              {(wallet?.balance_available || 0).toLocaleString()}
            </div>
            <div style={{fontSize:'12px',color:'var(--ui-muted)'}}>FCFA disponible</div>
          </div>
        </div>

        {/* Tabs */}
        <div className="mobile-artisan-tabs" style={{display:'flex',background:'#FFFFFF',border:'1px solid var(--ui-border)',borderRadius:'var(--r-control)',padding:'4px',marginBottom:'20px',gap:'4px',overflowX:'auto',boxShadow:NEU_SMALL}}>
          {TABS.map(t => {
            const isActive = tab === t.id
            const sharedStyle: React.CSSProperties = {
              flexShrink:0,padding:isMobile?'10px 12px':'10px',borderRadius:'var(--r-control)',border:'none',cursor:'pointer',
              display:'flex',alignItems:'center',justifyContent:'center',gap:'5px',
              fontSize:isMobile?'12px':'13px',fontWeight:500,transition:'all 0.2s',position:'relative',
              background: isActive ? '#FFFFFF' : 'transparent',
              boxShadow: isActive ? NEU_SMALL : 'none',
              color: isActive ? '#cf450d' : 'var(--ui-muted)',
              textDecoration:'none',
            }
            const content = (
              <>
                <t.icon size={13} /> {t.label}
                {t.id === 'messages' && hasUrgentOffers ? (
                  <span style={{position:'absolute',top:'4px',right:'4px',fontSize: '12px',animation:'urgentPulse 1s ease-in-out infinite'}}><UiSiren className="ui-glyph" aria-hidden="true" /></span>
                ) : t.id === 'messages' && unreadCount > 0 && (
                  <span className="afrione-gradient" style={{position:'absolute',top:'6px',right:'6px',width:'16px',height:'16px',borderRadius:'50%',fontSize:'10px',color:'white',display:'flex',alignItems:'center',justifyContent:'center',fontWeight:700}}>
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </>
            )
            if ((t as any).href) {
              return <Link key={t.id} href={(t as any).href} style={sharedStyle}>{content}</Link>
            }
            return (
              <button className="afrione-action" key={t.id} onClick={() => setTab(t.id)} style={sharedStyle}>{content}</button>
            )
          })}
        </div>

        {/* ===== ONGLET MISSIONS ===== */}
        {tab === 'missions' && (
          <div style={{display:'flex',flexDirection:'column',gap:'16px'}}>

            {/* ── Mission urgente en attente ── */}
            <div id="offres-urgentes">{urgentOfferCard}</div>

            {/* Parcours d'inscription : visible tant que le profil n'est pas complet */}
            {(artisan?.kyc_status !== 'approved' || questionnaireStatus !== 'approved') && (
              <Journey
                title="Terminer votre inscription"
                intro="Quelques étapes pour apparaître dans l’annuaire et recevoir des clients."
                steps={((): JourneyStep[] => {
                  const kyc = artisan?.kyc_status
                  const kycDone = kyc === 'approved'
                  const kycState = kycDone ? 'done' : kyc === 'rejected' ? 'problem' : kycSubmitted ? 'waiting' : 'current'
                  const q = questionnaireStatus
                  const qState = q === 'approved' ? 'done' : q === 'pending' ? 'waiting' : q === 'rejected' ? 'problem' : (kycState === 'current' || kycState === 'problem' ? 'todo' : 'current')
                  return [
                    { id: 'account', title: 'Compte créé', help: '', state: 'done', status: 'Terminé' },
                    { id: 'profile', title: 'Métier et zone choisis', help: '', state: 'done', status: 'Terminé' },
                    {
                      id: 'kyc', title: 'Vérifier votre identité',
                      help: 'Envoyez votre carte d’identité (recto et verso) et une photo de vous. C’est obligatoire pour recevoir des missions.',
                      state: kycState,
                      status: kycDone ? 'Identité vérifiée' : kyc === 'rejected' ? 'Documents refusés' : kycSubmitted ? 'En vérification (24 à 48 h)' : kycDocsComplete ? 'À envoyer pour vérification' : 'À faire',
                      href: kycDocsComplete && !kycSubmitted && kyc !== 'rejected' ? '/artisan-space/kyc#submit' : '/artisan-space/kyc',
                      cta: kyc === 'rejected' ? 'Renvoyer mes documents' : kycDocsComplete && !kycSubmitted ? 'Envoyer pour vérification' : 'Envoyer mes documents',
                    },
                    {
                      id: 'questionnaire', title: 'Remplir le questionnaire',
                      help: 'Vos tarifs, vos zones et votre matériel. Cela permet de calculer des devis justes pour vos clients.',
                      state: qState,
                      status: q === 'approved' ? 'Validé' : q === 'pending' ? 'En vérification (24 à 48 h)' : q === 'rejected' ? 'À corriger' : 'À faire',
                      href: '/artisan-space/questionnaire',
                      cta: q === 'rejected' ? 'Corriger mon questionnaire' : 'Remplir le questionnaire',
                    },
                    {
                      id: 'online', title: 'Recevoir des clients',
                      help: 'Une fois votre identité vérifiée, vous êtes visible dans l’annuaire. Passez « Disponible » en haut de la page pour recevoir des demandes.',
                      state: kycDone ? 'done' : 'todo',
                      status: kycDone ? (available ? 'Vous êtes en ligne' : 'Passez en « Disponible »') : undefined,
                    },
                  ]
                })()}
              />
            )}

            {/* Agenda — interventions programmées */}
            {missions.filter(m => m.status === 'scheduled' && m.scheduled_at).length > 0 && (
              <div>
                <div style={{display:'flex',alignItems:'center',gap:'8px',marginBottom:'10px'}}>
                  <Calendar size={15} color="#7a5200" />
                  <span className="font-display" style={{fontSize:'15px',fontWeight:700,color:'var(--ui-ink)'}}>Prochaines interventions</span>
                </div>
                {missions.filter(m => m.status === 'scheduled' && m.scheduled_at).map(m => {
                  const d = new Date(m.scheduled_at)
                  const now = new Date()
                  const isToday = d.toDateString() === now.toDateString()
                  const isTomorrow = new Date(now.getTime() + 86400000).toDateString() === d.toDateString()
                  const diffDays = Math.ceil((d.getTime() - now.getTime()) / 86400000)
                  const timeStr = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
                  const dateLabel = isToday ? `Aujourd'hui à ${timeStr}`
                    : isTomorrow ? `Demain à ${timeStr}`
                    : `${d.toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'})} à ${timeStr}`
                  return (
                    <div key={m.id} style={{background:'#FFFFFF',boxShadow:NEU_SHADOW,borderRadius:'var(--r-card)',padding:'16px',display:'flex',alignItems:'center',gap:'14px',border:`2px solid ${isToday?'#cf450d':'rgba(201,168,76,0.4)'}`,marginBottom:'8px'}}>
                      <div style={{
                        width:'52px',height:'52px',flexShrink:0,borderRadius:'var(--r-control)',
                        background: isToday ? 'rgba(232,93,38,0.08)' : 'rgba(201,168,76,0.08)',
                        display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',
                      }}>
                        <span className={isToday ? 'afrione-gradient-text' : ''} style={{fontSize: '12px',fontWeight:700,color: isToday?undefined:'#7a5200',textTransform: 'none'}}>
                          {d.toLocaleDateString('fr-FR',{month:'short'})}
                        </span>
                        <span style={{fontSize:'22px',fontWeight:700,color:'var(--ui-ink)',lineHeight:1}}>{d.getDate()}</span>
                      </div>
                      <div style={{flex:1,minWidth:0}}>
                        <div style={{fontWeight:700,fontSize:'14px',color:'var(--ui-ink)'}}>{m.users?.name || 'Client'}</div>
                        <div className={isToday ? 'afrione-gradient-text' : ''} style={{fontSize:'13px',fontWeight:600,color:isToday?undefined:'#7a5200',marginTop:'2px'}}>{dateLabel}</div>
                        {!isToday && diffDays > 0 && <div style={{fontSize:'12px',color:'var(--ui-muted)'}}>Dans {diffDays} jour{diffDays>1?'s':''}</div>}
                      </div>
                      <Link href={`/suivi/${m.id}`} className="afrione-gradient" style={{
                        padding:'8px 14px',color:'white',borderRadius:'var(--r-control)',
                        fontSize:'12px',fontWeight:700,textDecoration:'none',flexShrink:0,
                      }}>
                         Démarrer
                      </Link>
                    </div>
                  )
                })}
              </div>
            )}

            {missions.length === 0 ? (
              <div className="card" style={{ padding: 40, textAlign: 'center' }}>
                <h3 className="font-display" style={{ fontSize: 20, fontWeight: 700, color: 'var(--ui-ink)', margin: '0 0 8px' }}>Aucune mission pour l’instant</h3>
                <p style={{ color: 'var(--ui-muted)', fontSize: 14, margin: 0 }}>Les nouvelles missions apparaîtront ici.</p>
              </div>
            ) : (['todo', 'wait', 'done'] as const).map(group => {
              const rows = missions.filter(m => missionStatus(m.status).group === group)
              if (rows.length === 0) return null
              const list = rows.map(m => {
                const st = missionStatus(m.status)
                const when = m.completed_at ? new Date(m.completed_at).toLocaleDateString('fr-FR') : ''
                return (
                  <MissionRow
                    key={m.id}
                    href={st.cta ? st.cta.to(m.id) : `/warroom/${m.id}`}
                    name={m.users?.name || 'Client'}
                    subtitle={`${m.category || m.diagnostics?.[0]?.category_detected || '—'} · ${m.users?.quartier || m.quartier || 'Abidjan'}`}
                    status={m.status}
                    note={m.status === 'completed' && when ? `Terminée le ${when}` : m.total_price ? `${Number(m.total_price).toLocaleString('fr-FR')} FCFA` : undefined}
                    action={group === 'todo' || m.status === 'disputed' ? st.cta?.label : undefined}
                  />
                )
              })
              return group === 'done' ? (
                <div key={group} className="mgroup">
                  <details>
                    <summary className="mgroup__title">{GROUP_TITLE[group]} <span>{rows.length}</span></summary>
                    <div className="mgroup">{list}</div>
                  </details>
                </div>
              ) : (
                <div key={group} className="mgroup">
                  <h3 className="mgroup__title">{GROUP_TITLE[group]} <span>{rows.length}</span></h3>
                  {list}
                </div>
              )
            })}
          </div>
        )}

        {/* ===== ONGLET MESSAGES ===== */}
        {tab === 'messages' && (
          <div style={{display:'flex',flexDirection:'column',gap:'12px'}}>
            {/* Offre urgente en tête de messagerie — 60s, premier qui accepte */}
            {urgentOfferCard}
            {conversations.length === 0 && !hasUrgentOffers ? (
              <div className="acard" style={{padding:'48px',textAlign:'center'}}>
                <MessageCircle size={40} style={{margin:'0 auto 16px',color:'var(--ui-border)'}} />
                <h3 className="font-display" style={{fontSize:'18px',fontWeight:700,color:'var(--ui-ink)',marginBottom:'8px'}}>Aucune conversation</h3>
                <p style={{color:'var(--ui-muted)',fontSize:'14px'}}>Les messages de vos clients apparaîtront ici</p>
              </div>
            ) : (() => {
              const isUnread = (c: any) => !!c.lastMessage && !c.lastMessage.read_at && c.lastMessage.sender_id !== artisan?.user_id
              const stamp = (c: any) => (c.lastMessage ? new Date(c.lastMessage.created_at).getTime() : 0)
              const sorted = [...conversations].sort((x, y) => stamp(y) - stamp(x))
              const unread = sorted.filter(isUnread)
              const read = sorted.filter(c => !isUnread(c))
              const short = (c: any) => {
                if (!c.lastMessage) return ''
                const d = new Date(c.lastMessage.created_at)
                return d.toDateString() === new Date().toDateString()
                  ? d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
                  : d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })
              }
              const row = (c: any) => {
                const st = missionStatus(c.status)
                const last = c.lastMessage
                const system = last && (last.type === 'system' || last.sender_type === 'afrione_system')
                const preview = last?.text
                  ? (system ? systemMessageText(last.text) : (last.sender_id === artisan?.user_id ? 'Vous : ' : '') + last.text)
                  : 'Nouvelle mission — ' + (c.category || 'intervention')
                return (
                  <MissionRow
                    key={c.id}
                    href={`/warroom/${c.id}`}
                    name={c.users?.name || 'Client'}
                    subtitle={`${c.category || 'Intervention'} · ${c.users?.quartier || c.quartier || 'Abidjan'}`}
                    status={c.status}
                    note={preview}
                    time={short(c)}
                    unread={isUnread(c)}
                    action={st.group === 'todo' ? st.cta?.label : undefined}
                  />
                )
              }
              return (
                <>
                  {unread.length > 0 && (
                    <div className="mgroup">
                      <h3 className="mgroup__title">Non lus <span>{unread.length}</span></h3>
                      {unread.map(row)}
                    </div>
                  )}
                  {read.length > 0 && (
                    <div className="mgroup">
                      <h3 className="mgroup__title">{unread.length ? 'Autres conversations' : 'Conversations'} <span>{read.length}</span></h3>
                      {read.map(row)}
                    </div>
                  )}
                </>
              )
            })()}
          </div>
        )}

        {tab === 'profile' && (
          <div style={{display:'flex',flexDirection:'column',gap:'20px'}}>

            {/* Bio */}
            <div className="acard" style={{padding:'20px'}}>
              <h3 className="font-display" style={{fontSize:'16px',fontWeight:700,color:'var(--ui-ink)',marginBottom:'12px'}}>Description / Bio</h3>
              <textarea className="afrione-field"
                value={bio}
                onChange={e => setBio(e.target.value)}
                placeholder="Décrivez votre expertise, vos années d'expérience, votre façon de travailler..."
                rows={4}
                style={{width:'100%',padding:'12px',border:'1.5px solid var(--ui-border)',borderRadius:'var(--r-control)',fontSize:'14px',color:'var(--ui-ink)',resize:'vertical',fontFamily:'inherit',outline:'none',boxSizing:'border-box',background:'#FFFFFF'}}
              />
              <div style={{fontSize:'12px',color:'var(--ui-muted)',marginTop:'4px',textAlign:'right'}}>{bio.length}/500 caractères</div>
            </div>

            {/* Tarif horaire et expérience — lus en priorité par le moteur de prix */}
            <div className="acard" style={{padding:'20px'}}>
              <h3 className="font-display" style={{fontSize:'16px',fontWeight:700,color:'var(--ui-ink)',marginBottom:'4px'}}>Votre tarif</h3>
              <p style={{fontSize:'12.5px',color:'var(--ui-muted)',marginBottom:'16px',lineHeight:1.5}}>
                Ce tarif sert de base au calcul des devis proposés sur vos missions. Sans lui, AfriOne applique le tarif moyen du marché pour votre métier.
              </p>
              <div style={{display:'flex',gap:'12px',flexWrap:'wrap'}}>
                <div style={{flex:1,minWidth:'150px'}}>
                  <label style={{fontSize: '12px',fontWeight:700,color:'var(--ui-muted)',display:'block',marginBottom:'6px',letterSpacing: '0'}}>Tarif horaire</label>
                  <div style={{position:'relative'}}>
                    <input className="afrione-field"
                      type="text" inputMode="numeric"
                      value={tarifMin || ''}
                      onChange={e => setTarifMin(parseInt(e.target.value.replace(/\D/g, ''), 10) || 0)}
                      placeholder="3000"
                      style={{width:'100%',padding:'12px 58px 12px 12px',border:'1.5px solid var(--ui-border)',borderRadius:'var(--r-control)',fontSize:'15px',fontWeight:600,color:'var(--ui-ink)',outline:'none',boxSizing:'border-box',background:'#FFFFFF'}}
                    />
                    <span style={{position:'absolute',right:'12px',top:'50%',transform:'translateY(-50%)',fontSize:'12px',color: 'var(--ui-muted)',fontWeight:600,pointerEvents:'none'}}>FCFA/h</span>
                  </div>
                  <div style={{fontSize: '12px',color: 'var(--ui-muted)',marginTop:'5px'}}>Minimum légal : 866 FCFA/h</div>
                </div>
              </div>
            </div>

            {/* Infos de base */}
            <div className="acard" style={{padding:'20px'}}>
              <h3 className="font-display" style={{fontSize:'16px',fontWeight:700,color:'var(--ui-ink)',marginBottom:'16px'}}>Informations</h3>
              {questionnaireStatus === 'approved' ? (
              <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'12px 16px',background:'rgba(232,93,38,0.04)',border:'1px solid rgba(232,93,38,0.15)',borderRadius:'var(--r-control)'}}>
                <div>
                  <div style={{fontSize:'12px',color:'var(--ui-muted)',marginBottom:'2px'}}>Années d'expérience</div>
                  <div style={{fontSize:'16px',fontWeight:700,color:'var(--ui-ink)',fontFamily: 'var(--font-body)'}}>{yearsExp > 0 ? `${yearsExp} ans` : '—'}</div>
                </div>
                <div style={{fontSize: '12px',color: 'var(--accent)',fontWeight:600,textAlign:'right'}}>
                   Fixé via questionnaire<br/>
                  <span style={{color: 'var(--ui-muted)',fontWeight:400}}>validé par AfriOne</span>
                </div>
              </div>
              ) : (
                <div>
                  <label htmlFor="years-exp" style={{fontSize: '12px',fontWeight:700,color:'var(--ui-muted)',display:'block',marginBottom:'6px',letterSpacing: '0'}}>Années d’expérience</label>
                  <div style={{position:'relative',maxWidth:'260px'}}>
                    <input id="years-exp" className="afrione-field"
                      type="text" inputMode="numeric"
                      value={yearsExp || ''}
                      onChange={e => setYearsExp(parseInt(e.target.value.replace(/\D/g, ''), 10) || 0)}
                      placeholder="5"
                      style={{width:'100%',padding:'12px 44px 12px 12px',border:'1.5px solid var(--ui-border)',borderRadius:'var(--r-control)',fontSize:'16px',fontWeight:600,color:'var(--ui-ink)',outline:'none',boxSizing:'border-box'}}
                    />
                    <span style={{position:'absolute',right:'12px',top:'50%',transform:'translateY(-50%)',fontSize:'12px',color:'var(--ui-muted)',fontWeight:600,pointerEvents:'none'}}>ans</span>
                  </div>
                  <p style={{fontSize:'12px',color:'var(--ui-muted)',margin:'6px 0 0'}}>Affichée sur votre profil. Elle sera validée quand AfriOne approuvera votre questionnaire.</p>
                </div>
              )}
            </div>

            {/* Spécialités */}
            <div className="acard" style={{padding:'20px'}}>
              <h3 className="font-display" style={{fontSize:'16px',fontWeight:700,color:'var(--ui-ink)',marginBottom:'12px'}}>Spécialités</h3>
              <div style={{display:'flex',flexWrap:'wrap',gap:'8px',marginBottom:'12px'}}>
                {specialties.map(s => (
                  <span key={s}  style={{color: 'var(--accent-ink)',display:'inline-flex',alignItems:'center',gap:'6px',padding:'6px 12px',background:'rgba(232,93,38,0.08)',border:'1px solid rgba(232,93,38,0.2)',borderRadius:'var(--r-pill)',fontSize:'13px'}}>
                    {s}
                    <button onClick={() => setSpecialties(prev => prev.filter(x => x !== s))} className="afrione-gradient-text afrione-action" style={{background:'none',border:'none',cursor:'pointer',padding:0,display:'flex'}}>
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
              <div style={{display:'flex',gap:'8px'}}>
                <input className="afrione-field"
                  value={newSpecialty}
                  onChange={e => setNewSpecialty(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter' && newSpecialty.trim()) { setSpecialties(p => [...p, newSpecialty.trim()]); setNewSpecialty('') }}}
                  placeholder="Ajouter une spécialité..."
                  style={{flex:1,padding:'10px 12px',border:'1.5px solid var(--ui-border)',borderRadius:'var(--r-control)',fontSize:'14px',color:'var(--ui-ink)',outline:'none',background:'#FFFFFF'}}
                />
                <button
                  onClick={() => { if (newSpecialty.trim()) { setSpecialties(p => [...p, newSpecialty.trim()]); setNewSpecialty('') }}}
                  className="afrione-gradient afrione-action"
                  style={{padding:'10px 16px',color:'white',border:'none',borderRadius:'var(--r-control)',cursor:'pointer',display:'flex',alignItems:'center',gap:'4px',fontSize:'13px',fontWeight:600}}
                >
                  <Plus size={14} /> Ajouter
                </button>
              </div>
            </div>

            {/* Zones d'intervention */}
            <div className="acard" style={{padding:'20px'}}>
              <h3 className="font-display" style={{fontSize:'16px',fontWeight:700,color:'var(--ui-ink)',marginBottom:'12px'}}>
                <MapPin size={16} className="afrione-gradient-text" style={{display:'inline',marginRight:'6px'}} />
                Zones d'intervention (Abidjan)
              </h3>
              <div style={{display:'flex',flexWrap:'wrap',gap:'8px'}}>
                {QUARTIERS_ABJ.map(q => (
                  <button className="afrione-action" key={q} onClick={() => toggleQuartier(q)} style={{
                    padding:'8px 16px',borderRadius:'var(--r-pill)',fontSize:'13px',fontWeight:500,cursor:'pointer',transition:'all 0.15s',border:'none',
                    background: quartiers.includes(q) ? '#cf450d' : 'var(--ui-canvas)',
                    boxShadow: quartiers.includes(q) ? 'none' : NEU_SMALL,
                    color: quartiers.includes(q) ? '#FFFFFF' : 'var(--ui-muted)',
                  }}>{q}</button>
                ))}
              </div>
            </div>

            {/* Certifications */}
            <div className="acard" style={{padding:'20px'}}>
              <h3 className="font-display" style={{fontSize:'16px',fontWeight:700,color:'var(--ui-ink)',marginBottom:'12px'}}>Certifications & Diplômes</h3>
              <div style={{display:'flex',flexDirection:'column',gap:'8px',marginBottom:'12px'}}>
                {certifications.map((c, i) => (
                  <div key={i} style={{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'10px 14px',background:'rgba(31,107,58,0.05)',border:'1px solid rgba(31,107,58,0.2)',borderRadius:'var(--r-control)'}}>
                    <span style={{fontSize:'14px',color:'var(--ui-ink)'}}>{c}</span>
                    <button className="afrione-action" onClick={() => setCertifications(prev => prev.filter((_, j) => j !== i))} style={{background:'none',border:'none',cursor:'pointer',color:'var(--ui-muted)',display:'flex'}}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
              <div style={{display:'flex',gap:'8px'}}>
                <input className="afrione-field"
                  value={newCertif}
                  onChange={e => setNewCertif(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter' && newCertif.trim()) { setCertifications(p => [...p, newCertif.trim()]); setNewCertif('') }}}
                  placeholder="Ex: CAP Plomberie, Habilitation électrique..."
                  style={{flex:1,padding:'10px 12px',border:'1.5px solid var(--ui-border)',borderRadius:'var(--r-control)',fontSize:'14px',color:'var(--ui-ink)',outline:'none',background:'#FFFFFF'}}
                />
                <button className="afrione-action"
                  onClick={() => { if (newCertif.trim()) { setCertifications(p => [...p, newCertif.trim()]); setNewCertif('') }}}
                  style={{padding:'10px 16px',background: 'var(--ok)',color:'white',border:'none',borderRadius:'var(--r-control)',cursor:'pointer',display:'flex',alignItems:'center',gap:'4px',fontSize:'13px',fontWeight:600}}
                >
                  <Plus size={14} /> Ajouter
                </button>
              </div>
            </div>

            {/* Mon entreprise */}
            <div className="acard" style={{padding:'20px'}}>
              <h3 className="font-display" style={{fontSize:'16px',fontWeight:700,color:'var(--ui-ink)',marginBottom:'4px',display:'flex',alignItems:'center',gap:'8px'}}>
                <Building2 size={16} color="#6b615a" /> Mon entreprise
              </h3>
              <p style={{fontSize:'12px',color:'var(--ui-muted)',marginBottom:'16px'}}>Rattachez-vous à une structure pour apparaître dans son catalogue.</p>

              {/* État 1 — affilié */}
              {artisanEntreprise && (
                <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:'12px',padding:'12px 14px',background:'rgba(107,97,90,0.06)',border:'1px solid rgba(107,97,90,0.2)',borderRadius:'var(--r-control)'}}>
                  <div style={{display:'flex',alignItems:'center',gap:'10px',minWidth:0}}>
                    <div style={{width:'36px',height:'36px',background:'rgba(107,97,90,0.15)',borderRadius:'var(--r-control)',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>
                      <Building2 size={16} color="#6b615a" />
                    </div>
                    <div style={{minWidth:0}}>
                      <div style={{fontSize:'14px',fontWeight:700,color:'var(--ui-ink)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{artisanEntreprise.name}</div>
                      <div style={{fontSize: '12px',color: 'var(--ok)',fontWeight:600}}>✓ Membre actif</div>
                    </div>
                  </div>
                  <button className="afrione-action" onClick={leaveEntreprise} style={{display:'flex',alignItems:'center',gap:'5px',padding:'7px 12px',background:'rgba(180,35,24,0.08)',border:'1px solid rgba(180,35,24,0.2)',borderRadius:'var(--r-control)',color: 'var(--danger)',fontSize:'12px',cursor:'pointer',flexShrink:0,fontWeight:600}}>
                    <LogOut size={12}/> Quitter
                  </button>
                </div>
              )}

              {/* État 2 — demande en attente */}
              {!artisanEntreprise && pendingRequest && (
                <div style={{padding:'12px 14px',background:'rgba(201,168,76,0.06)',border:'1px solid rgba(201,168,76,0.25)',borderRadius:'var(--r-control)'}}>
                  <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:'12px'}}>
                    <div style={{display:'flex',alignItems:'center',gap:'10px',minWidth:0}}>
                      <div style={{width:'36px',height:'36px',background:'rgba(201,168,76,0.15)',borderRadius:'var(--r-control)',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>
                        <Building2 size={16} color="#7a5200" />
                      </div>
                      <div style={{minWidth:0}}>
                        <div style={{fontSize:'14px',fontWeight:700,color:'var(--ui-ink)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{(pendingRequest.entreprises as any)?.name}</div>
                        <div style={{fontSize: '12px',color: 'var(--wait)',fontWeight:600}}> En attente de validation</div>
                      </div>
                    </div>
                    <button className="afrione-action" onClick={cancelRequest} style={{display:'flex',alignItems:'center',gap:'5px',padding:'7px 12px',background:'rgba(180,35,24,0.08)',border:'1px solid rgba(180,35,24,0.2)',borderRadius:'var(--r-control)',color: 'var(--danger)',fontSize:'12px',cursor:'pointer',flexShrink:0,fontWeight:600}}>
                      <X size={12}/> Annuler
                    </button>
                  </div>
                  <p style={{fontSize: '12px',color:'var(--ui-muted)',marginTop:'8px',marginBottom:0}}>L'administrateur de l'entreprise doit valider votre demande.</p>
                </div>
              )}

              {/* État 3 — libre, recherche */}
              {!artisanEntreprise && !pendingRequest && (
                <div style={{position:'relative'}}>
                  <div style={{position:'relative'}}>
                    <Search size={14} style={{position:'absolute',left:'12px',top:'50%',transform:'translateY(-50%)',color:'var(--ui-muted)'}} />
                    <input className="afrione-field"
                      value={entrepriseSearch}
                      onChange={e => searchEntreprises(e.target.value)}
                      placeholder="Rechercher une entreprise par nom…"
                      style={{width:'100%',padding:'11px 12px 11px 36px',border:'1.5px solid var(--ui-border)',borderRadius:'var(--r-control)',fontSize:'14px',color:'var(--ui-ink)',outline:'none',boxSizing:'border-box',background:'#FFFFFF'}}
                    />
                  </div>
                  {entrepriseResults.length > 0 && (
                    <div style={{position:'absolute',top:'calc(100% + 4px)',left:0,right:0,background:'#FFFFFF',border:'1px solid var(--ui-border)',borderRadius:'var(--r-control)',overflow:'hidden',zIndex:20,boxShadow:'var(--ui-shadow-soft)'}}>
                      {entrepriseResults.map(e => (
                        <button className="afrione-action" key={e.id} onClick={() => requestJoinEntreprise(e)} disabled={joiningEntreprise}
                          style={{width:'100%',display:'flex',alignItems:'center',gap:'10px',padding:'12px 14px',background:'none',border:'none',borderBottom:'1px solid var(--ui-canvas)',cursor:'pointer',textAlign:'left'}}
                          onMouseEnter={el => (el.currentTarget.style.background='var(--ui-canvas)')}
                          onMouseLeave={el => (el.currentTarget.style.background='none')}>
                          <div style={{width:'32px',height:'32px',background:'rgba(107,97,90,0.1)',borderRadius:'var(--r-control)',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>
                            <Building2 size={14} color="#6b615a" />
                          </div>
                          <div style={{flex:1,minWidth:0}}>
                            <div style={{fontSize:'13px',fontWeight:600,color:'var(--ui-ink)'}}>{e.name}</div>
                            <div style={{fontSize: '12px',color:'var(--ui-muted)'}}>{(e.secteurs||[]).slice(0,3).join(' · ')}</div>
                          </div>
                          <span style={{fontSize:'12px',color: 'var(--ui-muted)',fontWeight:600,flexShrink:0}}>Demander →</span>
                        </button>
                      ))}
                    </div>
                  )}
                  {entrepriseSearch.length >= 2 && entrepriseResults.length === 0 && (
                    <p style={{fontSize:'12px',color:'var(--ui-muted)',marginTop:'8px'}}>Aucune entreprise trouvée. <Link href="/entreprise-space/register" className="afrione-gradient-text">Créer la vôtre →</Link></p>
                  )}
                </div>
              )}
            </div>

            {/* Bouton save */}
            <button
              onClick={saveProfile}
              disabled={saving}
              className={(saving ? '' : 'afrione-gradient') + ' afrione-action'}
              style={{padding:'14px',background: saving ? 'var(--ui-border)' : undefined,color: saving ? '#6b615a' : 'white',border:'none',borderRadius:'var(--r-control)',fontSize:'15px',fontWeight:700,cursor: saving ? 'not-allowed' : 'pointer',display:'flex',alignItems:'center',justifyContent:'center',gap:'8px'}}
            >
              {saving ? (
                <><div style={{width:'16px',height:'16px',border:'2px solid rgba(107,97,90,0.3)',borderTop:'2px solid var(--ui-muted)',borderRadius:'50%',animation:'spin 1s linear infinite'}} /> Sauvegarde...</>
              ) : (
                <><Save size={16} /> Sauvegarder le profil</>
              )}
            </button>
          </div>
        )}

        {/* ===== ONGLET PORTFOLIO ===== */}
        {tab === 'portfolio' && (
          <div style={{display:'flex',flexDirection:'column',gap:'20px'}}>
            <div className="acard" style={{padding:'20px'}}>
              <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:'16px'}}>
                <div>
                  <h3 className="font-display" style={{fontSize:'16px',fontWeight:700,color:'var(--ui-ink)'}}>Galerie de réalisations</h3>
                  <p style={{fontSize:'13px',color:'var(--ui-muted)',marginTop:'4px'}}>
                    {missionPhotos.length} photos automatiques (missions terminées) · {manualPhotos.length} ajoutées manuellement
                  </p>
                </div>
                <button
                  onClick={() => portfolioInputRef.current?.click()}
                  disabled={saving}
                  className="afrione-gradient afrione-action"
                  style={{padding:'10px 16px',color:'white',border:'none',borderRadius:'var(--r-control)',cursor:'pointer',display:'flex',alignItems:'center',gap:'6px',fontSize:'13px',fontWeight:600,flexShrink:0}}
                >
                  <Upload size={14} /> Ajouter des photos
                </button>
                <input ref={portfolioInputRef} type="file" accept="image/*" multiple style={{display:'none'}} onChange={handlePortfolioUpload} />
              </div>

              {allPhotos.length === 0 ? (
                <div
                  onClick={() => portfolioInputRef.current?.click()}
                  style={{border:'2px dashed var(--ui-border)',borderRadius:'var(--r-card)',padding:'64px',textAlign:'center',cursor:'pointer',background:'var(--ui-canvas)'}}
                >
                  <Camera size={40} style={{margin:'0 auto 16px',color:'var(--ui-border)'}} />
                  <p style={{fontWeight:600,color:'var(--ui-ink)',fontSize:'15px',marginBottom:'8px'}}>Aucune photo pour l'instant</p>
                  <p style={{color:'var(--ui-muted)',fontSize:'13px'}}>Les photos de vos missions terminées apparaîtront ici automatiquement.<br/>Vous pouvez aussi en ajouter manuellement pour illustrer votre travail.</p>
                </div>
              ) : (
                <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:'8px'}}>
                  {allPhotos.map((p, i) => (
                    <div key={i} style={{position:'relative',aspectRatio:'1',borderRadius:'var(--r-control)',overflow:'hidden',background:'var(--ui-canvas)',cursor:'pointer'}}
                    onClick={() => { if (confirmDeletePhoto === p.url) setConfirmDeletePhoto(null) }}>
                      <img src={p.url} alt={p.category} style={{width:'100%',height:'100%',objectFit:'cover'}} />
                      {/* Confirmation overlay */}
                      {confirmDeletePhoto === p.url && p.source === 'manual' && (
                        <div style={{position:'absolute',inset:0,background:'rgba(180,35,24,0.92)',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:'8px',padding:'12px'}}>
                          <span style={{color:'white',fontSize: '12px',fontWeight:700,textAlign:'center'}}>Supprimer cette photo ?</span>
                          <button className="afrione-action" onClick={e => { e.stopPropagation(); removePortfolioPhoto(p.url) }}
                            style={{padding:'6px 16px',background:'white',color: 'var(--danger)',border:'none',borderRadius:'var(--r-control)',fontWeight:700,fontSize:'12px',cursor:'pointer'}}>
                            Confirmer
                          </button>
                          <button className="afrione-action" onClick={e => { e.stopPropagation(); setConfirmDeletePhoto(null) }}
                            style={{background:'none',border:'none',color:'rgba(255,255,255,0.8)',fontSize: '12px',cursor:'pointer'}}>
                            Annuler
                          </button>
                        </div>
                      )}
                      <div style={{position:'absolute',inset:0,background:'linear-gradient(transparent 40%,rgba(31,26,23,0.75))',display:'flex',flexDirection:'column',justifyContent:'space-between',padding:'8px',pointerEvents: confirmDeletePhoto === p.url ? 'none' : 'auto'}}>
                        {p.source === 'manual' && (
                          <button className="afrione-action afrione-action--icon"
                            onClick={e => { e.stopPropagation(); removePortfolioPhoto(p.url) }}
                            style={{alignSelf:'flex-end',width:'24px',height:'24px',background:'rgba(0,0,0,0.4)',border:'none',borderRadius:'50%',cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',color:'white'}}
                          >
                            <X size={12} />
                          </button>
                        )}
                        {p.source === 'auto' && (
                          <span style={{alignSelf:'flex-end',fontSize: '12px',color:'white',background:'rgba(31,107,58,0.85)',padding:'2px 8px',borderRadius:'4px',fontWeight:600}}>Mission</span>
                        )}
                        <div>
                          <div style={{fontSize: '12px',color:'#FFFFFF',fontWeight:600}}>{p.category}</div>
                          {p.date && <div style={{fontSize: '12px',color:'rgba(255,255,255,0.75)'}}>{new Date(p.date).toLocaleDateString('fr-FR')}</div>}
                        </div>
                      </div>
                    </div>
                  ))}
                  {/* Zone d'ajout rapide */}
                  <div
                    onClick={() => portfolioInputRef.current?.click()}
                    style={{aspectRatio:'1',borderRadius:'var(--r-control)',border:'2px dashed var(--ui-border)',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:'8px',cursor:'pointer',background:'var(--ui-canvas)',transition:'all 0.2s'}}
                  >
                    <Plus size={24} style={{color:'var(--ui-border)'}} />
                    <span style={{fontSize:'12px',color:'var(--ui-muted)'}}>Ajouter</span>
                  </div>
                </div>
              )}
            </div>

            {/* Info box */}
            <div style={{padding:'16px',background:'rgba(232,93,38,0.05)',border:'1px solid rgba(232,93,38,0.15)',borderRadius:'var(--r-control)',fontSize:'13px',color:'var(--ui-muted)',lineHeight:'1.6'}}>
              <UiLightbulb className="ui-glyph" aria-hidden="true" /> <strong style={{color:'var(--ui-ink)'}}>Comment fonctionne votre portfolio ?</strong><br/>
              Les photos "AVANT / APRÈS" que vous prenez à la fin de chaque mission sont automatiquement ajoutées ici.<br/>
              Vous pouvez aussi uploader des photos de missions passées pour enrichir votre profil dès aujourd'hui.
            </div>
          </div>
        )}

        {/* ===== ONGLET WALLET ===== */}
        {tab === 'wallet' && (
          <div style={{display:'flex',flexDirection:'column',gap:'16px'}}>
            <div className="acard" style={{padding:'32px',textAlign:'center'}}>
              <div style={{fontSize:'13px',color:'var(--ui-muted)',fontFamily: 'var(--font-body)',marginBottom:'8px',textTransform: 'none',letterSpacing: '0'}}>Solde disponible</div>
              <div className="font-display" style={{fontSize:'52px',fontWeight:700,color:'var(--ui-ink)',marginBottom:'4px'}}>
                {(wallet?.balance_available || 0).toLocaleString()}
              </div>
              <div style={{color:'var(--ui-muted)',marginBottom:'24px',fontFamily: 'var(--font-body)',fontSize:'14px'}}>FCFA</div>
              <p style={{margin:'0 auto',maxWidth:'38ch',padding:'12px 14px',borderRadius:'var(--r-card)',background: 'var(--accent-tint)',color: 'var(--accent-ink)',fontSize:'13.5px',lineHeight:1.5}}>
                Le retrait de votre solde n’est pas encore disponible dans l’application. Écrivez-nous depuis la page d’aide pour demander un virement.
              </p>
              <div style={{marginTop:'12px'}}><Link href="/aide" style={{color: 'var(--accent-ink)',fontWeight:700,fontSize:'14px'}}>Ouvrir l’aide</Link></div>
            </div>
            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:'12px'}}>
              {[
                { label: 'En escrow', value: wallet?.balance_escrow || 0, color: 'var(--wait)' },
                { label: 'Total gagné', value: wallet?.total_earned || 0, color: 'var(--ok)' },
                { label: 'Missions', value: completedMissions.length, color: 'gradient', suffix: '' },
              ].map(item => (
                <div key={item.label} style={{background:'#FFFFFF',boxShadow:NEU_SHADOW,borderRadius:'var(--r-card)',padding:'16px',textAlign:'center'}}>
                  <div style={{fontSize: '12px',color:'var(--ui-muted)',marginBottom:'6px'}}>{item.label}</div>
                  <div className={`font-display${item.color === 'gradient' ? ' afrione-gradient-text' : ''}`} style={{fontSize:'20px',fontWeight:700,color:item.color === 'gradient' ? undefined : item.color}}>{item.value.toLocaleString()}</div>
                  {'suffix' in item ? null : <div style={{fontSize: '12px',color:'var(--ui-muted)'}}>FCFA</div>}
                </div>
              ))}
            </div>

            {/* Historique des transactions */}
            <div className="acard" style={{overflow:'hidden'}}>
              <div style={{padding:'16px 20px',borderBottom:'1px solid var(--ui-border)',display:'flex',alignItems:'center',justifyContent:'space-between'}}>
                <h3 style={{fontWeight:700,fontSize:'15px',color:'var(--ui-ink)'}}>Historique</h3>
                <span style={{fontSize:'12px',color:'var(--ui-muted)'}}>{completedMissions.length} mission{completedMissions.length !== 1 ? 's' : ''}</span>
              </div>
              {completedMissions.length === 0 ? (
                <div style={{textAlign:'center',padding:'32px',color:'var(--ui-muted)',fontSize:'13px'}}>
                  Aucune mission terminée pour l'instant
                </div>
              ) : (
                <div>
                  {completedMissions.slice(0, 10).map((m: any, i: number) => (
                    <div key={m.id} style={{display:'flex',alignItems:'center',gap:'12px',padding:'14px 20px',borderBottom: i < Math.min(completedMissions.length, 10) - 1 ? '1px solid var(--ui-canvas)' : 'none'}}>
                      <div style={{width:'36px',height:'36px',background:'rgba(31,107,58,0.1)',borderRadius:'var(--r-control)',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0,fontSize:'16px'}}><UiCircle className="ui-glyph" aria-hidden="true" /></div>
                      <div style={{flex:1,minWidth:0}}>
                        <div style={{fontWeight:600,fontSize:'13px',color:'var(--ui-ink)'}}>{m.category || 'Intervention'}</div>
                        <div style={{fontSize: '12px',color:'var(--ui-muted)',marginTop:'2px'}}>
                          {m.completed_at ? new Date(m.completed_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
                        </div>
                      </div>
                      {m.total_price > 0 && (
                        <div style={{textAlign:'right',flexShrink:0}}>
                          <div style={{fontWeight:700,fontSize:'14px',color: 'var(--ok)',fontFamily: 'var(--font-body)'}}>+{m.total_price.toLocaleString()}</div>
                          <div style={{fontSize: '12px',color:'var(--ui-muted)'}}>FCFA</div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
