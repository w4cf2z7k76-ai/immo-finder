// Mitteilungen einrichten. Der Code mit den Schlüsseln bleibt auf dem Gerät und im GitHub-Secret.
{const REPO='https://github.com/w4cf2z7k76-ai/immo-finder',b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''),un=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
let M=get('melden',{}),abo=null;const speich=()=>set('melden',M),kann='serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window;
const code=()=>b64(new TextEncoder().encode(JSON.stringify({k:key,p:M.p,u:M.u,a:M.a})));
const pruef=async t=>b64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)));
async function schluessel(){if(M.a)return;const k=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign']),j=await crypto.subtle.exportKey('jwk',k.privateKey);M.u=b64(await crypto.subtle.exportKey('raw',k.publicKey));M.p=j.d;M.a=b64(crypto.getRandomValues(new Uint8Array(32)));speich()}
async function link(inhalt){const iv=crypto.getRandomValues(new Uint8Array(12)),k=await crypto.subtle.importKey('raw',un(M.a),'AES-GCM',false,['encrypt']),d=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},k,new TextEncoder().encode(JSON.stringify(inhalt)))),x=new Uint8Array(12+d.length);x.set(iv);x.set(d,12);
 return REPO+'/issues/new?title=Immo-Suche&body='+encodeURIComponent('Verschlüsselte Suche aus der App. Tippe unten auf „Create“.\n\n'+b64(x))}
const meld=t=>$('mmsg').textContent=t,wahl=()=>({land:$('m-land').value,stadt:$('m-stadt').value.trim(),typ:$('m-typ').value,max:num($('m-max').value)});
async function links(){if(!abo||!M.a)return;$('msave').href=await link({s:wahl(),abo:abo.toJSON()});$('maus').href=await link({aus:true})}
async function zeigen(){const an=!!abo,fertig=M.fertig&&key&&M.fertig===await pruef(code());$('m1').hidden=an;$('m2').hidden=!an||fertig;$('m3').hidden=!an||!fertig;
 $('mstand').textContent=!kann?'Mitteilungen gehen nur in der App vom Home-Bildschirm und ab iOS 16.4.':!key?'Trag zuerst oben deinen Somantic-Schlüssel ein.':an&&fertig?(M.s?`Zuletzt gespeichert: ${{wohnung:'Wohnungen',haus:'Häuser',beide:'Beides'}[M.s.typ]} in ${M.s.stadt||M.s.land}${M.s.max?' bis '+eur(M.s.max):''}.`:'Noch keine Suche gespeichert.'):'GitHub sucht dann jeden Tag für dich und meldet neue Angebote, auch wenn die App zu ist.';$('merlaub').disabled=!kann||!key;await links()}
$('merlaub').onclick=async()=>{try{if(await Notification.requestPermission()!=='granted'){meld('Mitteilungen sind nicht erlaubt. Du kannst das in den iPhone-Einstellungen unter Mitteilungen ändern.');return}await schluessel();const r=await navigator.serviceWorker.ready;abo=await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:un(M.u)});meld('');zeigen()}catch{meld('Das hat nicht geklappt. Schließ die App ganz, öffne sie neu und versuch es noch einmal.')}};
$('mcode').onclick=async()=>{try{await navigator.clipboard.writeText(code());M.kopiert=true;$('mfertig').disabled=false;meld('Code kopiert. Füge ihn nur bei GitHub ein und schick ihn niemandem.')}catch{meld('Kopieren hat nicht geklappt. Versuch es noch einmal.')}};
$('mfertig').onclick=async()=>{M.fertig=await pruef(code());speich();meld('');zeigen()};
$('mneu').onclick=()=>{delete M.fertig;speich();zeigen()};
$('msave').onclick=()=>{M.s=wahl();speich();$('auto').value='0';set('auto','0');meld('Tippe bei GitHub auf „Create“. Nach ein bis zwei Minuten kommt eine Mitteilung als Bestätigung.');setTimeout(zeigen,500)};
$('maus').onclick=()=>{delete M.s;speich();meld('Tippe bei GitHub auf „Create“, dann sind die Mitteilungen aus.');setTimeout(zeigen,500)};
$('m-land').innerHTML=Object.keys(TAX).map(l=>`<option>${l}</option>`).join('');{const s=M.s||such;$('m-land').value=s.land;$('m-stadt').value=s.stadt;$('m-typ').value=s.typ;$('m-max').value=s.max?s.max.toLocaleString('de-DE'):''}
for(const i of['m-land','m-stadt','m-typ','m-max'])$(i).addEventListener('input',()=>{$('mtyp2').hidden=$('m-typ').value!=='beide';links()});$('mtyp2').hidden=$('m-typ').value!=='beide';
$('kf').addEventListener('submit',()=>setTimeout(zeigen));
const oeffnen=()=>{if(!M.s)return;such={...M.s};set('such',such);$('land').value=such.land;$('stadt').value=such.stadt;$('max').value=such.max?such.max.toLocaleString('de-DE'):'';$('sort').value='neu';chips();zeig('suche');suche()};
if('serviceWorker'in navigator)navigator.serviceWorker.addEventListener('message',e=>{if(e.data==='neu'){if(offen!==null)history.back();setTimeout(oeffnen,200)}});
if(new URLSearchParams(location.search).has('neu')){history.replaceState(null,'','./');oeffnen()}
zeigen();if(kann)navigator.serviceWorker.ready.then(r=>r.pushManager.getSubscription()).then(a=>{abo=a;zeigen()}).catch(()=>{})}
