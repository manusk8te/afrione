const labels:Record<string,string>={diagnostic:'Diagnostic à compléter',matching:'Recherche de prestataire',dispatching:'Recherche urgente',negotiation:'Devis et discussion',payment:'Paiement / suite de la mission',scheduled:'Intervention programmée',en_route:'Artisan en route',en_cours:'Intervention en cours',pending_validation:'Validation attendue',completed:'Terminée',disputed:'Litige en cours',cancelled:'Annulée'}
export function missionLabel(status:string){return labels[status]??'Statut à vérifier'}
export function missionAction(m:{id:string;status:string;artisan_id?:string|null;category?:string|null;mode?:string|null;quartier?:string|null}){
 const id=encodeURIComponent(m.id),warroom=`/warroom/${id}`
 switch(m.status){
  case 'diagnostic':return {href:`/diagnostic?mission=${id}`,label:'Reprendre le diagnostic'}
  case 'matching':return m.artisan_id?{href:warroom,label:'Ouvrir la discussion'}:{href:`/matching?${new URLSearchParams({mission:m.id,...(m.category?{category:m.category}:{}),...(m.mode?{mode:m.mode}:{}) ,...(m.quartier?{quartier:m.quartier}:{})})}`,label:'Choisir un artisan'}
  case 'dispatching':return {href:`/dispatch/${id}`,label:'Suivre la recherche'}
  case 'en_route':return {href:`/suivi/${id}`,label:'Suivre l’arrivée'}
  case 'negotiation':return {href:warroom,label:'Voir le devis et discuter'}
  case 'pending_validation':return {href:warroom,label:'Vérifier et valider'}
  case 'completed':return {href:warroom,label:'Voir la mission'}
  case 'disputed':return {href:warroom,label:'Suivre le litige'}
  case 'cancelled':return {href:warroom,label:'Voir le détail'}
  default:return {href:warroom,label:'Voir le suivi'}
 }
}
