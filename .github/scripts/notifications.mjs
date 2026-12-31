import {execFileSync} from 'node:child_process';
import {lireCode,envoyer} from './push.mjs';
import {resume,message} from './resume.mjs';
const git=(...a)=>execFileSync('git',a,{encoding:'utf8',maxBuffer:1e8,stdio:['ignore','pipe','ignore']}).trim();
const TAG='notifications';
const paris=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Paris'});
const etat=ref=>Object.fromEntries(['events','meta','trips','inscriptions'].map(n=>{try{return [n,JSON.parse(git('show',`${ref}:data/${n}.json`))]}catch(e){if(n==='events')throw e;return [n,{}]}}));
// Le repère retient la dernière version déjà annoncée.
const marquer=()=>{git('-c','user.name=github-actions[bot]','-c','user.email=41898282+github-actions[bot]@users.noreply.github.com','tag','-fa',TAG,'-m',paris(),'HEAD');git('push','-f','origin','refs/tags/'+TAG)};

const codes=(process.env.PUSH_CODES||'').split(/\s+/).filter(Boolean),test=process.env.TEST==='true';
if(!codes.length){console.log('Aucun téléphone inscrit (secret PUSH_CODES vide).');if(test)process.exit(1);marquer();process.exit(0)}
let connu=true;try{git('rev-parse','-q','--verify','refs/tags/'+TAG)}catch{connu=false}
if(!test&&!connu){marquer();console.log('Premier passage : repère posé.');process.exit(0)}
const msg=test?message("Pop'Track",'Les notifications fonctionnent.')
  :resume(etat(TAG),etat('HEAD'),paris(),git('for-each-ref','--format=%(contents:subject)','refs/tags/'+TAG));
if(!msg){console.log('Rien de nouveau.');marquer();process.exit(0)}
console.log(msg.notification.title+'\n'+msg.notification.body);
// Ne jamais afficher un code ni une adresse d'envoi : les journaux sont publics.
let ok=0;
for(const [i,c] of codes.entries()){let s;try{s=await envoyer(lireCode(c),msg)}catch(e){s=e instanceof SyntaxError||/format|contenu/.test(e.message)?'code illisible':'erreur réseau'}
  const bon=s>=200&&s<300;ok+=bon;console.log(`Téléphone ${i+1} : ${bon?'envoyé':s===404||s===410?'inscription expirée, refaire un code':'échec ('+s+')'}`)}
if(ok&&!test)marquer();
process.exit(ok===codes.length?0:1);
