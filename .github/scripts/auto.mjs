// Écrit la branche « auto » : news.json (changements des 7 derniers jours) et cal/*.ics (un fichier par date à venir).
import {execFileSync} from 'node:child_process';
import {mkdirSync,rmSync,writeFileSync} from 'node:fs';
import {changementsDuJour,plus} from './resume.mjs';
const DIR='/tmp/poptrack-auto';
const git=(...a)=>execFileSync('git',a,{encoding:'utf8',maxBuffer:1e8,stdio:['ignore','pipe','ignore']}).trim();
const lire=(ref,f,sinon)=>{try{return JSON.parse(git('show',`${ref}:${f}`))}catch(e){if(sinon===undefined)throw e;return sinon}};
const etat=ref=>({events:lire(ref,'data/events.json'),meta:lire(ref,'data/meta.json',{}),trips:lire(ref,'data/trips.json',{})});
const jour=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Paris'}),tete=git('rev-parse','HEAD');

let parent='';try{git('fetch','-q','origin','+refs/heads/auto:refs/remotes/origin/auto');parent=git('rev-parse','origin/auto')}catch{}
const ancien=parent?lire(parent,'news.json',{}):{},apres=etat('HEAD');
const base=process.env.DEPUIS||ancien.ref;
const news=Object.fromEntries(Object.entries(ancien.changements||{}).filter(([,v])=>v.date>=plus(jour,-7)));
if(base&&base!==tete){let avant;try{avant=etat(base)}catch{}
  if(avant)for(const [id,t] of changementsDuJour(avant,apres,jour)){const v=news[id];news[id]={date:jour,textes:v?.date===jour?[...new Set([...v.textes,...t])]:t}}}

const esc=s=>String(s||'').replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/([,;])/g,'\\$1');
// Lignes de 75 octets au plus (RFC 5545)
const plie=l=>{const o=[];let c='';for(const ch of l){if(Buffer.byteLength(c+ch)>73){o.push(c);c=''}c+=ch}o.push(c);return o.join('\r\n ')};
const brut=d=>d.replace(/-/g,'');
function ics(e){return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//PopTrack//FR','CALSCALE:GREGORIAN','METHOD:PUBLISH','BEGIN:VEVENT',
  `UID:${e.id}-${brut(e.date)}@poptrack`,`DTSTAMP:${brut(e.date)}T000000Z`,`DTSTART;VALUE=DATE:${brut(e.date)}`,`DTEND;VALUE=DATE:${brut(plus(e.end||e.date,1))}`,
  'SUMMARY:'+esc(e.name),'LOCATION:'+esc(e.venue||e.city),'DESCRIPTION:'+esc([e.info,e.url].filter(Boolean).join('\n')),'TRANSP:TRANSPARENT',
  // J-7 à 10 h
  'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+esc(e.name+' dans 7 jours'),'TRIGGER:-P6DT14H','END:VALARM','END:VEVENT','END:VCALENDAR',''].map(plie).join('\r\n')}

rmSync(DIR,{recursive:true,force:true});mkdirSync(DIR+'/cal',{recursive:true});
writeFileSync(DIR+'/news.json',JSON.stringify({ref:tete,changements:news}));
let n=0;for(const x of apres.events){const e={...(apres.meta[x.id]||{}),...x};if(!/^[\w-]+$/.test(e.id)||!/^\d{4}-\d\d-\d\d$/.test(e.date||'')||(e.end||e.date)<jour)continue;writeFileSync(`${DIR}/cal/${e.id}-${brut(e.date)}.ics`,ics(e));n++}
const ici={...process.env,GIT_INDEX_FILE:'/tmp/poptrack-index',GIT_AUTHOR_NAME:'github-actions[bot]',GIT_AUTHOR_EMAIL:'41898282+github-actions[bot]@users.noreply.github.com'};
ici.GIT_COMMITTER_NAME=ici.GIT_AUTHOR_NAME;ici.GIT_COMMITTER_EMAIL=ici.GIT_AUTHOR_EMAIL;rmSync(ici.GIT_INDEX_FILE,{force:true});
const g=(...a)=>execFileSync('git',a,{encoding:'utf8',env:ici}).trim();
g('--work-tree='+DIR,'add','-A',DIR);const tree=g('write-tree');
if(parent&&git('rev-parse',parent+'^{tree}')===tree)console.log('Branche auto déjà à jour.');
else{const c=g('commit-tree',tree,...(parent?['-p',parent]:[]),'-m','Calendrier et changements');g('push','-q','origin',c+':refs/heads/auto');console.log(`${n} dates, ${Object.keys(news).length} changements.`)}
