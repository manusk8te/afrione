'use client'

import { useRef, useState, type PointerEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowRight } from 'lucide-react'
import PaperWave from './PaperWave'

type Props = {
  href: string
  label: string
  photo: string
  position: string
  /** Décale la vague d'une carte à l'autre. */
  index: number
}

const UNLOCK_AT = 0.72   // part de la piste à parcourir pour valider le glisser

/**
 * Carte métier de l'accueil.
 * - La photo se tord doucement comme une feuille (WebGL, net en Retina / 4K).
 *   L'ondulation s'accentue au survol ou à l'appui.
 * - Glisser la flèche de gauche à droite ouvre la liste des artisans,
 *   comme « déverrouiller » un iPhone. Un tap ou Entrée marche aussi.
 * - Aucune transformation 3D sur la carte : texte et flèche restent nets.
 */
export default function TradeCard({ href, label, photo, position, index }: Props) {
  const router = useRouter()
  const bandRef = useRef<HTMLDivElement>(null)
  const drag = useRef<{ pointerId: number; startX: number; max: number; moved: boolean; lastX: number } | null>(null)
  const suppressClickUntil = useRef(0)
  const [x, setX] = useState(0)
  const [max, setMax] = useState(1)
  const [dragging, setDragging] = useState(false)
  const [active, setActive] = useState(false)

  const onKnobDown = (e: PointerEvent<HTMLSpanElement>) => {
    const band = bandRef.current
    if (!band || e.button !== 0 || !e.isPrimary) return
    const pad = parseFloat(getComputedStyle(band).paddingLeft) || 6
    const m = Math.max(1, band.clientWidth - e.currentTarget.offsetWidth - pad * 2)
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { pointerId: e.pointerId, startX: e.clientX, max: m, moved: false, lastX: 0 }
    setMax(m)
    setX(0)
    setDragging(true)
    setActive(true)
  }

  const onKnobMove = (e: PointerEvent<HTMLSpanElement>) => {
    const d = drag.current
    if (!d || d.pointerId !== e.pointerId) return
    const next = Math.max(0, Math.min(d.max, e.clientX - d.startX))
    if (Math.abs(e.clientX - d.startX) > 5) d.moved = true
    d.lastX = next
    setX(next)
  }

  const onKnobUp = (e: PointerEvent<HTMLSpanElement>) => {
    const d = drag.current
    if (!d || d.pointerId !== e.pointerId) return
    drag.current = null
    setDragging(false)
    setActive(false)
    if (d.moved) {
      suppressClickUntil.current = Date.now() + 400
      if (d.lastX >= d.max * UNLOCK_AT) router.push(href)
    }
    setX(0)
  }

  const onKnobCancel = () => {
    if (drag.current?.moved) suppressClickUntil.current = Date.now() + 400
    drag.current = null
    setDragging(false)
    setActive(false)
    setX(0)
  }

  const progress = Math.min(1, x / max)

  return (
    <Link
      href={href}
      className="home-trade-card"
      aria-label={`Voir les artisans : ${label}`}
      data-dragging={dragging || undefined}
      onPointerEnter={e => e.pointerType === 'mouse' && setActive(true)}
      onPointerLeave={() => !dragging && setActive(false)}
      onPointerDown={e => e.pointerType !== 'mouse' && setActive(true)}
      onPointerUp={e => e.pointerType !== 'mouse' && setActive(false)}
      onPointerCancel={() => setActive(false)}
      onClick={e => {
        if (e.detail > 0 && Date.now() < suppressClickUntil.current) {
          e.preventDefault()
          suppressClickUntil.current = 0
        }
      }}
    >
      <div className="home-trade-card__media">
        <PaperWave src={photo} position={position} index={index} active={active} />
        <div className="home-trade-card__shade" />
      </div>

      <div ref={bandRef} className="home-trade-card__band">
        <span
          className="home-trade-card__knob"
          aria-hidden="true"
          onPointerDown={onKnobDown}
          onPointerMove={onKnobMove}
          onPointerUp={onKnobUp}
          onPointerCancel={onKnobCancel}
          onLostPointerCapture={onKnobCancel}
          style={{ transform: `translateX(${x}px)`, transition: dragging ? 'none' : undefined }}
        >
          <ArrowRight size={17} />
        </span>
        <span className="home-trade-card__label" style={{ opacity: 1 - Math.min(1, progress * 1.4) }}>
          {label}
        </span>
      </div>
    </Link>
  )
}
