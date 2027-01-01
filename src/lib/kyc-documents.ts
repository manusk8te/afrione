import { supabaseAdmin } from '@/lib/supabase'

const BUCKET = 'kyc-documents'
const LINK_SECONDS = 600

/** Chemin dans le bucket, depuis un chemin ou une ancienne URL publique. */
function documentPath(value: string): string {
  const marker = `/${BUCKET}/`
  const at = value.indexOf(marker)
  return at < 0 ? value : decodeURIComponent(value.slice(at + marker.length).split('?')[0])
}

type KycRow = { cni_front_url?: string | null; cni_back_url?: string | null; diploma_urls?: string[] | null }

/**
 * Remplace les pièces d'identité par des liens temporaires (10 min).
 * À n'appeler que depuis une route réservée aux admins : le bucket est privé.
 */
export async function signKycDocuments<T extends { kyc_security?: unknown }>(rows: T[]): Promise<T[]> {
  const documents = rows.flatMap(row => [row.kyc_security ?? []].flat() as KycRow[])
  const paths = Array.from(new Set(documents.flatMap(d => [d.cni_front_url, d.cni_back_url, ...(d.diploma_urls ?? [])])
    .filter((v): v is string => !!v).map(documentPath)))
  if (!paths.length) return rows

  const { data, error } = await supabaseAdmin.storage.from(BUCKET).createSignedUrls(paths, LINK_SECONDS)
  if (error) throw new Error('Documents KYC indisponibles')
  const links = new Map(data.map(file => [file.path, file.signedUrl]))
  const sign = (value?: string | null) => value ? links.get(documentPath(value)) ?? null : null

  for (const d of documents) {
    d.cni_front_url = sign(d.cni_front_url)
    d.cni_back_url = sign(d.cni_back_url)
    d.diploma_urls = (d.diploma_urls ?? []).map(sign).filter((v): v is string => !!v)
  }
  return rows
}
