'use client'
import { Car as UiCar, Circle as UiCircle, Clock as UiClock, MapPin as UiMapPin } from 'lucide-react'
import {clientApi} from '@/lib/client-api'
import MissionWorkflow from '@/components/warroom/MissionWorkflow'
export const dynamic = 'force-dynamic'
import { useState, useEffect, useRef, useCallback } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { ArrowLeft, Navigation, MapPin, CheckCircle, Clock, Camera, Upload, AlertCircle, MessageCircle, X } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import {
  resolveMissionRole, can, denialReason, nextStepHint, ROLE_LABEL,
  type MissionRole, type MissionAction,
} from '@/lib/mission-roles'
import toast from 'react-hot-toast'
import { useJsApiLoader, GoogleMap, Marker, DirectionsRenderer } from '@react-google-maps/api'

const NEU_SM = 'var(--ui-shadow-soft)'

const QUARTIER_COORDS: Record<string, [number, number]> = {
  'Cocody':      [5.3600, -3.9910], 'Plateau':     [5.3190, -4.0200],
  'Marcory':     [5.3000, -4.0050], 'Treichville': [5.3050, -4.0100],
  'Yopougon':    [5.3450, -4.0700], 'Adjamé':      [5.3550, -4.0300],
  'Abobo':       [5.4150, -4.0000], 'Port-Bouët':  [5.2550, -3.9400],
  'Koumassi':    [5.2950, -3.9800],
}
const ABIDJAN_CENTER: [number, number] = [5.3600, -4.0083]

const MAPS_LIBRARIES: Parameters<typeof useJsApiLoader>[0]['libraries'] = []

const CI_BOUNDS = { north: 10.74, south: 4.34, east: -2.49, west: -8.60 }

const DARK_MAP_STYLES: google.maps.MapTypeStyle[] = [
  { elementType: 'geometry',            stylers: [{ color: 'var(--ui-ink)' }] },
  { elementType: 'labels.text.stroke',  stylers: [{ color: 'var(--ui-ink)' }] },
  { elementType: 'labels.text.fill',    stylers: [{ color: 'var(--ui-muted)' }] },
  { featureType: 'road',          elementType: 'geometry',        stylers: [{ color: '#2b3529' }] },
  { featureType: 'road',          elementType: 'geometry.stroke', stylers: [{ color: '#1f1a17' }] },
  { featureType: 'road.highway',  elementType: 'geometry',        stylers: [{ color: '#3d5040' }] },
  { featureType: 'road.highway',  elementType: 'labels.text.fill',stylers: [{ color: '#9ab59e' }] },
  { featureType: 'water',         elementType: 'geometry',        stylers: [{ color: '#1f1a17' }] },
  { featureType: 'landscape',     elementType: 'geometry',        stylers: [{ color: 'var(--ui-ink)' }] },
  { featureType: 'poi',                                           stylers: [{ visibility: 'off' }] },
  { featureType: 'transit',                                       stylers: [{ visibility: 'off' }] },
  { featureType: 'administrative', elementType: 'geometry.stroke',stylers: [{ color: '#2b3a2b' }] },
  { featureType: 'administrative.locality', elementType: 'labels.text.fill', stylers: [{ color: '#a8b8a2' }] },
]

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLng = (lng2 - lng1) * Math.PI / 180
  const a = Math.sin(dLat/2)**2 + Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*Math.sin(dLng/2)**2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a))
}
function etaFromKm(km: number) { return Math.max(2, Math.round(km/30*60)) }

export default function MissionLivePage() {
  const { id: missionId } = useParams() as { id: string }
  const router = useRouter()

  const [mission, setMission]         = useState<any>(null)
  const mergeWorkflowMission = useCallback((patch: any) => setMission((previous: any) => ({ ...previous, ...patch })), [])
  const [user, setUser]               = useState<any>(null)
  // `null` tant que le serveur n'a pas tranché : aucune action de terrain ne
  // doit apparaître pendant l'aller-retour. La valeur initiale 'client' faisait
  // rendre la barre d'actions avec un rôle qui pouvait être faux.
  const [missionRole, setMissionRole] = useState<MissionRole | null>(null)
  const [artisanPos, setArtisanPos]   = useState<{ lat: number; lng: number } | null>(null)
  const [clientPos, setClientPos]     = useState<[number, number]>(ABIDJAN_CENTER)
  const [isTracking, setIsTracking]   = useState(false)
  const [eta, setEta]                 = useState<number | null>(null)
  const [distanceKm, setDistKm]       = useState<number | null>(null)
  const [loading, setLoading]         = useState(true)
  const [acting, setActing]           = useState(false)
  const [tab, setTab]                 = useState<'gps'|'photos'|'infos'>('gps')

  const [proofAfterUrls, setProofAfterUrls] = useState<string[]>([])
  const [proofNotes, setProofNotes]         = useState('')
  const [uploadingProof, setUploadingProof] = useState(false)
  const [proofSaved, setProofSaved]         = useState(false)
  const proofRef = useRef<HTMLInputElement>(null)

  const [showLitige, setShowLitige]         = useState(false)
  const [litigeText, setLitigeText]         = useState('')
  const [submittingLitige, setSubmittingLitige] = useState(false)
  const [confirmDone, setConfirmDone]       = useState(false)
  const [countdown, setCountdown]           = useState<string>('')
  const [validating, setValidating]         = useState(false)

  const watchRef     = useRef<number | null>(null)
  const clientPosRef = useRef<[number, number]>(ABIDJAN_CENTER)

  // Raccourci d'AFFICHAGE seulement (de quel côté suis-je ?). Il exclut
  // l'admin, qui n'est pas l'artisan : le confondre lui donnait « Démarrer le
  // suivi GPS », « Je suis arrivé » et « Terminer » sur une mission réelle.
  const role: MissionRole = missionRole ?? 'guest'
  const roleReady = missionRole !== null
  const isArtisan = role === 'artisan'
  const status = (mission?.status as string) || 'en_route'

  /** Seule porte d'entrée des conditions de rendu : rôle + état + permission. */
  const allow = (action: MissionAction) => roleReady && can(action, { role, status })

  /** Garde d'exécution : refuse ET explique. */
  const guard = (action: MissionAction): boolean => {
    if (!roleReady) { toast.error('Chargement en cours — patientez.'); return false }
    if (can(action, { role, status })) return true
    toast.error(denialReason(action, { role, status }) ?? 'Action non autorisée.')
    return false
  }

  /**
   * Changement d'état — toujours via l'API, qui revérifie le rôle. Les
   * écritures directes `supabase.from('missions').update({ status })` passaient
   * sous une RLS `FOR ALL` sans distinction de rôle : le client pouvait
   * déclencher lui-même « en route », « en cours » et « terminé ».
   */
  const transition = async (
    action: 'start_tracking' | 'arrived' | 'done' | 'dispute',
    extra: Record<string, any> = {},
  ): Promise<boolean> => {
    const { data: { session } } = await supabase.auth.getSession()
    const res = await fetch('/api/mission/transition', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token || ''}` },
      body: JSON.stringify({ mission_id: missionId, action, ...extra }),
    })
    if (!res.ok) {
      const err = await res.json().catch(() => ({}))
      toast.error(err.error || 'Action refusée — réessayez.')
      return false
    }
    return true
  }

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setShowLitige(false); setConfirmDone(false) } }
    document.addEventListener('keydown', onEsc)
    return () => document.removeEventListener('keydown', onEsc)
  }, [])

  useEffect(() => {
    const deadline = mission?.validation_deadline
    if (!deadline) { setCountdown(''); return }
    const update = () => {
      const ms = new Date(deadline).getTime() - Date.now()
      if (ms <= 0) { setCountdown('Auto-validation en cours…'); return }
      const h = Math.floor(ms / 3600000)
      const m = Math.floor((ms % 3600000) / 60000)
      setCountdown(`${h}h ${m < 10 ? '0' : ''}${m}min`)
    }
    update()
    const t = setInterval(update, 30000)
    return () => clearInterval(t)
  }, [mission?.validation_deadline])

  const { isLoaded: mapsLoaded } = useJsApiLoader({
    id: 'afrione-map',
    googleMapsApiKey: process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY ?? '',
    libraries: MAPS_LIBRARIES,
  })
  const mapRef    = useRef<google.maps.Map | null>(null)
  const didFitRef = useRef(false)
  const [directions, setDirections] = useState<google.maps.DirectionsResult | null>(null)

  useEffect(() => {
    if (!mapsLoaded || !artisanPos) return
    const svc = new google.maps.DirectionsService()
    svc.route({
      origin:      new google.maps.LatLng(artisanPos.lat, artisanPos.lng),
      destination: new google.maps.LatLng(clientPos[0], clientPos[1]),
      travelMode:  google.maps.TravelMode.DRIVING,
    }, (result, status) => {
      if (status === google.maps.DirectionsStatus.OK && result) setDirections(result)
    })
  }, [mapsLoaded, artisanPos, clientPos])

  useEffect(() => {
    if (!mapsLoaded || !mapRef.current || !artisanPos || didFitRef.current) return
    const bounds = new google.maps.LatLngBounds()
    bounds.extend({ lat: artisanPos.lat, lng: artisanPos.lng })
    bounds.extend({ lat: clientPos[0], lng: clientPos[1] })
    mapRef.current.fitBounds(bounds, 80)
    didFitRef.current = true
  }, [mapsLoaded, artisanPos])

  useEffect(() => {
    const init = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) { router.push('/auth?redirect=' + encodeURIComponent(window.location.pathname + window.location.search)); return }
      setUser(session.user)

      const { data: ud } = await supabase.from('users').select('role').eq('id', session.user.id).single()

      const { data: m } = await supabase
        .from('missions')
        .select('*, artisan_pros(id, user_id, metier, users(name, avatar_url)), users!missions_client_id_fkey(name, quartier, avatar_url)')
        .eq('id', missionId).single()
      if (!m) { setMissionRole('guest'); setLoading(false); return }
      setMission(m)

      // Déduction locale provisoire, puis rôle décidé côté serveur.
      //
      // L'ancienne cascade se terminait par `role === 'artisan' → 'artisan'`
      // puis `→ 'client'` : tout compte de type artisan récupérait les boutons
      // « Démarrer le suivi GPS », « Je suis arrivé » et « Terminer » sur des
      // missions qui ne le concernaient pas, et un inconnu obtenait l'écran
      // client. `resolveMissionRole` n'a plus de repli sur le profil global.
      let mr: MissionRole = resolveMissionRole({
        userId:        session.user.id,
        globalRole:    ud?.role,
        clientId:      m.client_id,
        artisanUserId: m.artisan_pros?.user_id ?? null,
      })

      try {
        const res = await fetch(`/api/mission-brief?mission_id=${missionId}`, {
          headers: { Authorization: `Bearer ${session.access_token}` },
        })
        if (res.ok) {
          const j = await res.json()
          // Le 'guest' du serveur fait autorité lui aussi : l'ignorer laissait
          // un non-participant sur un écran de suivi fonctionnel.
          if (j.viewer_role) mr = j.viewer_role as MissionRole
        } else if (res.status === 401 || res.status === 403 || res.status === 404) {
          mr = 'guest'
        }
      } catch {}

      setMissionRole(mr)
      const artisan = mr === 'artisan'

      const quartier = m.users?.quartier || m.quartier || ''
      const coords: [number, number] = QUARTIER_COORDS[quartier] || ABIDJAN_CENTER
      setClientPos(coords)
      clientPosRef.current = coords

      const { data: lastGps } = await supabase
        .from('gps_tracking').select('lat, lng, eta_minutes')
        .eq('mission_id', missionId).order('created_at', { ascending: false }).limit(1).single()
      if (lastGps) {
        setArtisanPos({ lat: lastGps.lat, lng: lastGps.lng })
        setEta(lastGps.eta_minutes)
        setDistKm(haversineKm(lastGps.lat, lastGps.lng, coords[0], coords[1]))
      }

      const { data: proof } = await supabase.from('proof_of_work').select('*').eq('mission_id', missionId).maybeSingle()
      if (proof) {
        setProofAfterUrls(proof.photo_after_urls || [])
        setProofNotes(proof.artisan_notes || '')
        setProofSaved(true)
      }

      if (m.status === 'en_cours') setTab(artisan ? 'photos' : 'infos')

      setLoading(false)
    }
    init()

    const ch = supabase.channel(`suivi-${missionId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'gps_tracking', filter: `mission_id=eq.${missionId}` },
        payload => {
          const { lat, lng, eta_minutes } = payload.new
          setArtisanPos({ lat, lng })
          setEta(eta_minutes)
          setDistKm(haversineKm(lat, lng, clientPosRef.current[0], clientPosRef.current[1]))
        })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'missions', filter: `id=eq.${missionId}` },
        payload => setMission((prev: any) => ({ ...prev, ...payload.new })))
      .subscribe()

    return () => {
      supabase.removeChannel(ch)
      if (watchRef.current !== null) navigator.geolocation.clearWatch(watchRef.current)
    }
  }, [missionId])

  const startTracking = async () => {
    if (!guard('start_tracking')) return
    if (!('geolocation' in navigator)) { toast.error('GPS non disponible'); return }
    if (mission?.status !== 'en_route') {
      if (!(await transition('start_tracking'))) return
      setMission((prev: any) => ({ ...prev, status: 'en_route' }))
    }
    setIsTracking(true)
    const id = navigator.geolocation.watchPosition(
      async pos => {
        const { latitude: lat, longitude: lng } = pos.coords
        setArtisanPos({ lat, lng })
        const dist = haversineKm(lat, lng, clientPosRef.current[0], clientPosRef.current[1])
        setDistKm(dist)
        const etaMin = etaFromKm(dist)
        setEta(etaMin)
        await supabase.from('gps_tracking').insert({ mission_id: missionId, artisan_id: mission?.artisan_pros?.id, lat, lng, eta_minutes: etaMin })
      },
      err => { console.error(err); toast.error('Erreur GPS') },
      { enableHighAccuracy: true, maximumAge: 8000, timeout: 15000 }
    )
    watchRef.current = id
  }

  const stopTracking = () => {
    if (watchRef.current !== null) navigator.geolocation.clearWatch(watchRef.current)
    watchRef.current = null
    setIsTracking(false)
  }

  const markArrived = async () => {
    if (!guard('mark_arrived')) return
    setActing(true)
    stopTracking()
    const ok = await transition('arrived')
    setActing(false)
    if (!ok) return
    setMission((prev:any)=>({...prev,artisan_arrived_at:new Date().toISOString()}))
    setTab('photos')
    toast.success("Arrivée déclarée : attendez la confirmation du client.")
  }

  const handleProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    if (!files.length) return
    setUploadingProof(true)
    const urls: string[] = []
    for (const file of files) {
      const ext = file.name.split('.').pop()
      const path = `proof/${missionId}/${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`
      const { error } = await supabase.storage.from('portfolio').upload(path, file, { upsert: false })
      if (!error) urls.push(supabase.storage.from('portfolio').getPublicUrl(path).data.publicUrl)
    }
    setProofAfterUrls(prev => [...prev, ...urls])
    setProofSaved(false)
    setUploadingProof(false)
  }

  const saveProof = async () => {
    if (!proofAfterUrls.length || proofNotes.trim().length<10) { toast.error('Ajoutez une photo et un compte rendu d’au moins 10 caractères'); return }
    if (!guard('upload_proof')) return
    const response=await clientApi('/api/mission/proof',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mission_id:missionId,photos:proofAfterUrls,notes:proofNotes.trim()})})
    const result=await response.json();if(!response.ok){toast.error(result.error||'Preuves refusées');return}
    setProofSaved(true)
    toast.success('Photos enregistrées !')
  }

  const markDone = async () => {
    if (!guard('mark_done')) return
    setActing(true)
    const ok = await transition('done')
    setActing(false)
    if (!ok) return
    setMission((prev: any) => ({
      ...prev,
      status: 'pending_validation',
      validation_deadline: null,
    }))
    toast.success('Mission marquée terminée — en attente de validation client.')
  }

  const validateMission = async () => {
    if (!guard('validate_mission')) return
    setValidating(true)
    const { data: { session } } = await supabase.auth.getSession()
    const res = await fetch('/api/validate-mission', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session?.access_token || ''}` },
      body: JSON.stringify({ mission_id: missionId }),
    })
    if (res.ok) {
      setMission((prev:any)=>({...prev,status:'completed'}))
      toast.success('Mission validée. Le statut du versement financier est suivi séparément.')
      router.push(`/warroom/${missionId}`)
    } else {
      toast.error('Erreur de validation. Réessayez.')
    }
    setValidating(false)
  }

  const submitLitige = async () => {
    if (!litigeText.trim()) { toast.error('Décrivez le problème'); return }
    if (!guard('report_issue')) return
    setSubmittingLitige(true)
    const ok = await transition('dispute', { reason: litigeText.trim() })
    setSubmittingLitige(false)
    if (!ok) return
    setMission((prev: any) => ({ ...prev, status: 'disputed' }))
    setShowLitige(false)
    setLitigeText('')
    toast('Litige signalé. Notre équipe va examiner le cas.', { icon: <UiCircle className="ui-glyph" aria-hidden="true" />, duration: 5000 })
  }

  if (loading) return (
    <div style={{ height: '100dvh', background: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ width: '40px', height: '40px', border: '4px solid rgba(232,93,38,0.2)', borderTop: '4px solid var(--accent)', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
    </div>
  )

  // Accès refusé — la position GPS d'un artisan et les photos d'un chantier
  // n'ont pas à s'afficher à qui possède simplement l'URL.
  // Accès à la page = une permission comme une autre, lue dans la matrice.
  if (roleReady && !allow('view_mission')) return (
    <div style={{ height: '100dvh', background: '#FFFFFF', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '32px', textAlign: 'center' }}>
      <AlertCircle size={40} color="#b42318" style={{ marginBottom: '16px' }} />
      <div style={{ fontWeight: 700, fontSize: '18px', color: 'var(--ui-ink)', marginBottom: '8px' }}>Accès non autorisé</div>
      <p style={{ fontSize: '14px', color: 'var(--ui-muted)', lineHeight: 1.6, maxWidth: '360px', marginBottom: '20px' }}>
        Ce suivi appartient à une mission dont vous n'êtes ni le client ni l'artisan.
      </p>
      <Link href="/dashboard" className="btn-primary" style={{ padding: '12px 22px', color: 'white', borderRadius: 'var(--r-control)', fontWeight: 700, fontSize: '14px', textDecoration: 'none' }}>
        Retour à mes missions →
      </Link>
    </div>
  )

  const artisanName = mission?.artisan_pros?.users?.name || 'Artisan'
  const artisanMetier = mission?.artisan_pros?.metier || ''
  const clientName  = mission?.users?.name || 'Client'
  const quartier    = mission?.users?.quartier || mission?.quartier || 'Abidjan'
  const amount      = mission?.total_price || 0

  const bbox = artisanPos ? {
    minLng: Math.min(artisanPos.lng, clientPos[1]) - 0.025, minLat: Math.min(artisanPos.lat, clientPos[0]) - 0.018,
    maxLng: Math.max(artisanPos.lng, clientPos[1]) + 0.025, maxLat: Math.max(artisanPos.lat, clientPos[0]) + 0.018,
  } : { minLng: clientPos[1]-0.03, minLat: clientPos[0]-0.02, maxLng: clientPos[1]+0.03, maxLat: clientPos[0]+0.02 }
  const mapSrc = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox.minLng},${bbox.minLat},${bbox.maxLng},${bbox.maxLat}&layer=mapnik&marker=${clientPos[0]},${clientPos[1]}`

  const STEPS = [
    { key: 'en_route',           label: 'En route',  icon: <UiCar className="ui-glyph" aria-hidden="true" /> },
    { key: 'en_cours',           label: 'Sur place',  icon: <UiMapPin className="ui-glyph" aria-hidden="true" /> },
    { key: 'pending_validation', label: 'À valider',  icon: <UiClock className="ui-glyph" aria-hidden="true" /> },
    { key: 'completed',          label: 'Terminé',    icon: <UiCircle className="ui-glyph" aria-hidden="true" /> },
  ]
  const stepIndex =
    status === 'completed' ? 3 :
    status === 'pending_validation' ? 2 :
    (status === 'en_cours' || status === 'disputed') ? 1 : 0

  return (
    <div className="mobile-tracking mission-mobile" style={{ display: 'flex', flexDirection: 'column', height: '100dvh', background: '#FFFFFF', color: 'var(--ui-ink)' }}>

      {/* MODAL LITIGE */}
      {showLitige && (
        <div onClick={() => setShowLitige(false)} style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
          <div onClick={e => e.stopPropagation()} style={{ width: '100%', maxWidth: '420px', background: '#FFFFFF', borderRadius: 'var(--r-card)', padding: '24px', boxShadow: '0 20px 60px rgba(0,0,0,0.15)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
              <div style={{ width: '36px', height: '36px', background: 'rgba(180,35,24,0.1)', borderRadius: 'var(--r-control)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <AlertCircle size={18} color="#b42318" />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '16px', color: 'var(--ui-ink)' }}>Signaler un problème</div>
                <div style={{ fontSize: '12px', color: 'var(--ui-muted)' }}>Notre équipe examinera la situation sous 24h</div>
              </div>
            </div>
            <textarea className="afrione-field" value={litigeText} onChange={e => setLitigeText(e.target.value)}
              placeholder="Décrivez le problème en détail : travaux non conformes, artisan absent, dégâts..."
              rows={4} style={{ width: '100%', padding: '12px', border: '1.5px solid var(--ui-border)', borderRadius: 'var(--r-control)', fontSize: '14px', resize: 'none', fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box', marginBottom: '16px', color: 'var(--ui-ink)' }}
            />
            <div style={{ display: 'flex', gap: '10px' }}>
              <button className="afrione-action" onClick={() => setShowLitige(false)} style={{ flex: 1, padding: '12px', background: '#FFFFFF', border: '1.5px solid var(--ui-border)', borderRadius: 'var(--r-control)', fontWeight: 600, fontSize: '14px', cursor: 'pointer', color: 'var(--ui-muted)', boxShadow: NEU_SM }}>Annuler</button>
              <button className="afrione-action" onClick={submitLitige} disabled={submittingLitige || !litigeText.trim()} style={{ flex: 2, padding: '12px', background: 'var(--danger)', color: 'white', border: 'none', borderRadius: 'var(--r-control)', fontWeight: 700, fontSize: '14px', cursor: 'pointer', opacity: submittingLitige ? 0.6 : 1 }}>
                {submittingLitige ? 'Envoi…' : 'Ouvrir le litige →'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* HEADER */}
      <div style={{ flexShrink: 0, background: '#FFFFFF', borderBottom: '1px solid var(--ui-border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 16px' }}>
          <Link href={`/warroom/${missionId}`} style={{ color: 'var(--ui-muted)', display: 'flex' }}>
            <ArrowLeft size={20} />
          </Link>
          <div style={{ width: '36px', height: '36px', background: 'var(--ui-canvas)', borderRadius: 'var(--r-control)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '15px', border: '1px solid var(--ui-border)', overflow: 'hidden', flexShrink: 0 }}>
            {mission?.artisan_pros?.users?.avatar_url
              ? <img src={mission.artisan_pros.users.avatar_url} style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt="" />
              : ''}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: '14px', color: 'var(--ui-ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{artisanName}</div>
            <div style={{ fontSize: '12px', color: 'var(--ui-muted)' }}>{artisanMetier}</div>
          </div>
          <Link className="afrione-action" href={`/warroom/${missionId}`} style={{ display: 'flex', alignItems: 'center', gap: '5px', background: '#FFFFFF', border: '1px solid var(--ui-border)', borderRadius: 'var(--r-pill)', padding: '6px 12px', textDecoration: 'none', color: 'var(--ui-ink)', fontSize: '12px', fontWeight: 600, flexShrink: 0, boxShadow: NEU_SM }}>
            <MessageCircle size={13} /> Chat
          </Link>
        </div>

        {/* Qui suis-je, et que dois-je faire maintenant ? */}
        {roleReady && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '0 16px 10px', flexWrap: 'wrap' }}>
            <span style={{
              fontSize: '12px', fontWeight: 700, padding: '3px 9px', borderRadius: 'var(--r-pill)', flexShrink: 0,
              color:      role === 'artisan' ? '#cf450d' : role === 'admin' ? 'var(--ui-muted)' : '#1f6b3a',
              background: role === 'artisan' ? 'rgba(232,93,38,0.09)' : role === 'admin' ? 'rgba(107,97,90,0.09)' : 'rgba(31,107,58,0.09)',
              border: `1px solid ${role === 'artisan' ? 'rgba(232,93,38,0.28)' : role === 'admin' ? 'rgba(107,97,90,0.28)' : 'rgba(31,107,58,0.28)'}`,
            }}>
              {role === 'artisan' ? '' : role === 'admin' ? '' : ''} {ROLE_LABEL[role]}
            </span>
            <span style={{ fontSize: '12px', color: 'var(--ui-muted)', lineHeight: 1.4, minWidth: 0 }}>
              {nextStepHint(role, status)}
            </span>
          </div>
        )}

        {/* Timeline */}
        <div className="mobile-tracking-timeline" style={{ display: 'flex', alignItems: 'center', padding: '12px 20px 14px', gap: 0 }}>
          {STEPS.map((s, i) => {
            const done   = i < stepIndex
            const active = i === stepIndex
            return (
              <div key={s.key} style={{ display: 'flex', alignItems: 'center', flex: i < STEPS.length - 1 ? 1 : 'none' }}>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
                  <div style={{ width: '32px', height: '32px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '14px', border: `2px solid ${done ? '#1f6b3a' : active ? '#cf450d' : 'var(--ui-border)'}`, background: done ? 'rgba(31,107,58,0.08)' : active ? 'rgba(232,93,38,0.08)' : 'var(--ui-canvas)', flexShrink: 0 }}>
                    {done ? <CheckCircle size={16} color="#1f6b3a" /> : <span>{s.icon}</span>}
                  </div>
                  <span style={{ fontSize: '12px', fontWeight: 600, color: done ? '#1f6b3a' : active ? '#cf450d' : '#6b615a', whiteSpace: 'nowrap' }}>{s.label}</span>
                </div>
                {i < STEPS.length - 1 && (
                  <div style={{ flex: 1, height: '2px', background: done ? '#1f6b3a' : 'var(--ui-border)', marginBottom: '16px', marginLeft: '4px', marginRight: '4px' }} />
                )}
              </div>
            )
          })}
        </div>
      </div>

      <div style={{maxWidth:704,width:'100%',margin:'0 auto',padding:16}}><MissionWorkflow missionId={missionId as string} role={role} onMission={mergeWorkflowMission}/></div>

      {/* TABS */}
      <div style={{ flexShrink: 0, display: 'flex', background: 'var(--ui-canvas)', borderBottom: '1px solid var(--ui-border)', padding: '4px 12px', gap: '4px' }}>
        {[
          { id: 'gps'    as const, label: 'GPS' },
          { id: 'photos' as const, label: `Photos${proofAfterUrls.length > 0 ? ` (${proofAfterUrls.length})` : ''}` },
          { id: 'infos'  as const, label: 'Infos' },
        ].map(t => (
          <button className="afrione-action" key={t.id} onClick={() => setTab(t.id)} style={{ flex: 1, padding: '10px 8px', background: tab === t.id ? '#FFFFFF' : 'transparent', border: tab === t.id ? '1px solid var(--ui-border)' : '1px solid transparent', borderRadius: 'var(--r-control)', color: tab === t.id ? '#cf450d' : 'var(--ui-muted)', fontSize: '12px', fontWeight: 600, cursor: 'pointer', boxShadow: tab === t.id ? NEU_SM : 'none' }}>
            {t.label}
          </button>
        ))}
      </div>

      {/* CONTENU */}
      <div className="mobile-tracking-content" style={{ flex: 1, overflow: 'hidden', position: 'relative' }}>

        {/* GPS */}
        {tab === 'gps' && (
          <div className="mobile-tracking-map" style={{ height: '100%', position: 'relative' }}>
            {mapsLoaded ? (
              <GoogleMap
                mapContainerStyle={{ width: '100%', height: '100%' }}
                center={{ lat: clientPos[0], lng: clientPos[1] }}
                zoom={13}
                onLoad={map => { mapRef.current = map }}
                options={{
                  restriction: { latLngBounds: CI_BOUNDS, strictBounds: false },
                  disableDefaultUI: true,
                  zoomControl: true,
                  styles: DARK_MAP_STYLES,
                  clickableIcons: false,
                }}
              >
                {artisanPos && (
                  <Marker position={{ lat: artisanPos.lat, lng: artisanPos.lng }}
                    icon={{ path: google.maps.SymbolPath.CIRCLE, scale: 9, fillColor: '#cf450d', fillOpacity: 1, strokeColor: '#ffffff', strokeWeight: 2 }}
                  />
                )}
                <Marker position={{ lat: clientPos[0], lng: clientPos[1] }}
                  icon={{ path: google.maps.SymbolPath.CIRCLE, scale: 9, fillColor: '#1f6b3a', fillOpacity: 1, strokeColor: '#ffffff', strokeWeight: 2 }}
                />
                {directions && (
                  <DirectionsRenderer directions={directions}
                    options={{ suppressMarkers: true, polylineOptions: { strokeColor: '#cf450d', strokeWeight: 4, strokeOpacity: 0.85 } }}
                  />
                )}
              </GoogleMap>
            ) : (
              <iframe src={mapSrc} style={{ width: '100%', height: '100%', border: 'none', filter: 'brightness(0.85) saturate(0.85)' }} title="Carte" />
            )}
            {artisanPos && (
              <div style={{ position: 'absolute', top: '12px', left: '12px', background: 'rgba(15,20,16,0.93)', backdropFilter: 'blur(10px)', borderRadius: 'var(--r-card)', padding: '10px 14px', border: '1px solid rgba(232,93,38,0.35)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '7px', marginBottom: '3px' }}>
                  <span style={{ width: '8px', height: '8px', background: 'var(--accent)', borderRadius: '50%', boxShadow: '0 0 0 3px rgba(232,93,38,0.25)' }} />
                  <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ui-canvas)' }}>{isArtisan ? 'Vous' : artisanName}</span>
                </div>
                <div style={{ fontSize: '12px', color: 'var(--ui-muted)', fontFamily: 'var(--font-body)' }}>{artisanPos.lat.toFixed(4)}, {artisanPos.lng.toFixed(4)}</div>
              </div>
            )}
            <div style={{ position: 'absolute', top: '12px', right: '12px', background: 'rgba(15,20,16,0.93)', backdropFilter: 'blur(10px)', borderRadius: 'var(--r-card)', padding: '10px 14px', border: '1px solid rgba(31,107,58,0.35)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '3px' }}>
                <MapPin size={13} color="#1f6b3a" />
                <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ui-canvas)' }}>{isArtisan ? clientName : 'Chez vous'}</span>
              </div>
              <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.8)' }}>{quartier}</div>
            </div>
            {distanceKm !== null && (
              <div style={{ position: 'absolute', bottom: '16px', left: '12px', background: 'rgba(15,20,16,0.93)', borderRadius: 'var(--r-control)', padding: '7px 12px', border: '1px solid rgba(255,255,255,0.07)' }}>
                <span style={{ fontFamily: 'var(--font-body)', fontSize: '13px', fontWeight: 700, color: 'var(--ui-canvas)' }}>
                  {distanceKm < 1 ? `${Math.round(distanceKm*1000)} m` : `${distanceKm.toFixed(1)} km`}
                </span>
              </div>
            )}
            {eta !== null && (
              <div style={{ position: 'absolute', bottom: '16px', right: '12px', background: 'rgba(15,20,16,0.93)', borderRadius: 'var(--r-control)', padding: '7px 12px', border: '1px solid rgba(232,93,38,0.25)', display: 'flex', alignItems: 'center', gap: '5px' }}>
                <Clock size={11} color="#cf450d" />
                <span style={{ fontFamily: 'var(--font-body)', fontSize: '13px', fontWeight: 700, color: 'var(--accent)' }}>{eta} min</span>
              </div>
            )}
          </div>
        )}

        {/* PHOTOS */}
        {tab === 'photos' && (
          <div style={{ height: '100%', overflowY: 'auto', padding: '16px' }}>
            {allow('upload_proof') ? (
              <div>
                <div style={{ marginBottom: '14px' }}>
                  <h3 style={{ fontWeight: 700, fontSize: '15px', color: 'var(--ui-ink)', marginBottom: '4px' }}>Photos de chantier</h3>
                  <p style={{ fontSize: '12px', color: 'var(--ui-muted)' }}>Ces photos seront visibles par le client et ajoutées à votre portfolio.</p>
                </div>
                <input ref={proofRef} type="file" accept="image/*" multiple style={{ display: 'none' }} onChange={handleProofUpload} />

                {proofAfterUrls.length > 0 ? (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: '6px', marginBottom: '12px' }}>
                    {proofAfterUrls.map((url, i) => (
                      <div key={i} style={{ position: 'relative', aspectRatio: '1', borderRadius: 'var(--r-control)', overflow: 'hidden', background: 'var(--ui-canvas)' }}>
                        <img src={url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        <button className="afrione-action afrione-action--icon" onClick={() => { setProofAfterUrls(prev => prev.filter((_,j) => j !== i)); setProofSaved(false) }} style={{ position: 'absolute', top: '4px', right: '4px', width: '22px', height: '22px', background: 'rgba(0,0,0,0.7)', border: 'none', borderRadius: '50%', cursor: 'pointer', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <X size={11} />
                        </button>
                      </div>
                    ))}
                    <button className="afrione-action" onClick={() => proofRef.current?.click()} disabled={uploadingProof} style={{ aspectRatio: '1', borderRadius: 'var(--r-control)', border: '2px dashed var(--ui-border)', background: 'var(--ui-canvas)', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '4px', fontSize: '12px', color: 'var(--ui-muted)' }}>
                      {uploadingProof ? <div style={{ width: '18px', height: '18px', border: '2px solid rgba(232,93,38,0.3)', borderTop: '2px solid var(--accent)', borderRadius: '50%', animation: 'spin 1s linear infinite' }} /> : <><Upload size={18} /><span>Ajouter</span></>}
                    </button>
                  </div>
                ) : (
                  <button className="afrione-action" onClick={() => proofRef.current?.click()} disabled={uploadingProof} style={{ width: '100%', aspectRatio: '16/9', border: '2px dashed var(--ui-border)', borderRadius: 'var(--r-card)', background: 'var(--ui-canvas)', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '10px', marginBottom: '12px' }}>
                    {uploadingProof ? <div style={{ width: '28px', height: '28px', border: '3px solid rgba(232,93,38,0.3)', borderTop: '3px solid var(--accent)', borderRadius: '50%', animation: 'spin 1s linear infinite' }} /> : <Camera size={36} color="#6b615a" />}
                    <span style={{ fontSize: '14px', color: 'var(--ui-muted)' }}>Appuyer pour ajouter des photos</span>
                    <span style={{ fontSize: '12px', color: 'var(--ui-muted)' }}>Avant / Après · Résultats · Pièces remplacées</span>
                  </button>
                )}

                <div style={{ marginBottom: '12px' }}>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--ui-muted)', display: 'block', marginBottom: '6px', letterSpacing: '0' }}>NOTES SUR LE CHANTIER (optionnel)</label>
                  <textarea className="afrione-field" value={proofNotes} onChange={e => { setProofNotes(e.target.value); setProofSaved(false) }} placeholder="Ex: Remplacement robinet cuisine + joint sous évier. Client informé de l'état de la tuyauterie…" rows={3} style={{ width: '100%', padding: '12px', background: '#FFFFFF', border: '1.5px solid var(--ui-border)', borderRadius: 'var(--r-control)', fontSize: '13px', color: 'var(--ui-ink)', resize: 'none', fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box' }} />
                </div>

                <button className="afrione-action" onClick={saveProof} disabled={!proofAfterUrls.length || uploadingProof} style={{ width: '100%', padding: '14px', background: proofAfterUrls.length ? (proofSaved ? 'rgba(31,107,58,0.1)' : '#1f6b3a') : 'var(--ui-canvas)', color: proofAfterUrls.length ? 'white' : '#6b615a', border: proofSaved ? '1px solid rgba(31,107,58,0.3)' : 'none', borderRadius: 'var(--r-card)', fontWeight: 700, fontSize: '14px', cursor: proofAfterUrls.length ? 'pointer' : 'default', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                  {proofSaved ? <><CheckCircle size={16} /> Photos enregistrées ✓</> : <><Camera size={16} /> Enregistrer les photos →</>}
                </button>
              </div>
            ) : (
              /* Lecture seule. La branche parlait de « l'artisan » à la
                 troisième personne quel que soit le lecteur : hors de la
                 fenêtre d'envoi (scheduled, completed…), `upload_proof` est
                 faux et l'artisan lisait un texte qui le désignait comme
                 quelqu'un d'autre. Le libellé suit désormais QUI on est
                 (`canRole`), pas ce qu'on peut faire à cet instant (`can`). */
              <div>
                <h3 style={{ fontWeight: 700, fontSize: '15px', color: 'var(--ui-ink)', marginBottom: '4px' }}>Photos de chantier</h3>
                <p style={{ fontSize: '12px', color: 'var(--ui-muted)', marginBottom: '16px' }}>
                  {isArtisan
                    ? "Vos photos de chantier. L'ajout est ouvert pendant l'intervention."
                    : "Photos ajoutées par l'artisan en cours de mission."}
                </p>
                {proofAfterUrls.length > 0 ? (
                  <>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: '8px', marginBottom: '12px' }}>
                      {proofAfterUrls.map((url, i) => (
                        <a key={i} href={url} target="_blank" rel="noreferrer" style={{ display: 'block', aspectRatio: '1', borderRadius: 'var(--r-control)', overflow: 'hidden', background: 'var(--ui-canvas)' }}>
                          <img src={url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        </a>
                      ))}
                    </div>
                    {proofNotes && <div style={{ padding: '12px 14px', background: 'var(--ui-canvas)', borderRadius: 'var(--r-control)', fontSize: '13px', color: 'var(--ui-muted)', fontStyle: 'italic', border: '1px solid var(--ui-border)' }}>"{proofNotes}"</div>}
                  </>
                ) : (
                  <div style={{ textAlign: 'center', padding: '48px 0' }}>
                    <Camera size={40} color="var(--ui-border)" style={{ margin: '0 auto 12px' }} />
                    <p style={{ fontSize: '14px', color: 'var(--ui-muted)' }}>
                      {isArtisan
                        ? "Aucune photo pour l'instant — vous pourrez en ajouter une fois sur place."
                        : "L'artisan n'a pas encore ajouté de photos."}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* INFOS */}
        {tab === 'infos' && (
          <div style={{ height: '100%', overflowY: 'auto', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ background: '#FFFFFF', border: '1px solid var(--ui-border)', borderRadius: 'var(--r-card)', overflow: 'hidden', boxShadow: NEU_SM }}>
              {[
                { label: 'Mission',  value: mission?.category || 'Intervention' },
                { label: isArtisan ? 'Client' : 'Artisan', value: isArtisan ? clientName : `${artisanName} · ${artisanMetier}` },
                { label: 'Quartier', value: quartier },
                { label: 'Montant',  value: amount > 0 ? `${amount.toLocaleString()} FCFA` : '—' },
              ].map((item, i, arr) => (
                <div key={item.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 16px', borderBottom: i < arr.length - 1 ? '1px solid var(--ui-border)' : 'none' }}>
                  <span style={{ fontSize: '12px', color: 'var(--ui-muted)' }}>{item.label}</span>
                  <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--ui-ink)' }}>{item.value}</span>
                </div>
              ))}
            </div>

            <Link className="afrione-action" href={`/warroom/${missionId}`} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', padding: '14px', background: '#FFFFFF', border: '1px solid var(--ui-border)', borderRadius: 'var(--r-card)', color: 'var(--ui-ink)', fontWeight: 600, fontSize: '14px', textDecoration: 'none', boxShadow: NEU_SM }}>
              <MessageCircle size={16} /> Ouvrir la conversation
            </Link>

            {status === 'disputed' && (
              <div style={{ padding: '14px 16px', background: 'rgba(180,35,24,0.06)', border: '1px solid rgba(180,35,24,0.2)', borderRadius: 'var(--r-card)', display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                <AlertCircle size={16} color="#b42318" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div>
                  <div style={{ fontWeight: 700, fontSize: '13px', color: 'var(--danger)' }}>Litige en cours</div>
                  <div style={{ fontSize: '12px', color: 'var(--ui-muted)', marginTop: '4px' }}>Notre équipe examine la situation. Les fonds restent sécurisés en attendant la résolution.</div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* BARRE D'ACTIONS */}
      <div style={{ flexShrink: 0, background: '#FFFFFF', borderTop: '1px solid var(--ui-border)', padding: '14px 16px 20px', display: 'flex', flexDirection: 'column', gap: '10px' }}>

        {allow('start_tracking') && status === 'en_route' && (
          <>
            {!isTracking ? (
              <button onClick={startTracking} className="btn-primary afrione-action" style={{ width: '100%', padding: '15px', border: 'none', borderRadius: 'var(--r-card)', fontSize: '15px', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px' }}>
                <Navigation size={18} /> Démarrer le suivi GPS
              </button>
            ) : (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', background: 'rgba(232,93,38,0.08)', padding: '12px 16px', borderRadius: 'var(--r-control)', border: '1px solid rgba(232,93,38,0.2)' }}>
                  <span style={{ width: '10px', height: '10px', background: 'var(--accent)', borderRadius: '50%', flexShrink: 0, boxShadow: '0 0 0 4px rgba(232,93,38,0.15)' }} />
                  <div>
                    <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--accent)' }}>GPS actif — position transmise</div>
                    <div style={{ fontSize: '12px', color: 'var(--ui-muted)' }}>Le client voit votre déplacement en direct</div>
                  </div>
                </div>
                <button className="afrione-action" onClick={markArrived} disabled={acting} style={{ width: '100%', padding: '15px', background: 'var(--ok)', color: 'white', border: 'none', borderRadius: 'var(--r-card)', fontSize: '15px', fontWeight: 700, cursor: acting ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', opacity: acting ? 0.6 : 1 }}>
                  {acting ? <><div style={{ width: '16px', height: '16px', border: '2px solid rgba(255,255,255,0.3)', borderTop: '2px solid white', borderRadius: '50%', animation: 'spin 1s linear infinite' }} /> Démarrage…</> : <><CheckCircle size={18} /> Je suis arrivé — Démarrer la mission</>}
                </button>
              </>
            )}
          </>
        )}

        {allow('mark_done') && (
          confirmDone ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ padding: '12px 14px', background: 'rgba(180,35,24,0.06)', border: '1px solid rgba(180,35,24,0.2)', borderRadius: 'var(--r-control)', fontSize: '13px', color: 'var(--danger)', fontWeight: 600, textAlign: 'center' }}>
                 Le client recevra une notification pour valider. Aucun versement ne doit être annoncé sans confirmation du prestataire de paiement. Confirmer ?
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button className="afrione-action" onClick={() => setConfirmDone(false)} style={{ flex: 1, padding: '13px', background: '#FFFFFF', border: '1.5px solid var(--ui-border)', borderRadius: 'var(--r-control)', color: 'var(--ui-muted)', fontWeight: 600, fontSize: '13px', cursor: 'pointer', boxShadow: NEU_SM }}>
                  Annuler
                </button>
                <button className="afrione-action" onClick={markDone} disabled={acting} style={{ flex: 2, padding: '13px', background: 'var(--ok)', color: 'white', border: 'none', borderRadius: 'var(--r-control)', fontSize: '13px', fontWeight: 700, cursor: acting ? 'not-allowed' : 'pointer', opacity: acting ? 0.6 : 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                  {acting ? <><div style={{ width: '14px', height: '14px', border: '2px solid rgba(255,255,255,0.3)', borderTop: '2px solid white', borderRadius: '50%', animation: 'spin 1s linear infinite' }} /> En cours…</> : <><CheckCircle size={16} /> Oui, terminer</>}
                </button>
              </div>
            </div>
          ) : (
            <button className="afrione-action" onClick={() => setConfirmDone(true)} disabled={acting} style={{ width: '100%', padding: '15px', background: 'rgba(31,107,58,0.08)', color: 'var(--ok)', border: '1px solid rgba(31,107,58,0.25)', borderRadius: 'var(--r-card)', fontSize: '14px', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px' }}>
              <CheckCircle size={18} /> Marquer la mission comme terminée
            </button>
          )
        )}

        {/* Côté observateur du trajet — client et admin. Le test `role ===
            'client'` laissait l'admin devant une carte muette : il voyait le
            GPS (`view_gps` l'autorise) sans aucun texte d'état. */}
        {allow('view_gps') && !isArtisan && status === 'en_route' && (
          <div style={{ textAlign: 'center', padding: '8px 0' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginBottom: '4px' }}>
              <span style={{ width: '8px', height: '8px', background: 'var(--accent)', borderRadius: '50%', boxShadow: '0 0 0 4px rgba(232,93,38,0.15)' }} />
              <span style={{ fontWeight: 700, fontSize: '14px', color: 'var(--ui-ink)' }}>{artisanName} est en route</span>
            </div>
            {eta !== null
              ? <p style={{ fontSize: '13px', color: 'var(--ui-muted)' }}>Arrivée estimée dans <strong style={{ color: 'var(--accent)' }}>{eta} min</strong></p>
              : <p style={{ fontSize: '13px', color: 'var(--ui-muted)' }}>En attente de la position GPS…</p>
            }
          </div>
        )}

        {allow('report_issue') && status === 'en_cours' && (
          <button className="afrione-action" onClick={() => setShowLitige(true)} style={{ width: '100%', padding: '13px', background: '#FFFFFF', border: '1px solid rgba(180,35,24,0.3)', borderRadius: 'var(--r-card)', color: 'var(--danger)', fontWeight: 600, fontSize: '13px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
            <AlertCircle size={15} /> Signaler un problème
          </button>
        )}

        {/* role-display: bandeau d'attente, aucune action ni donnée du client. */}
        {role === 'artisan' && status === 'pending_validation' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', background: 'rgba(232,93,38,0.06)', padding: '14px 16px', borderRadius: 'var(--r-card)', border: '1px solid rgba(232,93,38,0.2)' }}>
            <Clock size={18} color="#cf450d" style={{ flexShrink: 0 }} />
            <div>
              <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--accent)' }}>En attente de validation client</div>
              <div style={{ fontSize: '12px', color: 'var(--ui-muted)', marginTop: '2px' }}>
                {countdown ? `Auto-validation dans ${countdown}` : 'En attente de validation ou de contestation du client'}
              </div>
            </div>
          </div>
        )}

        {allow('validate_mission') && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ padding: '14px 16px', background: 'rgba(31,107,58,0.06)', border: '1px solid rgba(31,107,58,0.2)', borderRadius: 'var(--r-card)' }}>
              <div style={{ fontWeight: 700, fontSize: '14px', color: 'var(--ok)', marginBottom: '3px' }}>
                {artisanName} a terminé la mission
              </div>
              <div style={{ fontSize: '12px', color: 'var(--ui-muted)' }}>
                Confirmez les travaux réalisés
                {countdown ? ` · Auto-validation dans ${countdown}` : ' · Pas de validation automatique'}
              </div>
            </div>
            <button className="afrione-action" onClick={validateMission} disabled={validating} style={{ width: '100%', padding: '15px', background: 'var(--ok)', color: 'white', border: 'none', borderRadius: 'var(--r-card)', fontSize: '15px', fontWeight: 700, cursor: validating ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', opacity: validating ? 0.6 : 1 }}>
              {validating
                ? <><div style={{ width: '16px', height: '16px', border: '2px solid rgba(255,255,255,0.3)', borderTop: '2px solid white', borderRadius: '50%', animation: 'spin 1s linear infinite' }} /> Validation…</>
                : <><CheckCircle size={18} /> Valider les travaux →</>
              }
            </button>
            <button className="afrione-action" onClick={() => setShowLitige(true)} style={{ width: '100%', padding: '13px', background: '#FFFFFF', border: '1px solid rgba(180,35,24,0.3)', borderRadius: 'var(--r-card)', color: 'var(--danger)', fontWeight: 600, fontSize: '13px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
              <AlertCircle size={15} /> J'ai un problème avec les travaux
            </button>
          </div>
        )}

        {status === 'completed' && (
          <div style={{ textAlign: 'center', padding: '8px 0' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginBottom: '8px' }}>
              <CheckCircle size={20} color="#1f6b3a" />
              <span style={{ fontWeight: 700, fontSize: '15px', color: 'var(--ok)' }}>Mission validée — statut financier à consulter</span>
            </div>
            <Link href={`/warroom/${missionId}`} className="afrione-gradient-text" style={{ fontSize: '13px', fontWeight: 600, textDecoration: 'none' }}>
              {role === 'client' ? 'Laisser un avis →' : 'Voir le récapitulatif →'}
            </Link>
          </div>
        )}

        {status === 'disputed' && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', padding: '8px 0' }}>
            <AlertCircle size={16} color="#b42318" />
            <span style={{ fontSize: '13px', color: 'var(--danger)', fontWeight: 600 }}>Litige en cours — notre équipe examine le cas</span>
          </div>
        )}
      </div>
    </div>
  )
}
