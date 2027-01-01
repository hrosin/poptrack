import {execFileSync} from 'node:child_process';
import {lireCode,envoyer} from './push.mjs';
import {resume,message} from './resume.mjs';
const git=(...a)=>execFileSync('git',a,{encoding:'utf8',maxBuffer:1e8,stdio:['ignore','pipe','ignore']}).trim();
const TAG='notifications';
const paris=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Paris'});
const etat=ref=>Object.fromEntries(['events','meta','trips','inscriptions'].map(n=>{try{return [n,JSON.parse(git('show',`${ref}:data/${n}.json`))]}catch(e){if(n==='events')throw e;return [n,{}]}}));
// Le repère retient la dernière version déjà annoncée, le jour du passage et celui du dernier envoi.
const marquer=(envoi='')=>{git('-c','user.name=github-actions[bot]','-c','user.email=41898282+github-actions[bot]@users.noreply.github.com','tag','-fa',TAG,'-m',`${paris()} ${envoi}`.trim(),'HEAD');git('push','-f','origin','refs/tags/'+TAG)};

const codes=(process.env.PUSH_CODES||'').split(/\s+/).filter(Boolean),test=process.env.TEST==='true';
if(!codes.length){console.log('Aucun téléphone inscrit (secret PUSH_CODES vide).');if(test)process.exit(1);marquer();process.exit(0)}
let connu=true;try{git('rev-parse','-q','--verify','refs/tags/'+TAG)}catch{connu=false}
if(!test&&!connu){marquer();console.log('Premier passage : repère posé.');process.exit(0)}
const [passage,envoi]=connu?git('for-each-ref','--format=%(contents:subject)','refs/tags/'+TAG).split(' '):[];
// GitHub peut lancer le passage programmé avec des heures de retard : rien la nuit, et un seul envoi par jour.
const heure=+(process.env.HEURE||new Date().toLocaleString('en-GB',{timeZone:'Europe/Paris',hour:'2-digit',hour12:false}));
if(!test&&(heure<9||heure>=22)){console.log('Trop tard ou trop tôt : ce sera pour le prochain passage.');process.exit(0)}
if(!test&&envoi===paris()){console.log('Déjà un envoi aujourd’hui : la suite partira demain.');process.exit(0)}
const msg=test?message("Pop'Track",'Les notifications fonctionnent.')
  :resume(etat(TAG),etat('HEAD'),paris(),passage);
if(!msg){console.log('Rien de nouveau.');marquer(envoi);process.exit(0)}
console.log(msg.notification.title+'\n'+msg.notification.body);
// L'appli doit déjà afficher ce que la notification annonce : on attend la mise en ligne, 4 minutes au plus.
if(!test&&!process.env.HEURE)for(let i=0;i<24;i++){try{const r=await fetch('https://hrosin.github.io/poptrack/data/events.json?t='+Date.now());if((await r.text()).trim()===git('show','HEAD:data/events.json'))break}catch{}await new Promise(r=>setTimeout(r,10000))}
// Ne jamais afficher un code ni une adresse d'envoi : les journaux sont publics.
let ok=0;
for(const [i,c] of codes.entries()){let s;try{s=await envoyer(lireCode(c),msg)}catch(e){s=e instanceof SyntaxError||/format|contenu/.test(e.message)?'code illisible':'erreur réseau'}
  const bon=s>=200&&s<300;ok+=bon;console.log(`Téléphone ${i+1} : ${bon?'envoyé':s===404||s===410?'inscription expirée, refaire un code':'échec ('+s+')'}`)}
if(ok&&!test)marquer(paris());
process.exit(ok===codes.length?0:1);
