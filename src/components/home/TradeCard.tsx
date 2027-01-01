import Link from 'next/link'
import { ArrowRight } from 'lucide-react'

type Props = {
  href: string
  label: string
  photo: string
  position: string
}

/** The whole trade card is a normal keyboard- and touch-accessible link. */
export default function TradeCard({ href, label, photo, position }: Props) {
  return (
    <Link href={href} className="home-trade-card" aria-label={`Voir les artisans : ${label}`}>
      <div className="home-trade-card__media">
        <img className="home-trade-card__photo" src={photo} alt="" loading="lazy" decoding="async"
          width={623} height={623} style={{ objectPosition: position }} />
      </div>
      <div className="home-trade-card__band">
        <span className="home-trade-card__label">{label}</span>
        <span className="home-trade-card__arrow" aria-hidden="true"><ArrowRight size={17} /></span>
      </div>
    </Link>
  )
}
