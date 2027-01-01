import type { ReactNode } from 'react'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'

type Props = {
  title: ReactNode
  subtitle?: ReactNode
  back?: { href: string; label: string }
  children?: ReactNode
  /** Aligne l'en-tête sur la largeur du contenu de la page. */
  width?: 'wide' | 'narrow' | 'form'
  /** Laisse la place de la barre de navigation fixe. */
  underNav?: boolean
}

/** L'unique en-tête des pages intérieures. */
export default function PageHeader({ title, subtitle, back, children, width = 'wide', underNav = false }: Props) {
  return (
    <header className={`page-head afrione-gradient${underNav ? ' page-head--nav' : ''}`}>
      <div className="page-head__inner" data-width={width}>
        <div>
          {back && <Link href={back.href} className="page-head__back"><ArrowLeft size={16} aria-hidden="true" />{back.label}</Link>}
          <h1>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {children}
      </div>
    </header>
  )
}
