'use client'
import {useEffect,useState} from 'react'
import {clientApi} from '@/lib/client-api'
export default function DiagnosticProducts({missionId,items,onChanged}:{missionId?:string;items:{name:string}[];onChanged?:()=>void}){
 const names=items.map(i=>i.name).filter(Boolean).slice(0,4);const key=JSON.stringify(names)
 const [results,setResults]=useState<any[]>([]),[selected,setSelected]=useState<any[]>([]),[queries,setQueries]=useState<Record<string,string>>({})
 const [locked,setLocked]=useState(false),[loading,setLoading]=useState(false),[busy,setBusy]=useState<string|null>(null),[message,setMessage]=useState(''),[drafts,setDrafts]=useState<Record<string,any>>({})
 useEffect(()=>{let cancelled=false;setSelected([]);setResults([]);setQueries({});setMessage('');if(!missionId||!names.length)return
 setLoading(true)
 ;(async()=>{try{
   const response=await clientApi(`/api/diagnostic-products?mission_id=${missionId}`);const saved=await response.json();if(!response.ok)throw Error(saved.error||'Choix indisponibles')
   if(cancelled)return;setSelected(saved.products??[]);setLocked(!!saved.locked);setQueries(Object.fromEntries((saved.products??[]).map((p:any)=>[p.item,p.query])))
   setResults(names.map(name=>({name,offers:[],search_query:(saved.products??[]).find((p:any)=>p.item===name)?.query??name,note:(saved.products??[]).some((p:any)=>p.item===name)?'Référence conservée ; utilisez Rechercher pour consulter les offres actuelles.':'Recherche en cours…'})))
   const missing=names.filter(name=>!(saved.products??[]).some((p:any)=>p.item===name));if(!missing.length)return
   const r=await clientApi(`/api/materials?items=${encodeURIComponent(JSON.stringify(missing))}`);const d=await r.json();if(!r.ok)throw Error(d.error||'Recherche indisponible')
   if(!cancelled)setResults(rows=>rows.map(row=>(d.materials??[]).find((m:any)=>m.name===row.name)?{...(d.materials??[]).find((m:any)=>m.name===row.name),search_query:row.name}:row))
  }catch(e){if(!cancelled){setMessage(e instanceof Error?e.message:'Recherche indisponible');setResults(rows=>rows.length?rows.map(row=>row.note==='Recherche en cours…'?{...row,note:'Recherche indisponible. Vous pouvez réessayer.'}:row):names.map(name=>({name,offers:[],note:'Recherche indisponible. Vous pouvez réessayer.'})))}}finally{if(!cancelled)setLoading(false)}})()

 return()=>{cancelled=true}
 // The serialized names identify this diagnostic's needs.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[missionId,key])
 async function search(item:string){setBusy(item);setMessage('');try{const r=await clientApi('/api/materials',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:queries[item]||item})});const d=await r.json();if(!r.ok)throw Error(d.error||'Recherche impossible');setResults(rows=>rows.map(row=>row.name===item?{...d,name:item,search_query:queries[item]||item}:row))}catch(e){setMessage(e instanceof Error?e.message:'Recherche impossible')}finally{setBusy(null)}}
 async function choose(item:string,offer?:any){setBusy(item);setMessage('');try{const r=await clientApi('/api/diagnostic-products',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(offer?{action:'select',mission_id:missionId,item,query:results.find(row=>row.name===item)?.search_query||item,offer_url:offer.source_url,quantity:1}:{action:'remove',mission_id:missionId,item})});const d=await r.json();if(!r.ok)throw Error(d.error||'Enregistrement impossible');setSelected(rows=>offer?[...rows.filter(row=>row.item!==item),d.product]:rows.filter(row=>row.item!==item));setMessage(offer?'Produit ajouté au diagnostic.':'Produit retiré du diagnostic.');onChanged?.()}catch(e){setMessage(e instanceof Error?e.message:'Enregistrement impossible')}finally{setBusy(null)}}
 async function configure(chosen:any){setBusy(chosen.item);try{const d=drafts[chosen.item]??chosen;const r=await clientApi('/api/diagnostic-products',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'configure',mission_id:missionId,item:chosen.item,quantity:Number(d.quantity),billing_mode:d.billing_mode??'unresolved',unit_confirmed:!!d.unit_confirmed,exclusion_confirmed:!!d.exclusion_confirmed})});const body=await r.json();if(!r.ok)throw Error(body.error);setSelected(rows=>rows.map(p=>p.item===chosen.item?body.product:p));setMessage('Quantité et périmètre enregistrés.');onChanged?.()}catch(e){setMessage(e instanceof Error?e.message:'Enregistrement impossible')}finally{setBusy(null)}}
 function changeDraft(chosen:any,patch:any){setDrafts(d=>({...d,[chosen.item]:{...(d[chosen.item]??chosen),...patch}}))}
 if(!names.length)return null
 return <section aria-label="Choix des produits" style={{marginTop:12}}>
  <p style={{fontSize:14,color:'var(--ui-muted)'}}>Prix relevés chez les fournisseurs. Le choix est facultatif et la compatibilité se confirme avec l’artisan.</p>
  {locked&&<p>Le reçu simulé est figé : les choix sont conservés en lecture seule.</p>}{loading&&<p role="status">Recherche de produits adaptés…</p>}
  {message&&<p role="status" style={{fontSize:13,marginTop:8}}>{message}</p>}
  {results.map(row=>{const chosen=selected.find(p=>p.item===row.name);return <div key={row.name} style={{borderTop:'1px solid var(--ui-border)',marginTop:16,paddingTop:12}}>
   <strong>{row.name}</strong>
   {chosen&&<div style={{background:'#F0FDF4',padding:12,borderRadius:'var(--r-control)',marginTop:8}}><strong>Ajouté au diagnostic</strong><p><a href={chosen.offer.source_url} target="_blank" rel="noopener noreferrer" style={{textDecoration:'underline'}}>{chosen.offer.name} — {chosen.offer.source}</a></p><p>{chosen.offer.price.toLocaleString('fr-FR')} FCFA / {chosen.offer.unit}</p><details style={{marginTop:8}}><summary>Quantité et prise en charge</summary><div style={{display:'grid',gap:8,margin:'10px 0'}}>
 <label>Nombre d’articles / conditionnements vendus <input className="afrione-field" aria-label={`Quantité ${row.name}`} type="number" min={1} max={100000} value={drafts[row.name]?.quantity??chosen.quantity} onChange={e=>changeDraft(chosen,{quantity:e.target.value})}/></label>
 <label>Prise en charge <select className="afrione-field" aria-label={`Prise en charge ${row.name}`} value={drafts[row.name]?.billing_mode??chosen.billing_mode??'unresolved'} onChange={e=>changeDraft(chosen,{billing_mode:e.target.value})}><option value="unresolved">À confirmer avec le prestataire</option><option value="included">Déjà compris dans la prestation</option><option value="client_supplied">Acheté / fourni séparément par moi</option><option value="additional">Supplément confirmé avec le prestataire</option></select></label>
 {(drafts[row.name]?.billing_mode??chosen.billing_mode)==='additional'&&<><label><input type="checkbox" checked={!!(drafts[row.name]?.unit_confirmed??chosen.unit_confirmed)} onChange={e=>changeDraft(chosen,{unit_confirmed:e.target.checked})}/> Je confirme la quantité et le conditionnement publié, sans conversion implicite.</label><label><input type="checkbox" checked={!!(drafts[row.name]?.exclusion_confirmed??chosen.exclusion_confirmed)} onChange={e=>changeDraft(chosen,{exclusion_confirmed:e.target.checked})}/> Le prestataire a confirmé que ce produit n’est pas compris dans son prix de prestation.</label></>}
 <button className="afrione-action" type="button" disabled={locked||busy===row.name} onClick={()=>configure(chosen)}>Enregistrer</button></div></details>
<button className="afrione-action" type="button" disabled={locked||busy===row.name} onClick={()=>choose(row.name)}>Retirer ce choix</button></div>}
   {!locked&&<details style={{marginTop:10}}><summary>Préciser la recherche</summary><div style={{display:'flex',gap:8,marginTop:8}}><input className="afrione-field" aria-label={`Préciser ${row.name}`} maxLength={120} value={queries[row.name]??row.name} onChange={e=>setQueries(q=>({...q,[row.name]:e.target.value}))} style={{border:'1px solid #d5cdc5',borderRadius:'var(--r-control)',padding:8,minWidth:0,flex:1}}/><button className="afrione-action" type="button" disabled={locked||busy===row.name} onClick={()=>search(row.name)}>Rechercher</button></div></details>}
   {row.note && (loading || row.offers?.length || chosen) && <p style={{fontSize:13,color:'var(--ui-muted)',marginTop:8}}>{row.note}</p>}
   {!!row.offers?.length && (() => {
    const offers = row.offers.slice(0, 6)
    const renderOffer = (offer: any) => <article key={offer.source_url} style={{padding:12,border:'1px solid var(--ui-border)',borderRadius:'var(--r-control)',marginTop:8}}>
    <a href={offer.source_url} target="_blank" rel="noopener noreferrer" style={{color: 'var(--accent-ink)',textDecoration:'underline'}}>{offer.name}</a>
    <p style={{margin:'4px 0',fontWeight:700}}>{offer.price.toLocaleString('fr-FR')} FCFA <span style={{fontWeight:400}}>/ {offer.unit}</span></p>
    <p style={{fontSize:13,color:'var(--ui-muted)'}}>{offer.source}{offer.reference_only ? ' · Prix de référence' : ''}</p>
    <details style={{fontSize:13,marginTop:6}}>
     <summary>Détails du produit</summary>
     <p>{[offer.brand,offer.sku,offer.warranty].filter(Boolean).join(' · ')}</p>
     <p>Disponibilité {offer.stock_status==='available'?'en stock':offer.stock_status==='unavailable'?'indisponible':'à confirmer'}</p>
     <p>Prix relevé le {new Date(offer.observed_at).toLocaleDateString('fr-FR')}</p>
    </details>
    {!offer.reference_only&&<button className="afrione-action" type="button" disabled={locked||busy===row.name||chosen?.offer.source_url===offer.source_url} onClick={()=>choose(row.name,offer)} style={{marginTop:8,padding:'8px 12px',borderRadius:'var(--r-control)',background: 'var(--accent)',color:'white'}}>{chosen?.offer.source_url===offer.source_url?'Déjà ajouté':'Ajouter au diagnostic'}</button>}
   </article>
    return <>
     {renderOffer(offers[0])}
     {offers.length > 1 && <details style={{marginTop:8}}><summary>{offers.length - 1} autres offres</summary>{offers.slice(1).map(renderOffer)}</details>}
    </>
   })()}
   {!loading&&!row.offers?.length&&!chosen&&<p style={{fontSize:13}}>Aucun prix fournisseur trouvé. Précisez la référence ou demandez un devis.</p>}
   {!!row.comparison_references?.length&&<details style={{fontSize:13,marginTop:8}}><summary>Sources consultées</summary>
    {row.comparison_references.map((ref:any)=><p key={ref.url}><a href={ref.url} target="_blank" rel="noopener noreferrer" style={{textDecoration:'underline'}}>{ref.source}</a> — {ref.note}</p>)}
   </details>}
  </div>})}
 </section>
}
