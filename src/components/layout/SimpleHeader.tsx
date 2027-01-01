import Link from 'next/link'
import Brand from '@/components/brand/Brand'

/** Logo et lien d'aide : parcours d'inscription, sans menu qui distrait. */
export default function SimpleHeader() {
  return (
    <header className="simple-head">
      <Link href="/" aria-label="Accueil AfriOne"><Brand /></Link>
      <Link href="/aide" className="simple-head__link">Besoin d’aide ?</Link>
    </header>
  )
}
