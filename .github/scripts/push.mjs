// Web Push sans dépendance : chiffrement RFC 8291 (aes128gcm) et signature VAPID RFC 8292.
import {createECDH,createPrivateKey,createCipheriv,hkdfSync,randomBytes,sign} from 'node:crypto';
const b64=b=>Buffer.from(b).toString('base64url'),raw=s=>Buffer.from(s,'base64url');

// Code donné par l'appli : PT1.<base64url de [endpoint, p256dh, auth, clé publique, clé privée]>
export function lireCode(code){
  if(!code.startsWith('PT1.'))throw new Error('format inconnu');
  const [endpoint,p256dh,auth,pub,d]=JSON.parse(raw(code.slice(4)).toString());
  if(new URL(endpoint).protocol!=='https:'||raw(p256dh).length!==65||raw(auth).length!==16||raw(pub).length!==65||raw(d).length!==32)throw new Error('contenu incomplet');
  return {endpoint,p256dh,auth,pub,d};
}
export function chiffrer(texte,{p256dh,auth}){
  const ua=raw(p256dh),e=createECDH('prime256v1'),as=e.generateKeys(),salt=randomBytes(16);
  const ikm=hkdfSync('sha256',e.computeSecret(ua),raw(auth),Buffer.concat([Buffer.from('WebPush: info\0'),ua,as]),32);
  const cle=(info,n)=>Buffer.from(hkdfSync('sha256',ikm,salt,Buffer.from('Content-Encoding: '+info+'\0'),n));
  const c=createCipheriv('aes-128-gcm',cle('aes128gcm',16),cle('nonce',12));
  const head=Buffer.alloc(21);salt.copy(head);head.writeUInt32BE(4096,16);head[20]=as.length;
  return Buffer.concat([head,as,c.update(Buffer.concat([Buffer.from(texte),Buffer.from([2])])),c.final(),c.getAuthTag()]);
}
export function vapid({endpoint,pub,d}){
  const p=raw(pub),key=createPrivateKey({format:'jwk',key:{kty:'EC',crv:'P-256',x:b64(p.subarray(1,33)),y:b64(p.subarray(33)),d}});
  const jwt=[{typ:'JWT',alg:'ES256'},{aud:new URL(endpoint).origin,exp:Math.floor(Date.now()/1000)+43200,sub:'https://hrosin.github.io/poptrack/'}].map(o=>b64(JSON.stringify(o))).join('.');
  return `vapid t=${jwt}.${b64(sign('sha256',Buffer.from(jwt),{key,dsaEncoding:'ieee-p1363'}))}, k=${pub}`;
}
export async function envoyer(abo,message){
  const r=await fetch(abo.endpoint,{method:'POST',headers:{TTL:'86400',Urgency:'normal','Content-Encoding':'aes128gcm','Content-Type':'application/octet-stream',Authorization:vapid(abo)},body:chiffrer(JSON.stringify(message),abo)});
  return r.status;
}
