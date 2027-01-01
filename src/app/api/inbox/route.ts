import { NextRequest, NextResponse } from 'next/server'
import { authenticate } from '@/lib/mission-auth'
import { createClient } from '@supabase/supabase-js'

export const dynamic='force-dynamic'
const headers={'Cache-Control':'private, no-store'}
export async function GET(req:NextRequest) {
  const auth=await authenticate(req)
  if(!auth) return NextResponse.json({error:'Connexion requise'},{status:401,headers})
  // Use the caller's token (RLS remains in force) alongside explicit ownership filters.
  const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,{
    auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},
    global:{headers:{Authorization:req.headers.get('authorization')!},fetch:(input,init)=>fetch(input,{...init,cache:'no-store'})},
  })
  // The token determines both roles. Never take a client or artisan ID from the request.
  const fields='id,category,status,updated_at,created_at,client_id,artisan_id,is_test,users!missions_client_id_fkey(name),artisan_pros(id,users!artisan_pros_user_id_fkey(name))'
  const [client, profiles]=await Promise.all([
    db.from('missions').select(fields).eq('client_id',auth.userId).not('artisan_id','is',null).order('updated_at',{ascending:false}).limit(75),
    db.from('artisan_pros').select('id').eq('user_id',auth.userId),
  ])
  if(client.error||profiles.error) return NextResponse.json({error:'Conversations indisponibles. Réessayez.'},{status:503,headers})
  const ids=(profiles.data??[]).map(p=>p.id)
  const professional=ids.length?await db.from('missions').select(fields).in('artisan_id',ids).order('updated_at',{ascending:false}).limit(75):{data:[],error:null}
  if(professional.error) return NextResponse.json({error:'Conversations indisponibles. Réessayez.'},{status:503,headers})
  const map=new Map([...(professional.data??[]),...(client.data??[])].map(m=>[m.id,m]))
  const own=Array.from(map.values())
  if(!own.length) return NextResponse.json({conversations:[]},{headers})
  // One bounded query is sufficient for recent previews; conversations without a
  // preview remain accessible. RLS and the participant filter both apply.
  const {data:latest,error}=await db.from('chat_history').select('mission_id,created_at,type,text,sender_id').in('mission_id',own.map(m=>m.id)).order('created_at',{ascending:false}).limit(500)
  if(error) return NextResponse.json({error:'Conversations indisponibles. Réessayez.'},{status:503,headers})
  const previews=new Map<string, NonNullable<typeof latest>[number]>()
  for(const entry of latest??[]) if(!previews.has(entry.mission_id)) previews.set(entry.mission_id,entry)
  const conversations=own.map(m=>{
    const preview=previews.get(m.id)
    const isClient=m.client_id===auth.userId
    const participant=(isClient?(m.artisan_pros as any)?.users:(m.users as any))?.name
    return {id:m.id,participant:typeof participant==='string'?participant:null,category:m.category,status:m.status,isTest:m.is_test,role:m.client_id===auth.userId?'client':'artisan',updatedAt:preview?.created_at??m.updated_at??m.created_at,preview:preview?.type==='text'&&typeof preview.text==='string'?preview.text.slice(0,160):preview?'Échange lié à la mission':null,fromMe:preview?.sender_id===auth.userId}
  }).sort((a,b)=>Date.parse(b.updatedAt??'')-Date.parse(a.updatedAt??''))
  return NextResponse.json({conversations},{headers})
}
