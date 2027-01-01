const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
process.env.TS_NODE_COMPILER_OPTIONS = JSON.stringify({module:'commonjs',moduleResolution:'node'});
require('ts-node/register/transpile-only');
const roles = require('../src/lib/mission-roles.ts');
const { NextResponse } = require('next/server');
const missionId = '12345678-1234-4234-8234-123456789abc';
const providerId = '12345678-1234-4234-8234-123456789abd';
let identity = 'client', status = 'negotiation', discussion = true, rows = [], rpcCalls = [], fail = false, clock = Date.now()-10000;
function viewer() {
  const role = roles.resolveMissionRole({userId:identity,clientId:'client',artisanUserId:'provider',globalRole:identity === 'admin'?'admin':'artisan'});
  if (!identity || role === 'guest') return {ok:false,res:NextResponse.json({}, {status:identity?403:401})};
  return {ok:true,viewer:{userId:identity,role,mission:{id:missionId,status,client_id:'client'}}};
}
const db = {
  rpc: async (name,args) => {rpcCalls.push({name,args});return {data:{id:missionId,status:'matching'},error:null}},
  from(table) {
    let filtering = [], insertion;
    const matches = () => rows.filter(row => filtering.every(([k,v])=>row[k]===v));
    const q = {select:()=>q,eq:(k,v)=>{filtering.push([k,v]);return q},gte:()=>q,order:()=>q,
      limit:async()=>({data:matches(),error:null}),
      maybeSingle:async()=>({data:table==='discussion_agreements'?{discussion}:matches()[0]||null,error:null}),
      insert:p=>{insertion=p;return q},
      single:async()=>{if(fail)return {error:{message:'unavailable'}};const row={...insertion,id:insertion.id||'generated',created_at:new Date(clock).toISOString()};rows.push(row);return {data:row,error:null}}
    }; return q;
  }
};
const load = Module._load;
Module._load = function(r,...a) {
  if(r==='@/lib/mission-auth')return {authenticate:async()=>identity?{userId:identity}:null,resolveMissionViewer:async()=>viewer(),authorize:(v,act)=>roles.can(act,{role:v.role,status:v.mission.status})?null:NextResponse.json({}, {status:403})};
  if(r==='@/lib/supabase')return {supabaseAdmin:db};
  if(r==='@/lib/push')return {sendPushToUser:async()=>{throw Error('Network forbidden in test')}};
  if(r==='@/lib/jeko-checkout')return {jekoSettings:()=>null};
  return load.call(this,r,...a);
};
const messages=require('../src/app/api/warroom/messages/route.ts');
const workflow=require('../src/app/api/mission/workflow/route.ts');
Module._load=load;
const req=body=>({json:async()=>body});
const message=(id,text='Bonjour')=>req({mission_id:missionId,message_id:id,text});
const id1='12345678-1234-4234-8234-123456789ab1',id2='12345678-1234-4234-8234-123456789ab2',id3='12345678-1234-4234-8234-123456789ab3';
test('réservation directe : commune obligatoire, pas de requête DB si absente',async()=>{
  const body={action:'request_provider',artisan_id:providerId,request_id:id1};
  assert.equal((await workflow.POST(req(body))).status,400);assert.equal(rpcCalls.length,0);
  assert.equal((await workflow.POST(req({...body,quartier:'Yopougon'}))).status,200);
  assert.equal(rpcCalls[0].args.payload.quartier,'Yopougon');assert.equal(rpcCalls[0].args.actor,'client');
});
test('client et artisan assigné peuvent envoyer ; un retry ne crée pas de doublon',async()=>{
  identity='client';assert.equal((await messages.POST(message(id1))).status,200);
  assert.equal((await messages.POST(message(id1))).status,200);assert.equal(rows.length,1);
  assert.equal((await messages.POST(message(id2))).status,200);assert.equal(rows.length,2);
  identity='provider';assert.equal((await messages.POST(message(id3,'Je peux intervenir demain.'))).status,200);
  assert.equal(rows[2].sender_role,'artisan');
  const r=await messages.GET({nextUrl:new URL('https://fixture/?mission_id='+missionId)});assert.equal(r.status,200);assert.equal((await r.json()).messages.length,3);
});
test('inconnu et visiteur ne lisent ni n’écrivent ; admin ne peut pas écrire',async()=>{
  for(const [who,expected] of [['stranger',403],[null,401]]) {
    identity=who; assert.equal((await messages.POST(message(id1))).status,expected);
    assert.equal((await messages.GET({nextUrl:new URL('https://fixture/?mission_id='+missionId)})).status,expected);
  }
  identity='admin';assert.equal((await messages.POST(message(id1))).status,403);assert.equal(rows.length,3);
});
test('accord sans discussion, mission close, erreur DB et contenu invalide sont refusés',async()=>{
  identity='client';discussion=false;assert.equal((await messages.POST(message(id1))).status,409);
  discussion=true;status='cancelled';assert.equal((await messages.POST(message(id1))).status,403);
  status='negotiation';assert.equal((await messages.POST(message('bad'))).status,400);
  assert.equal((await messages.POST(message(id1,'Texte différent'))).status,409);
  fail=true;assert.equal((await messages.POST(message('12345678-1234-4234-8234-123456789ab4','Nouveau'))).status,503);
  assert.equal(rows.length,3);fail=false;
});
test('matrice de parcours client/artisan : devis, paiement, suivi et validation',()=>{
  const check=(role,status,action,allowed)=>assert.equal(roles.can(action,{role,status}),allowed,role+' '+action);
  check('artisan','negotiation','send_quote',true);check('client','negotiation','send_quote',false);
  check('client','negotiation','pay_mission',true);check('artisan','negotiation','pay_mission',false);
  check('artisan','scheduled','start_tracking',true);check('client','scheduled','start_tracking',false);
  check('artisan','en_cours','mark_done',true);check('client','en_cours','mark_done',false);
  check('client','pending_validation','validate_mission',true);check('artisan','pending_validation','validate_mission',false);
  check('client','completed','send_message',false);
});
