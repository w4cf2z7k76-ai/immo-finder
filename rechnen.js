// Grunderwerbsteuer in Prozent, Stand 2026
const TAX={'Baden-Württemberg':5,'Bayern':3.5,'Berlin':6,'Brandenburg':6.5,'Bremen':5.5,'Hamburg':5.5,'Hessen':6,'Mecklenburg-Vorpommern':6,'Niedersachsen':5,'Nordrhein-Westfalen':6.5,'Rheinland-Pfalz':5,'Saarland':6.5,'Sachsen':5.5,'Sachsen-Anhalt':5,'Schleswig-Holstein':6.5,'Thüringen':5};
const ANNAHMEN=[['zins','Sollzins %',4.1],['tilgung','Tilgung %',2],['anz','Anzahlung vom Kaufpreis %',20],['makler','Makler für Käufer %',3.57],['notar','Notar und Grundbuch %',2],['leer','Leerstand %',3],['inst','Instandhaltung € je m² im Jahr',12],['verw','Verwaltung € im Monat',30],['steuer','Dein Steuersatz %',35],['geb','Gebäudeanteil %',75]];
function rechne(o,S){
 const p=o.preis,m=o.miete||0,satz=TAX[o.land]??5,mk=o.makler??S.makler;
 const gst=p*satz/100,mak=p*mk/100,not=p*S.notar/100,san=o.sanierung||0,nk=gst+mak+not,anz=p*S.anz/100,kredit=p-anz;
 const zi=kredit*S.zins/1200,ti=kredit*S.tilgung/1200,le=m*S.leer/100,ko=S.verw+(o.flaeche||0)*S.inst/12;
 const cf=m-le-ko-zi-ti,afa=(p+nk)*S.geb/100*(o.baujahr&&o.baujahr<1925?.025:o.baujahr>=2023?.03:.02)/12;
 const st=(m-le-ko-zi-afa)*S.steuer/100,f=(1-S.anz/100)*(S.zins+S.tilgung)/1200;
 return{satz,mk,gst,mak,not,san,nk,anz,ek:anz+nk+san,kredit,zi,ti,rate:zi+ti,le,ko,cf,st,netto:cf-st,rendite:m*1200/p,max:f>0?Math.max(0,(m-le-ko)/f):null};
}
// Selbst wohnen: E = {ek, netto, warm, quote, nkqm}; ek leer = Anzahlung in Prozent plus Nebenkosten aus eigenem Geld
const EIGEN=[['ek','Eigenkapital €',null],['netto','Haushaltsnetto € im Monat',null],['warm','Jetzige Warmmiete € im Monat',null],['kinder','Kinder unter 18',null],['zve','Zu versteuerndes Einkommen € im Jahr',null],['quote','Rate höchstens % vom Netto',35],['nkqm','Nebenkosten € je m² im Monat',3]];
function wohne(o,S,E){
 const satz=TAX[o.land]??5,mk=o.makler??S.makler,san=o.sanierung||0,wahl=kfwWahl(o,E,S),i=S.zins/1200,zt=(S.zins+S.tilgung)/1200;
 const kern=(p,w)=>{const gst=p*satz/100,mak=p*mk/100,not=p*S.notar/100,nk=gst+mak+not,ges=p+nk+san,ek=E.ek!=null?Math.min(E.ek,ges):p*S.anz/100+nk+san,kredit=ges-ek;
  const kfw=w?kfwKredit(Math.min(w.max,kredit,w.nr===124?kredit:p),w):null,bank=kredit-(kfw?.betrag||0),zi=bank*i,ti=bank*S.tilgung/1200;return{gst,mak,not,nk,ges,ek,kredit,kfw,bank,zi,ti,bankrate:zi+ti,rate:zi+ti+(kfw?.rate||0)}};
 const c=kern(o.preis,wahl),{bank,rate}=c,schaetz=(o.flaeche||0)*(E.nkqm+S.inst/12),hg=o.art!=='haus'&&(o.hausgeld||0)>schaetz,neben=o.neben??(hg?o.hausgeld:schaetz);
 const rest=(bank<=0?0:Math.max(0,i>0?bank*(1+i)**120-c.bankrate*((1+i)**120-1)/i:bank-c.bankrate*120))+(c.kfw?.rest||0);
 let jahre=bank<=0?0:S.tilgung<=0?null:i>0?Math.log(1+S.zins/S.tilgung)/Math.log(1+i)/12:100/S.tilgung;if(jahre!=null&&c.kfw?.betrag>0)jahre=Math.max(jahre,wahl.lz);
 let max=null,quote=null;if(E.netto>0){quote=rate/E.netto*100;const ziel=E.netto*E.quote/100;if(zt>0&&(E.ek!=null||S.anz<100)){let a=0,b=1e7;for(let n=0;n<60;n++){const m=(a+b)/2;kern(m,wahl).rate<=ziel?a=m:b=m}max=a}}
 return{...c,satz,mk,san,wahl,neben,hg:hg&&o.neben==null,last:rate+neben,ohne:c.kfw?.betrag>0?kern(o.preis,null).rate+neben:null,rest,jahre,quote,max,passt:quote==null?null:quote<=E.quote,knapp:E.ek!=null&&E.ek<c.nk};
}
