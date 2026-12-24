// KfW-Programme für Selbstnutzer. Regeln geprüft am 24.12.2026, Zinsen kommen aus kfw.json.
const KFW_REGELN={stand:'24.12.2026',grenze:k=>90000+10000*(Math.max(1,k)-1),max308:k=>k>=3?180000:k===2?160000:140000,max300:k=>k>=5?220000:k>=3?200000:170000,max124:100000};
const KFW_NAME={124:'KfW 124, Wohneigentumsprogramm',300:'KfW 300, Familien im Neubau',308:'KfW 308, Jung kauft Alt'};
let KFW=null;
function kfwZins(nr,E){const lz=E.kfwlz===25?25:35,r=KFW?.programme?.[nr]?.find(x=>x.lz===lz&&x.zb===10),e=E['z'+nr];return r||e!=null?{zins:e??r.soll,lz,tf:r?.tf??(lz===25?3:5)}:null}
// Liefert je Programm: ok = passt, offen = Angabe fehlt, sonst Grund dagegen
function kfwPruefen(o,E,S){
 const k=E.kinder,fam=[],L=[];
 if(k==null)fam.push(['offen','Anzahl deiner Kinder fehlt']);else if(k<1)fam.push(['nein','nur mit Kind unter 18 im Haushalt']);
 if(!(k<1&&k!=null)){if(E.zve==null)fam.push(['offen','zu versteuerndes Einkommen fehlt']);else if(E.zve>KFW_REGELN.grenze(k||1))fam.push(['nein','Einkommen über der Grenze von '+KFW_REGELN.grenze(k||1).toLocaleString('de-DE')+' €']);
  if(E.eigentum==='ja')fam.push(['nein','du hast schon Wohneigentum in Deutschland']);else if(E.eigentum!=='nein')fam.push(['offen','Angabe zu vorhandenem Wohneigentum fehlt'])}
 const add=(nr,extra,max)=>{const g=[...fam.filter(()=>nr!==124),...extra],z=kfwZins(nr,E);if(!z)g.push(['nein','kein aktueller Zins vorhanden']);const nein=g.filter(x=>x[0]==='nein'),offen=g.filter(x=>x[0]==='offen');
  L.push({nr,name:KFW_NAME[nr],status:nein.length?'nein':offen.length?'offen':'ok',grund:(nein.length?nein:offen).map(x=>x[1]).join(', '),max,...z})};
 const neu=o.neubau===true;
 add(308,neu?[['nein','nicht für Neubauten']]:!o.klasse?[['offen','Energieklasse fehlt']]:/^[FGH]$/.test(o.klasse)?[]:[['nein','nur bei Energieklasse F, G oder H']],KFW_REGELN.max308(k||1));
 add(300,neu?[]:[['nein','nur für klimafreundliche Neubauten']],KFW_REGELN.max300(k||1));
 const z=kfwZins(124,E);add(124,z&&z.zins>=S.zins?[['nein',`lohnt sich nicht, ${z.zins.toLocaleString('de-DE')} % statt ${S.zins.toLocaleString('de-DE')} % bei der Bank`]]:[],KFW_REGELN.max124);
 return L}
function kfwWahl(o,E,S){if(!E.kfw)return null;return kfwPruefen(o,E,S).filter(p=>p.status==='ok').sort((a,b)=>a.zins-b.zins)[0]||null}
// Rate nach den tilgungsfreien Jahren, Restschuld nach 10 Jahren
function kfwKredit(b,p){const i=p.zins/1200,n=(p.lz-p.tf)*12,rate=b<=0?0:i>0?b*i/(1-(1+i)**-n):b/n,m=Math.max(0,120-p.tf*12);
 return{betrag:b,rate,start:b*i,rest:i>0?b*(1+i)**m-rate*((1+i)**m-1)/i:b-rate*m}}
