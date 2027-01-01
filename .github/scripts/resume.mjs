// Compare deux états de data/ et rédige la notification du jour (null s'il n'y a rien à dire).
// Seuls les battles en priorité 1 sont annoncés.
const APP='https://hrosin.github.io/poptrack/';
const norm=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const jour=d=>new Date(d+'T12:00:00Z').toLocaleDateString('fr-FR',{day:'numeric',month:'short',timeZone:'UTC'});
export const plus=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
const km=e=>{const r=Math.PI/180,a=Math.sin((e.lat-48.58)*r/2)**2+Math.cos(48.58*r)*Math.cos(e.lat*r)*Math.sin((e.lon-7.69)*r/2)**2;return 12742*Math.asin(Math.sqrt(a))};
// Même classement que prio() dans index.html
function prio(e,trips){
  if(/^\s*(aucun|pas de jury|sans jury)/i.test(e.jury||''))return 3;
  const f=e.fmt||(/1\s?vs\s?1 popping/i.test(e.info||'')?'solo':e.popping==='Confirmé'?'popx':''),ren=e.ren||0;
  const place=Number.isFinite(e.lat)&&Number.isFinite(e.lon)&&e.zone!=='Japon'&&e.zone!=='Monde';
  const near=place&&(trips[e.lat+','+e.lon]?.km??km(e)*1.3)<=900;
  if(f==='solo')return near?1:2;
  return f==='funk1'||(f==='popx'&&(near||ren))||(f==='duo'&&ren>1)?2:3;
}
const noms=s=>String(s||'').split(/(?<=\.)\s+/).filter(p=>!/annonc|à confirmer|à vérifier|aucun|pas de jury|sans jury/i.test(p)).join(' ').match(/\p{Lu}[\p{L}\p{N}'’-]{2,}/gu)||[];
const ville=e=>String(e.city||'').split(/[,(]/)[0].trim();
const salle=e=>norm(String(e.venue||'').split(',')[0]);

function changements(a,b){
  const c=[];
  if(a.date!==b.date)c.push(!b.date?'date à confirmer':a.date?'nouvelle date, '+jour(b.date):'date annoncée, '+jour(b.date));
  if(ville(a)&&norm(ville(a))!==norm(ville(b)))c.push('nouvelle ville, '+ville(b));
  else if(salle(a)&&salle(b)&&!salle(a).includes(salle(b))&&!salle(b).includes(salle(a)))c.push('nouvelle salle, '+b.venue.split(',')[0]);
  const avant=norm(a.jury);if(noms(b.jury).some(n=>!avant.includes(norm(n))))c.push(noms(a.jury).length?'jury mis à jour':'jury annoncé');
  const annule=e=>/(?<!\p{L})annulée?(?!\p{L})/iu.test(e.name+' '+e.info);if(annule(b)&&!annule(a))return ['annulé'];
  return c;
}
const battles=s=>new Map(s.events.filter(e=>e.type==='battle').map(e=>[e.id,{...(s.meta[e.id]||{}),...e}]));
// Changements de tous les battles à venir, pour la section News de l'appli : [[id, textes]]
export function changementsDuJour(avant,apres,aujourdhui){
  const A=battles(avant),t=apres.trips||{};
  return [...battles(apres).values()].filter(e=>A.has(e.id)&&(!e.date||(e.end||e.date)>=aujourdhui)).map(e=>{
    const a=A.get(e.id),c=changements(a,e);if(e.fmt!=='none'&&prio(e,t)===1&&prio(a,t)!==1&&c[0]!=='annulé')c.unshift('passe en priorité 1');return [e.id,c]}).filter(([,c])=>c.length);
}
export function resume(avant,apres,aujourdhui,dernier){
  const A=battles(avant),B=battles(apres),connus=new Set(avant.events.map(e=>e.id)),trips=apres.trips||{};
  const liste=[...B.values()].filter(e=>e.fmt!=='none'&&(!e.date||(e.end||e.date)>=aujourdhui)).filter(e=>prio(e,trips)===1||(A.has(e.id)&&prio(A.get(e.id),trips)===1)).sort((x,y)=>String(x.date||'9999').localeCompare(String(y.date||'9999')));
  const items=[];
  for(const e of liste){const l=apres.inscriptions[e.id];if(!l||l<aujourdhui)continue;
    // Rappels à J-7 et J-3
    if(![7,3].some(n=>l<=plus(aujourdhui,n)&&!(avant.inscriptions[e.id]===l&&l<=plus(dernier,n))))continue;
    items.push({k:'inscription',e,t:`${e.name} : inscription avant le ${jour(l)}`})}
  for(const e of liste)if(!connus.has(e.id))items.push({k:'nouveau',e,t:[e.name,ville(e),e.date?jour(e.date):'date à venir'].join(', ')});
  for(const e of liste){if(!A.has(e.id))continue;const c=changements(A.get(e.id),e);if(prio(A.get(e.id),trips)!==1&&c[0]!=='annulé')c.unshift('passe en priorité 1');if(c.length)items.push({k:'changement',e,t:e.name+' : '+c.join(', ')})}
  if(!items.length)return null;
  const n=items.length,ks=new Set(items.map(i=>i.k)),k=items[0].k,un=n===1;
  const title=ks.size>1?'Du nouveau côté battles':k==='nouveau'?(un?'Nouveau battle':n+' nouveaux battles'):k==='inscription'?(un?'Fin des inscriptions':n+' inscriptions se terminent'):un?'Changement':n+' changements';
  const body=[...items.slice(0,4).map(i=>i.t),...(n>4?[`et ${n-4} de plus`]:[])].join('\n');
  return message(title,body,un?'#ev-'+items[0].e.id:'#news');
}
export const message=(title,body,ancre='#agenda')=>({web_push:8030,notification:{title,body,lang:'fr',navigate:APP+ancre}});
