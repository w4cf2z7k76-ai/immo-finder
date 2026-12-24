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
