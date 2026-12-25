// Läuft vor dem ersten Zeichnen, damit die App nicht erst im falschen Design aufblitzt
(()=>{const KEY='immofinder-design',FARBE={wald:'#0b4a35',meer:'#0a3f6e',abend:'#4b1d4d',backstein:'#5a2117',flieder:'#38236b',nacht:'#0a0a0a'};let d={design:'wald',modus:''};try{d={...d,...JSON.parse(localStorage.getItem(KEY)||'{}')}}catch{}
const an=()=>{if(!FARBE[d.design])d.design='wald';const r=document.documentElement;r.dataset.design=d.design;d.modus?r.dataset.modus=d.modus:delete r.dataset.modus;const m=document.querySelector('meta[name=theme-color]');if(m)m.content=FARBE[d.design]};an();
window.immoDesign={get:()=>d,set:x=>{d={...d,...x};try{localStorage.setItem(KEY,JSON.stringify(d))}catch{}an()}}})();
