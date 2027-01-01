#!/usr/bin/env node
/**
 * Déplace vers le bucket public `avatars` les photos de profil rangées par
 * erreur avec les pièces d'identité (bucket `kyc-documents`, désormais privé).
 *   node scripts/migrer-photos-kyc.mjs     (rejouable sans risque)
 */
import { config } from 'dotenv'
import { createClient } from '@supabase/supabase-js'

config({ path: new URL('../.env.local', import.meta.url).pathname })
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY)

const { data: users, error } = await db.from('users').select('id, avatar_url').like('avatar_url', '%/kyc-documents/%')
if (error) throw error
for (const user of users) {
  const from = decodeURIComponent(user.avatar_url.split('/kyc-documents/')[1].split('?')[0])
  const to = `avatars/${user.id}-${Date.now()}.${from.split('.').pop().toLowerCase()}`
  const file = await db.storage.from('kyc-documents').download(from)
  if (file.error) throw file.error
  const sent = await db.storage.from('avatars').upload(to, file.data, { contentType: file.data.type })
  if (sent.error) throw sent.error
  const saved = await db.from('users').update({ avatar_url: db.storage.from('avatars').getPublicUrl(to).data.publicUrl }).eq('id', user.id)
  if (saved.error) throw saved.error
}
console.log(`${users.length} photo(s) déplacée(s).`)
