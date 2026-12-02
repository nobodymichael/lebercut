/* Kontroler aplikacji. Stan projektu, walidacja, obsługa DOM, zapis i druk. Obliczenia geometryczne znajdują się w engine.js. */
import {materials,grainDefault,edgeCode,edgeLength,optimize,equalCuts,boardDimensions} from './engine.js?v=datum1';
const $=id=>document.getElementById(id), uid=()=>crypto.randomUUID(), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])), num=v=>Number(String(v).replace(',','.')), fmt=v=>Number(v.toFixed(2)).toLocaleString('pl-PL'), valid=p=>p.l>0&&p.w>0&&Number.isFinite(p.l)&&Number.isFinite(p.w)&&Number.isInteger(p.q)&&p.q>0&&p.q<=500;
const boardFor=boardDimensions;
const materialGrain=g=>g.grain??(grainDefault(g.m,g.color)==='any'?'any':'length');
const row=(g)=>({id:uid(),l:0,w:0,q:1,edges:[false,false,false,false],grain:materialGrain(g),done:false});const group=(m='furniture',color=materials[m].colors[0])=>{const g={id:uid(),m,color,kerf:3.2,criterion:'length',criterionVersion:3,retainedV:'far',retainedH:'far',technology:'auto',rows:[]};g.rows=[];return g};const fresh=()=>({order:'',receipt:false,name:'',groups:[group()],active:0});let state=fresh(), tab='layout', plans=[], timer;
// Waliduje i normalizuje projekt przy wczytywaniu; zachowuje obowiązującą strategię długości cięć.
function normalize(v){if(!v||!Array.isArray(v.groups)||!v.groups.length||v.groups.length>30)throw Error('Nieprawidłowy projekt');return {order:/^180\d{7}$/.test(String(v.order))?String(v.order):'',receipt:v.receipt===true,name:String(v.name||'').slice(0,200),active:Math.max(0,Math.min(v.groups.length-1,Math.floor(Number(v.active))||0)),groups:v.groups.map(g=>{if(!Object.hasOwn(materials,g.m)||!materials[g.m].colors.includes(g.color)||!Array.isArray(g.rows)||g.rows.length>1000)throw Error('Nieprawidłowy materiał');const z=group(g.m,g.color);if(g.m==='osb'&&[9,11,12,17,18,22].includes(+g.thickness))z.thickness=+g.thickness;z.kerf=Number.isFinite(+g.kerf)&&+g.kerf>=0&&+g.kerf<=20?+g.kerf:3.2;z.criterion='length';z.criterionVersion=3;z.retainedV=g.retainedV==='near'?'near':'far';z.retainedH=g.retainedH==='near'?'near':'far';if(Number.isInteger(g.maxSheets)&&g.maxSheets>0&&g.maxSheets<=1000)z.maxSheets=g.maxSheets;z.technology=['auto','guillotine','horizontal','vertical'].includes(g.technology)?g.technology:'auto';for(const k of ['stockW','stockH','trim'])if(g[k]!==undefined&&Number.isFinite(+g[k])&&+g[k]>=(k==='trim'?0:1)&&+g[k]<=20000)z[k]=+g[k];z.grain=["length","long","short","any"].includes(g.grain)?g.grain:undefined;z.rows=g.rows.map(p=>({id:uid(),l:Math.max(0,num(p.l)||0),w:Math.max(0,num(p.w)||0),q:num(p.q??1),edges:Array.from({length:4},(_,i)=>g.m==='furniture'&&!!p.edges?.[i]),edgeInput:g.m==='furniture'?String(p.edgeInput??edgeCode({...p,edges:p.edges||[]})).replace(/^—$/,''):'',grain:['length','long','short','any'].includes(p.grain)?p.grain:grainDefault(g.m,g.color),done:!!p.done}));return z})}}
try{const saved=localStorage.getItem('lebercut-v2');if(saved)state=normalize(JSON.parse(saved));else{const old=JSON.parse(localStorage.getItem('lebercut-project-v1')||'null');if(old&&['furniture','osb'].includes(old.material)){const g=group(old.material);g.kerf=old.kerf??3.2;g.rows=(old.parts||[]).map(p=>({...row(g),l:p.length,w:p.width,q:p.quantity,edges:[p.edges?.top,p.edges?.right,p.edges?.bottom,p.edges?.left],grain:'long'}));state={name:old.projectName||'',groups:[g],active:0}}}}catch{}
const current=()=>state.groups[state.active], label=g=>materials[g.m].label+(g.thickness&&g.m==='osb'?' '+g.thickness+' mm':'')+(g.color?': '+g.color:'');function save(){try{localStorage.setItem('lebercut-v2',JSON.stringify(state));$('saved').textContent='Zapisano lokalnie'}catch{$('saved').textContent='Zapis lokalny niedostępny'}}
// Ukrywa aktualny podgląd rozkroju.
function hidePlan(){ const d=$('results');if(d.open)d.close(); }
// Planuje przeliczenie po zmianie stanu.
function schedule(){save();hidePlan()}
// Renderuje zakładki materiałów.
function tabs(){ $('tabs').innerHTML=state.groups.map((g,i)=>`<button class="tab ${i===state.active?'selected':''}" data-tab="${i}">${esc(label(g))} · ${g.rows.filter(valid).reduce((n,p)=>n+p.q,0)} szt.</button>`).join('')+'<button id="add-group" class="addtab">+ Materiał</button>';$('tabs').querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{state.active=+b.dataset.tab;activeBoard=0;render()});$('add-group').onclick=()=>{openMaterialPicker()}}

/* PRO tools — screen only, no print changes. */

// Obsługa dopasowania materiału.
function smartFit(g){
 const box=document.createElement('details');box.className='pro-fit';box.innerHTML='<summary>SMART FIT'+(g.m==='osb'?' · Polecane dla OSB':'')+'</summary><div class="pro-fit-fields"><label>Długość (mm)<input type="number" min="1" step="0.1" value="600"></label><label>Szerokość (mm)<input type="number" min="1" step="0.1" value="400"></label></div><p role="status"></p><svg viewBox="0 0 320 180" aria-label="Podgląd SMART FIT"></svg><button type="button">Dodaj formatki</button><small>Najlepszy z układów pasowych, nie gwarancja globalnego maksimum. Rzaz zgodny z materiałem.</small>';
 $('settings').append(box);const [l,w]=box.querySelectorAll('input'),out=box.querySelector('p'),pic=box.querySelector('svg'),btn=box.querySelector('button');let best=[];
 function calc(){const B=boardFor(g),k=g.kerf,a=+l.value,c=+w.value;best=[];pic.innerHTML='';btn.disabled=true;if(![a,c,B.w,B.h].every(v=>Number.isFinite(v)&&v>0)){out.textContent='Podaj poprawne wymiary.';return}const gr=materialGrain(g);const opts=gr==='any'?[[a,c],[c,a]]:gr==='length'?[[a,c]]:gr==='long'?[[Math.max(a,c),Math.min(a,c)]]:[[Math.min(a,c),Math.max(a,c)]];const fit=(r,v)=>{let n=Math.floor((r+k+1e-7)/(v+k));if(n>0){const left=r-n*v-(n-1)*k;if(left>1e-7&&left<k-1e-7)n--}return Math.max(0,n)};let max=0;for(const trans of [false,true]){const W=trans?B.h:B.w,H=trans?B.w:B.h,os=opts.map(([x,y])=>trans?[y,x]:[x,y]);const [u,v]=os;const cap=Math.min(1000,fit(H,u[1]));for(let n=0;n<=cap;n++){const used=n*(u[1]+k),rem=H-used;const m=v?Math.min(1000,fit(rem,v[1])):0;const end=n&& !m?H-n*u[1]-(n-1)*k:0;if(end>1e-7&&end<k-1e-7)continue;if(n&&fit(W,u[0])===0)continue;const count=n*fit(W,u[0])+m*(v?fit(W,v[0]):0);if(count<=max)continue;max=count;best=[];let y=0;for(const [o,q] of [[u,n],[v,m]]){if(!o)continue;for(let j=0;j<q;j++,y+=o[1]+k)for(let i=0;i<fit(W,o[0])&&best.length<1001;i++){const x=i*(o[0]+k);best.push(trans?{x:y,y:x,w:o[1],h:o[0]}:{x,y,w:o[0],h:o[1]})}}}}
 out.textContent=max+' szt. · '+fmt(max*a*c/(B.w*B.h)*100)+'% wykorzystania';const scale=Math.min(310/B.w,170/B.h);pic.innerHTML='<rect x="5" y="5" width="'+B.w*scale+'" height="'+B.h*scale+'" fill="#272727" stroke="#777"/>'+best.slice(0,500).map(o=>'<rect x="'+(5+o.x*scale)+'" y="'+(5+o.y*scale)+'" width="'+o.w*scale+'" height="'+o.h*scale+'" fill="#397BDF" stroke="#101010" stroke-width=".5"/>').join('');btn.disabled=!max||max>500; if(max>500)out.textContent+=' · limit 500 szt. na wiersz';}
 l.oninput=w.oninput=calc;box.addEventListener('toggle',()=>{if(box.open)calc()});btn.onclick=()=>{if(btn.disabled)return;checkpoint();g.rows=g.rows.filter(p=>p.l||p.w);g.rows.push({...row(g),l:+l.value,w:+w.value,q:best.length});render();flowStep('parts')};calc();
}
let proGrain=false;
// Renderuje ustawienia bieżącego materiału.
function settings(){const g=current(),m=materials[g.m],b=boardFor(g);$('settings').innerHTML=`<div class="sectionhead"><h2>Materiał</h2>${state.groups.length>1?'<button id="remove-group" class="danger">Usuń materiał</button>':''}</div><div class="material-buttons">${Object.entries(materials).map(([k,v])=>`<button data-material="${k}" class="${g.m===k?'selected':''}">${v.label}</button>`).join('')}</div><div class="fields settings-fields">${g.m!=='osb'?`<div class="decor-picker"><small>Kolor / wykończenie</small><div class="decor-buttons">${m.colors.map(c=>`<button data-color="${esc(c)}" aria-pressed="${g.color===c}" class="${g.color===c?'selected':''}"><i style="background:${({Biała:"#fff",Popiel:"#a8abb0",Sonoma:"#c8b698",Wenge:"#443229","Craft złoty":"#c2985e","Dąb Grandson":"#aa8c66",Surowa:"#ad895f"})[c]}"></i>${esc(c)}</button>`).join('')}</div></div>`:''}<small>Najpierw minimalizujemy liczbę nieułożonych formatek i płyt.</small><label>Technologia<select id="technology"><option value="auto">Automatycznie</option><option value="guillotine">Gilotynowa</option><option value="horizontal">Pasy poziome</option><option value="vertical">Pasy pionowe</option></select></label><div class="stock-fields"><label>Długość arkusza (mm)<input id="stock-w" type="number" min="1" max="20000" step="0.1" value="${b.nominal[0]}"></label><label>Szerokość arkusza (mm)<input id="stock-h" type="number" min="1" max="20000" step="0.1" value="${b.nominal[1]}"></label><label>Bazowanie z każdej strony (mm)<input id="trim" type="number" min="0" max="1000" step="0.1" value="${b.trim}"></label></div><label>Limit dostępnych arkuszy (0 = bez limitu)<input id="stock-limit" type="number" min="0" max="1000" step="1" value="${g.maxSheets||0}"></label><label>Rzaz (mm)<input type="number" id="kerf" step="0.1" min="0" max="20" value="${g.kerf}"></label><div class="board-size"><small>Pole robocze po bazowaniu</small><b id="usable-size">${fmt(b.w)} × ${fmt(b.h)} mm</b><small>Rzaz wliczany między elementami.</small></div></div><label class="grain-option"><input id="grain" type="checkbox"> Zachowaj kierunek słojów</label><small class="grain-help">Wzdłuż wymiaru wpisanego jako długość.</small><section class="lc-strategy"><div><small>Optymalizacja</small><br><b>Krótsza droga cięcia</b></div><details><summary>Profil piły</summary><p>Wskaż fragment, który zostaje na pile po podziale. Kierunki względem rysunku płyty, nie ruchu piły.</p><label>Cięcie pionowe — zostaje<select id="retained-v"><option value="far">Prawy fragment</option><option value="near">Lewy fragment</option></select></label><label>Cięcie poziome — zostaje<select id="retained-h"><option value="far">Dolny fragment</option><option value="near">Górny fragment</option></select></label><small>Szacowanie ponownych załadunków po bazowaniu. Nie jest instrukcją obsługi maszyny.</small></details></section>`;
const grain=$('grain');grain.checked=materialGrain(g)!=='any';grain.indeterminate=g.rows.some(p=>p.grain!==materialGrain(g));grain.onchange=()=>{checkpoint();g.grain=grain.checked?'length':'any';g.rows.forEach(p=>p.grain=g.grain);render()};
if(g.m==='osb'){const l=document.createElement('label');l.textContent='Grubość OSB (opcjonalnie) ';const sel=document.createElement('select');sel.append(new Option('Nie określono',''),...[9,11,12,17,18,22].map(n=>new Option(n+' mm',n)));sel.value=g.thickness||'';sel.onchange=()=>{checkpoint();g.thickness=+sel.value||undefined;render()};const buttons=document.createElement('div');buttons.className='thickness-buttons';for(const n of [9,11,12,17,18,22]){const btn=document.createElement('button');btn.type='button';btn.textContent=n+' mm';btn.setAttribute('aria-pressed',String(g.thickness===n));btn.onclick=()=>{checkpoint();g.thickness=g.thickness===n?undefined:n;render()};buttons.append(btn)}l.append(buttons);$('settings').querySelector('.material-buttons').after(l)}document.querySelectorAll('[data-material]').forEach(b=>b.onclick=()=>{if(g.m===b.dataset.material)return;checkpoint();if(g.m==='furniture'&&b.dataset.material!=='furniture'&&g.rows.some(p=>p.edges.some(Boolean))&&!confirm('Zmiana materiału usunie okleiny. Kontynuować?'))return;g.grain=undefined;g.m=b.dataset.material;delete g.thickness;delete g.stockW;delete g.stockH;delete g.trim;delete g.maxSheets;g.color=materials[g.m].colors[0];g.rows.forEach(p=>{p.grain=materialGrain(g);if(g.m!=='furniture'){p.edges=[false,false,false,false];p.edgeInput=''}});render()});document.querySelectorAll('[data-color]').forEach(b=>b.onclick=()=>{if(g.color===b.dataset.color)return;checkpoint();g.grain=undefined;g.color=b.dataset.color;g.rows.forEach(p=>p.grain=materialGrain(g));render()});$('stock-limit').onchange=e=>{const n=e.target.valueAsNumber;if(!Number.isInteger(n)||n<0||n>1000){e.target.value=g.maxSheets||0;return}checkpoint();g.maxSheets=n;schedule()};$('technology').value=g.technology||'auto';$('technology').onchange=e=>{checkpoint();g.technology=e.target.value;schedule()};for(const [id,k] of [['stock-w','stockW'],['stock-h','stockH'],['trim','trim']]){$(id).onchange=e=>{const v=e.target.valueAsNumber;if(!Number.isFinite(v)||v<(k==='trim'?0:1)||v>(k==='trim'?1000:20000)){settings();return}checkpoint();g[k]=v;const b=boardFor(g);$('usable-size').textContent=b.w>0&&b.h>0?fmt(b.w)+' × '+fmt(b.h)+' mm':'Bazowanie przekracza wymiar płyty';schedule()}}for(const [id,key] of [['retained-v','retainedV'],['retained-h','retainedH']]){$(id).value=g[key]||'far';$(id).onchange=e=>{checkpoint();g[key]=e.target.value;schedule()}};$('kerf').oninput=e=>{g.kerf=Math.max(0,Math.min(20,num(e.target.value)||0));schedule()};if($('remove-group'))$('remove-group').onclick=()=>{if(confirm('Usunąć ten materiał i jego formatki?')){state.groups.splice(state.active,1);state.active=Math.max(0,state.active-1);render()}};smartFit(g)}
const key=p=>p.id;
const letters=i=>{let s='';for(i++;i>0;i=Math.floor((i-1)/26))s=String.fromCharCode(65+(i-1)%26)+s;return s};
// Grupuje pozycje materiału według zgodnych parametrów.
function grouped(g){return g.rows.map((p,i)=>({p,q:p.q,i})).filter(v=>valid(v.p))}
const partLetter=(g,p)=>letters(g.rows.findIndex(r=>r.id===p.id));
let past=[],future=[];
// Zapisuje stan na potrzeby cofania zmian.
function checkpoint(){past.push(JSON.stringify(state));if(past.length>60)past.shift();future=[]}
// Cofanie lub ponawianie zmian projektu.
function undo(redo=false){const from=redo?future:past,to=redo?past:future;if(!from.length)return;to.push(JSON.stringify(state));state=JSON.parse(from.pop());render()}
const preset=(p,d,k)=>{const [a,b]=p.l>=p.w?[d,k]:[k,d];return [a>0,b>0,a===2,b===2]};
// Odczytuje tekstowy zapis formatki.
function parseLine(text,g){const m=text.trim().toUpperCase().match(/^(\d+(?:[.,]\d+)?)\s*[X×*]\s*(\d+(?:[.,]\d+)?)(?:\s*[X×*]\s*(\d+))?(?:\s+(BRAK|[12]D(?:[12]K)?|[12]K))?(?:\s+([WPD]))?$/);if(!m)throw Error('Nie rozpoznano: '+text);const p={...row(g),l:num(m[1]),w:num(m[2]),q:Number(m[3]||1)};if(g.m!=='furniture'&&m[4]&&m[4]!=='BRAK')throw Error('Ten materiał nie podlega okleinowaniu: '+text);if(g.m==='furniture'){p.edges=preset(p,Number(m[4]?.match(/([12])D/)?.[1]||0),Number(m[4]?.match(/([12])K/)?.[1]||0));if(m[5])p.grain=({W:'long',P:'short',D:'any'})[m[5]]}if(!valid(p))throw Error('Nieprawidłowe wymiary: '+text);return p}
// Odczytuje zapis okleiny.
function parseEdges(p, text){
  const code=text.toUpperCase().replace(/\s/g,'');
  if (!/^(?:[12]D(?:[12]K)?|[12]K(?:[12]D)?|—|BRAK|)$/.test(code)) return null;
  return preset(p,Number(code.match(/([12])D/)?.[1]||0),Number(code.match(/([12])K/)?.[1]||0));
}
// Sprawdza poprawność pojedynczej formatki.
function rowError(p,g){
  if (!p.l && !p.w && p.q===1 && !p.edgeInput) return '';
  if (!valid(p)) return 'Podaj oba wymiary i liczbę sztuk od 1 do 500.';
  if (g.m==='furniture' && !parseEdges(p,p.edgeInput??edgeCode(p))) return 'Wpisz np. 1D2K. Na każdy wymiar przypadają maksymalnie 2 krawędzie.';
  return '';
}
// Renderuje tabelę formatek.
function rows(){
 const g=current();
 if(!g.rows.length)g.rows.push(row(g));
 $('rows').innerHTML=g.rows.map((p,i)=>`<tr><td><button class="row-id" aria-label="Odhacz ${letters(i)}" aria-pressed="${p.done}">${letters(i)}</button></td>${['l','w','q','edgeInput'].map((k,n)=>`<td><input aria-label="${['Długość','Szerokość','Sztuki','Okleina'][n]} ${letters(i)}" data-field="${k}" ${k==='edgeInput'?(g.m==='furniture'?'placeholder="np. 1D2K"':'disabled'):'inputmode="decimal"'} value="${esc(k==='edgeInput'?(p.edgeInput??(edgeCode(p)==='—'?'':edgeCode(p))):p[k]||'')}"></td>`).join('')}<td>${g.m==='furniture'&&materialGrain(g)!=='any'?`<button class="grain-toggle" title="Zmień kierunek usłojenia">${p.grain==='short'?'↕':p.grain==='any'?'↔↕':'↔'}</button>`:''}<button class="duplicate" title="Powiel formatkę">⧉</button><button class="remove" aria-label="Usuń ${letters(i)}">×</button></td></tr>`).join('');
 [...$('rows').rows].forEach((tr,i)=>{
  const p=g.rows[i];
  tr.querySelector('.row-id').onclick=()=>{checkpoint();p.done=!p.done;render()};
  tr.querySelector('.duplicate').onclick=()=>{checkpoint();g.rows.splice(i+1,0,{...p,id:uid(),edges:[...p.edges],done:false});render();$('rows').rows[i+1].querySelector('input').focus()};const grain=tr.querySelector('.grain-toggle');if(grain)grain.onclick=()=>{checkpoint();p.grain=p.grain==='short'?'any':p.grain==='any'?'long':'short';render()};tr.querySelector('.remove').onclick=()=>{checkpoint();g.rows.splice(i,1);render()};
  for(const input of tr.querySelectorAll('input')){
   const k=input.dataset.field;
   // Prevent native text dragging from moving or inserting values between fields.
   for(const event of ['dragstart','dragenter','dragover','drop']){
    input.addEventListener(event,e=>{e.preventDefault();if(e.dataTransfer&&event==='dragover')e.dataTransfer.dropEffect='none';});
   }
   input.addEventListener('beforeinput',e=>{if(e.inputType==='insertFromDrop'||e.inputType==='deleteByDrag')e.preventDefault();});
   let advanceTimer;
   function nextRow(){
    if(!validateGroup(g))return;
    if(i===g.rows.length-1)addRow();
    else $('rows').rows[i+1].querySelector('input').focus();
   }
   input.onfocus=()=>{input.select();input.dataset.snapshot=''};
   input.oninput=e=>{
    clearTimeout(advanceTimer);
    if(!input.dataset.snapshot){checkpoint();input.dataset.snapshot='1'}
    const oldCode=p.edgeInput??edgeCode(p);
    const wasLong=p.l>=p.w;
    p[k]=k==='edgeInput'?input.value:num(input.value);
    if(g.m==='furniture' && (k==='edgeInput'||wasLong!==(p.l>=p.w))){
      const edges=parseEdges(p,k==='edgeInput'?p.edgeInput:oldCode);
      if(edges)p.edges=edges;
    }
    input.setCustomValidity('');hidePlan();save();countRows();
    if(k==='edgeInput' && valid(p) && !e.isComposing && e.inputType?.startsWith('insert')){
     const code=input.value.trim().toUpperCase();
     if(code && parseEdges(p,code)){
      // A single pair can still be extended, for example 1D to 1D2K.
      if(/^[12][DK]$/.test(code)){
       advanceTimer=setTimeout(()=>{if(document.activeElement===input)nextRow()},900);
      }else nextRow();
     }
    }
   };
   input.onblur=()=>{clearTimeout(advanceTimer);if(k==='edgeInput' && parseEdges(p,input.value)){p.edgeInput=edgeCode(p)==='—'?'':edgeCode(p);input.value=p.edgeInput;save()}};
   input.onkeydown=e=>{if(e.key==='Enter'||(e.key==='Tab'&&!e.shiftKey&&i===g.rows.length-1&&input===Array.from(tr.querySelectorAll('input:enabled')).at(-1)&&valid(p))){
    e.preventDefault();clearTimeout(advanceTimer);nextRow();
   }};
  }
 });countRows();
}
// Aktualizuje licznik formatek.
function countRows(){$('count').textContent=current().rows.filter(valid).reduce((a,p)=>a+p.q,0)+' szt.'}
// Dodaje kolejną pozycję.
function addRow(){const g=current();if(g.rows.length>=1000)return;if(g.rows.at(-1)?.l||g.rows.at(-1)?.w){checkpoint();g.rows.push(row(g))}render();$('rows').lastElementChild.querySelector('input').focus()}
// Sprawdza materiał i jego formatki przed obliczeniami.
function validateGroup(g){
 const i=g.rows.findIndex(p=>rowError(p,g));
 if(i<0)return true;
 if(g!==current()){state.active=state.groups.indexOf(g);render()}
 const p=g.rows[i],el=$('rows').rows[i].querySelector('[data-field="'+(!p.l?'l':!p.w?'w':!valid(p)?'q':'edgeInput')+'"]');
 el.setCustomValidity(rowError(p,g));el.focus();el.reportValidity();return false;
}
// Rysuje pojedynczą formatkę w schemacie.
function partDiagram(o,g,scale,print){
 const w=o.w*scale,h=o.h*scale,letter=partLetter(g,o.p);
 const horizontal=fmt(o.w),vertical=fmt(o.h);
 // Printed workshop drawing: top width, left height, separate part identifier.
 // Keep the screen renderer and optimizer unchanged.
 if(print){
  const n=horizontal.length,m=vertical.length,k=letter.length;
  const pad=Math.min(5,w*.06,h*.06);
  const rotate=w<h*.60 && w<100;
  const f=Math.max(.1,Math.min(24,(w-2*pad)/(n*.72),(h-3*pad)/(rotate?3:2.7),rotate?(h-3*pad)/(m*.72+2):(w-3*pad)/(m*.72+k*.85+1)));
  const top=pad+f*.8, middle=Math.max(top+f*.75,h/2);
  const leftWidth=rotate?f: m*f*.72;
  const letterLeft=pad+leftWidth+pad;
  const available=Math.max(.1,w-letterLeft-pad);
  const centerSize=Math.max(.1,Math.min(30,available/(k*.85),h*.32));
  const cx=Math.max(letterLeft+centerSize*k*.43,w/2);
  const cy=Math.min(h-pad-centerSize*.5,Math.max(middle,h*.57));
  const edges=o.rot?[o.p.edges[3],o.p.edges[0],o.p.edges[1],o.p.edges[2]]:o.p.edges;
  const edgePaths=[`M0 0H${w}`,`M${w} 0V${h}`,`M0 ${h}H${w}`,`M0 0V${h}`];
  const outline='';
  return `<g transform="translate(${o.x*scale} ${o.y*scale})" data-letter="${letter}" data-part="${esc(o.p.id)}" font-family="Arial, Helvetica, sans-serif" fill="#111">
   <title>${letter} · ${horizontal} × ${vertical} mm</title>
   <rect width="${w}" height="${h}" fill="#fff" stroke="#333" stroke-width="${Math.min(.85,g.kerf>0?g.kerf*scale*.28:.85)}"/>${outline}
   <text x="${w/2}" y="${top}" text-anchor="middle" font-size="${f}" font-weight="400">${horizontal}</text>
   ${rotate?`<text transform="translate(${pad+f*.82} ${Math.max((h+top+f*.5)/2,h/2)}) rotate(-90)" text-anchor="middle" font-size="${f}">${vertical}</text>`:`<text x="${pad}" y="${middle}" dominant-baseline="central" text-anchor="start" font-size="${f}">${vertical}</text>`}
   <text x="${cx}" y="${cy}" dominant-baseline="central" text-anchor="middle" fill="#444" font-size="${centerSize}" font-weight="600">${letter}</text>
  </g>`;
 }

 const size=Math.max(2,Math.min(24,w/(horizontal.length*.65+2),h*.30));const verticalSize=Math.max(2,Math.min(24,h/(vertical.length*.65+2),w*.20));
 const centerSize=Math.min(32,w*.44/(letter.length*.65),h*.44);
 const fill=o.p.done?'#BED6F2':'#DCEBFA';const edges=o.rot?[o.p.edges[3],o.p.edges[0],o.p.edges[1],o.p.edges[2]]:o.p.edges;const edgePaths=[`M0 0H${w}`,`M${w} 0V${h}`,`M0 ${h}H${w}`,`M0 0V${h}`];const inset=Math.min(1.7,w*.08,h*.08),edgeStroke=Math.min(2.4,inset*1.5),insidePaths=[`M${inset} ${inset}H${w-inset}`,`M${w-inset} ${inset}V${h-inset}`,`M${inset} ${h-inset}H${w-inset}`,`M${inset} ${inset}V${h-inset}`];const outline=edges.map((v,i)=>v?`<path d="${insidePaths[i]}" stroke="#2364b3" stroke-width="${edgeStroke}"/>`:'').join('');
 return `<g transform="translate(${o.x*scale} ${o.y*scale})" data-letter="${letter}" data-part="${esc(o.p.id)}" text-anchor="middle" fill="#15202b">
  <title>${letter} · ${horizontal} × ${vertical} mm</title>
  <rect width="${w}" height="${h}" fill="${fill}" stroke="#333" stroke-width="${Math.min(.85,g.kerf>0?g.kerf*scale*.28:.85)}"/>${outline}
  <text x="${w/2}" y="${size*1.05}" font-size="${size}">${horizontal}</text>
  ${w<verticalSize*(vertical.length*.65+4)?`<text transform="translate(${verticalSize*1.05} ${h/2}) rotate(-90)" font-size="${verticalSize}">${vertical}</text>`:`<text x="${Math.min(w*.06,7)}" y="${h/2}" dominant-baseline="central" text-anchor="start" font-size="${verticalSize}">${vertical}</text>`}
  <text x="${w/2}" y="${h/2}" dominant-baseline="central" font-size="${centerSize}" font-weight="850">${letter}</text>
 </g>`;
}
let diagramId=0;
// Buduje schemat arkusza; parametr print oddziela wydruk od widoku ekranowego.
function diagram(b,g,print=false){
 const id='hatch'+(++diagramId),scale=1000/b.w,H=b.h*scale,trim=boardFor(g).trim*scale,kerf=g.kerf??3.2,stroke=Math.min(.85,kerf>0?kerf*scale*.28:.85),outerW=1000+2*trim,outerH=H+2*trim;
 let s=`<svg class="board-svg" viewBox="${-3-trim} ${-3-trim} ${outerW+6} ${outerH+6}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Schemat rozkroju z rzeczywistymi odstępami rzazu"><defs><pattern id="${id}" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="10" height="10" fill="#f7f8fa"/><path d="M0 0V10" stroke="#b2bac4" stroke-width="1"/></pattern><pattern id="${id}trim" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><rect width="7" height="7" fill="#d9dde2"/><path d="M0 0V7" stroke="#8a95a1" stroke-width="1.2"/></pattern></defs>`;
 if(trim>0)s+=`<rect x="${-trim}" y="${-trim}" width="${outerW}" height="${outerH}" fill="url(#${id}trim)" stroke="#303943" stroke-width="1"><title>Rezerwa brzegowania: ${fmt(boardFor(g).trim)} mm na krawędź (łącznie z rzazem). Bazowanie góra/lewo, prawa/dolna w trakcie.</title></rect>`;
 if(trim>0)s+=`<rect x="${-trim}" y="${-trim}" width="${outerW}" height="${trim}" fill="#b9c3cf" stroke="#718096" stroke-width=".6"/><rect x="${-trim}" y="0" width="${trim}" height="${H+trim}" fill="#b9c3cf" stroke="#718096" stroke-width=".6"/>`;
 // The unfilled space between exact rectangles is material consumed by kerf, not scrap.
 s+=`<rect width="1000" height="${H}" fill="${print?'#fff':'#fff'}" stroke="#303943" stroke-width="1"/>`;
 for(const r of b.free){const w=r.w*scale,h=r.h*scale,x=r.x*scale,y=r.y*scale;const t=fmt(r.w)+' × '+fmt(r.h),f=Math.min(19,w/(t.length*.59),h*.35);s+=`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${id})" stroke="#75808a" stroke-width="${stroke}"><title>Odpad ${t} mm</title></rect>`;if(f>=10)s+=`<text x="${x+w/2}" y="${y+h/2}" dominant-baseline="middle" text-anchor="middle" font-size="${f}" fill="#53606c" stroke="white" stroke-width="2" paint-order="stroke">${t}</text>`}
 for(const o of b.parts){s+=partDiagram(o,g,scale,print);if(!print&&proGrain&&o.p.grain!=='any'){const w=o.w*scale,h=o.h*scale,x=o.x*scale,y=o.y*scale;if(w>24&&h>30){const ay=y+h*.76,ax=x+w*.2,ex=x+w*.8,d=Math.min(8,w*.08,h*.08);s+=`<path pointer-events="none" d="M${ax} ${ay}H${ex}m-${d} -${d*.6}l${d} ${d*.6}l-${d} ${d*.6}" stroke="#397BDF" stroke-width="1.5" fill="none"/>`}}}
 return s+'</svg>';
}
// Buduje miniaturę arkusza.
function miniDiagram(b){return `<svg class="sheet-mini" viewBox="-3 -3 ${b.w+6} ${b.h+6}" aria-hidden="true"><rect width="${b.w}" height="${b.h}" fill="#e9edf0" stroke="#75808a" stroke-width="5"/>${b.parts.map(o=>`<rect x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}" fill="#DCEBFA" stroke="#58799C" stroke-width="7"/>`).join('')}</svg>`}
const grainNote=g=>g.rows.some(p=>valid(p)&&p.grain!=='any')?'<div class="grain-note">⟶ Kierunek słojów płyty (poziomo)</div>':'';
// Przygotowuje dane i uruchamia obliczenia rozkroju.
function calculate(){return state.groups.map(g=>{try{const r=optimize(g.rows,boardFor(g),g.kerf,'length',g.technology,{vertical:g.retainedV,horizontal:g.retainedH});const incomplete=g.rows.filter(p=>(p.l!==0||p.w!==0)&&!valid(p));if(incomplete.length)r.error=`Niepełne lub nieprawidłowe dane: ${incomplete.length} wierszy.`;else if(g.maxSheets&&r.boards.length>g.maxSheets)r.error=`Potrzeba ${r.boards.length} arkuszy; dostępnych tylko ${g.maxSheets}.`;return r}catch(e){return {boards:[],unplaced:[],total:0,placed:0,error:e.message}}})}
let activeBoard=0;
// Renderuje arkusze i statystyki rozkroju.
function renderBoards(g,p){
 const host=$('boards'),nav=$('sheet-nav-host'),info=$('sheet-info-host'),n=p.boards.length;
 nav.replaceChildren();info.replaceChildren();activeBoard=Math.max(0,Math.min(activeBoard,n-1));$('preview-position').textContent=n?`Płyta ${activeBoard+1} / ${n}`:'Brak płyt';$('preview-prev').disabled=!n||activeBoard===0;$('preview-next').disabled=!n||activeBoard+1>=n;
 if(!n){host.innerHTML='<div class="empty">Brak schematu. Sprawdź dane.</div>';return}
 const b=p.boards[activeBoard],stock=boardFor(g),groups=new Map();
 for(const [i,q] of p.boards.entries()){const sig=JSON.stringify(q.parts.map(o=>[o.p.id,o.x,o.y,o.w,o.h]).sort((a,b)=>a[1]-b[1]||a[2]-b[2]));if(!groups.has(sig))groups.set(sig,[]);groups.get(sig).push(i)}
 const used=b.parts.reduce((n,o)=>n+o.w*o.h,0),leftover=b.free.reduce((n,r)=>n+r.w*r.h,0),pct=fmt(used/(b.w*b.h)*100),grain=g.rows.some(p=>valid(p)&&p.grain!=='any');
 nav.innerHTML=`<h3>Arkusze · ${n}</h3><div class="sheet-list">${[...groups.values()].map(ids=>{const q=p.boards[ids[0]],u=q.parts.reduce((n,o)=>n+o.w*o.h,0);return `<button data-sheet="${ids.includes(activeBoard)?activeBoard:ids[0]}" aria-pressed="${ids.includes(activeBoard)}">${miniDiagram(q)}<span><b>Arkusz ${ids[0]+1}${ids.length>1?' · ×'+ids.length:''}</b><small>${q.parts.length} formatek</small><small>Użycie: ${fmt(u/(q.w*q.h)*100)}%</small></span></button>`}).join('')}</div>`;
 info.innerHTML=`<section class="lc-side-section"><h3>Wybrany arkusz</h3><dl class="lc-values"><dt>Płyta nominalna</dt><dd>${fmt(stock.nominal[0])} × ${fmt(stock.nominal[1])}</dd><dt>Pole robocze</dt><dd>${fmt(b.w)} × ${fmt(b.h)}</dd><dt>Brzegowanie / strona</dt><dd>${fmt(stock.trim)} mm</dd>${stock.trim?`<dt>Bazowanie góra/lewo</dt><dd>${stock.afterInitial.map(fmt).join(" × ")}</dd><dt>Prawa i dolna</dt><dd>W trakcie cięcia</dd>`:""}<dt>Rzaz</dt><dd>${fmt(g.kerf)} mm</dd><dt>Formatki</dt><dd>${b.parts.length}</dd><dt>Wykorzystanie</dt><dd>${pct}%</dd><dt>Odpad użytkowy</dt><dd>${fmt(leftover/1e6)} m²</dd></dl>${grain?`<label class="lc-grain"><input type="checkbox" id="pro-grain" ${proGrain?'checked':''}> Kierunek usłojenia</label>`:''}</section><details class="lc-side-section"><summary>Odpady prostokątne (${b.free.length})</summary><ul>${b.free.slice().sort((a,b)=>b.w*b.h-a.w*a.h).map(r=>`<li>${fmt(r.w)} × ${fmt(r.h)} mm ${r.w>=50&&r.h>=50?`<button data-remnant="${b.free.indexOf(r)}" type="button">Zapisz odpad</button>`:''}</li>`).join('')}</ul></details><details class="lc-side-section"><summary>Technologia cięcia</summary><dl class="lc-values"><dt>Załadunki ponowne (szac.)</dt><dd>${b.handling?.reloads??"—"}</dd><dt>Pow. przekładana</dt><dd>${fmt((b.handling?.reloadArea||0)/1e6)} m²</dd><dt>Przejazdy po bazowaniu (szac.)</dt><dd>${b.handling?.estimatedCuts??b.sequence.length}</dd>${stock.trim?`<dt>Docięcia brzegów (szac.)</dt><dd>${b.handling?.trimCuts??0}</dd>`:""}<dt>Droga piły (szac.)</dt><dd>${fmt((b.handling?.estimatedLength??b.sequence.reduce((n,c)=>n+c.length,0))/1000)} m</dd></dl><ol>${b.sequence.map(c=>`<li>${c.axis==='vertical'?'Pion':'Poziom'} · X ${fmt(c.x)} / Y ${fmt(c.y)} · ${fmt(c.length)} mm</li>`).join('')}</ol><small>Współrzędne geometryczne pola roboczego, bez dodatkowych docięć brzegów. Szacunki uwzględniają etapowe brzegowanie. Nie jest to instrukcja obsługi maszyny.</small></details>`;
 host.innerHTML=`<article class="board lc-plan"><div class="lc-plan-title"><b>Płyta ${activeBoard+1} / ${n}</b><span>${fmt(stock.nominal[0])} × ${fmt(stock.nominal[1])} mm${stock.trim?` · po brzegowaniu ${fmt(b.w)} × ${fmt(b.h)}`:""}</span></div>${diagram(b,g)}<div class="lc-plan-caption"><span><i class="swatch part"></i> Formatka</span><span><i class="swatch waste"></i> Odpad</span><span>Rzaz ${fmt(g.kerf)} mm — jasne szczeliny</span>${stock.trim?`<span><i class="lc-trim-swatch"></i> Bazowanie góra/lewo · rezerwa prawa/dolna ${fmt(stock.trim)} mm</span>`:""}${g.m==='furniture'?'<span>Niebieska krawędź — okleina</span>':''}${grain?'<span>⟶ Usłojenie poziome</span>':''}</div></article>`;
 info.querySelectorAll('[data-remnant]').forEach(e=>e.onclick=()=>saveRemnant(g,b.free[+e.dataset.remnant]));
 nav.querySelectorAll('[data-sheet]').forEach(e=>e.onclick=()=>{activeBoard=+e.dataset.sheet;renderBoards(g,p)});
 const toggle=$('pro-grain');if(toggle)toggle.onchange=()=>{proGrain=toggle.checked;host.querySelector('.board-svg').outerHTML=diagram(b,g)};
}
// Aktualizuje widok wyniku.
function result(){plans=calculate();const g=current(),p=plans[state.active],area=p.boards.reduce((a,b)=>a+b.w*b.h,0),used=p.boards.reduce((a,b)=>a+b.parts.reduce((z,o)=>z+o.w*o.h,0),0);$('count').textContent=p.total+' szt.';$('stats').innerHTML=[['Płyty',p.boards.length],['Formatki',`${p.placed}/${p.total}`],['Cięcia rozliczeniowe',p.total],['Ponowne załadunki (szac.)',p.handling?.reloads??'—'],['Wykorzystanie',area?fmt(used/area*100)+'%':'—']].map(([l,v])=>`<div><small>${l}</small><b>${v}</b></div>`).join('');$('warning').textContent=p.error|| (p.unplaced.length?`Nie umieszczono ${p.unplaced.length} formatek. Sprawdź wymiary, słoje i rzaz.`:'');renderBoards(g,p);$('totals').innerHTML=`<span>Materiały <strong>${state.groups.length}</strong></span><span>Płyty <strong>${plans.reduce((a,p)=>a+p.boards.length,0)}</strong></span><span>Cięcia rozliczeniowe <strong>${plans.reduce((a,p)=>a+p.total,0)}</strong></span><span>Okleina <strong>${fmt(state.groups.reduce((a,g)=>a+g.rows.filter(valid).reduce((s,p)=>s+edgeLength(p)*p.q,0),0)/1000)} mb</strong></span>`}
// Odświeża interfejs na podstawie bieżącego stanu.
function render(){ state.groups.forEach(g=>{if(g.m!=='furniture')g.rows.forEach(p=>{p.edges=[false,false,false,false];p.edgeInput=''})});syncOrder(); $('project').value=state.name;tabs();settings();rows();hidePlan();save()}
// Obsługa obliczeń równych kawałków.
function eq(){try{const n=num($('eq-n').value),r=equalCuts(num($('eq-l').value),n,(new URLSearchParams(location.search).get('mode')==='lite'||(new URLSearchParams(location.search).get('mode')!=='pro'&&window.matchMedia('(max-width: 767px), (max-width: 1000px) and (pointer: coarse)').matches))?3.2:num($('eq-k').value));$('eq-result').innerHTML=`<div class="eq-value"><small>Długość jednego kawałka</small><strong>${fmt(r.piece)} mm</strong></div><div class="eq-strip">${Array.from({length:Math.min(n,30)},()=>'<i></i>').join('')}</div><p>Fizyczne cięcia: <b>${r.cuts}</b> · Strata na rzaz: <b>${fmt(r.loss)} mm</b></p>`;return r}catch{$('eq-result').textContent='Sprawdź dane wejściowe.';return null}}
// Przełącza tryb pracy.
function mode(t){tab=t; $('order-label-tool').hidden=t!=='order-label';$('nav-order-label').classList.toggle('active',t==='order-label');$('layout').hidden=t!=='layout';$('equal').hidden=t!=='equal';$('nav-layout').classList.toggle('active',t==='layout');$('nav-equal').classList.toggle('active',t==='equal');if(t==='equal')eq()}
// Synchronizuje dane zamówienia z formularzem.
function syncOrder(){ $('order-number').value=state.order||'';$('order-receipt').checked=!!state.receipt;$('order-number').disabled=!!state.receipt; }
// Walidacja numeru zamówienia lub kwitu przed wymagającą go operacją.
function requireOrder(){return state.receipt||/^180\d{7}$/.test(state.order||'')}
$('order-number').oninput=e=>{state.order=e.target.value.replace(/\D/g,'').slice(0,10);e.target.value=state.order;save()};
$('order-receipt').onchange=e=>{state.receipt=e.target.checked;syncOrder();save()};
// Tworzy opis zamówienia.
function orderText(){return state.receipt?'KWIT SPRZEDAŻY': 'ZAMÓWIENIE '+esc(state.order||'')}
// Tworzy kod zamówienia.
function orderBarcode(n){const p='212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112'.split(' '),codes=[105,...n.match(/../g).map(Number)];codes.push(codes.reduce((a,c,i)=>a+c*(i||1),0)%103,106);let x=12,rect='';for(const c of codes){[...p[c]].forEach((w,i)=>{if(i%2===0)rect+='<rect x="'+x+'" y="0" width="'+w+'" height="48"/>';x+=Number(w)})}return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+(x+12)+' 48" style="width:160mm;max-width:100%;height:23mm;display:block;margin:2mm auto 3mm" fill="black">'+rect+'</svg>'}
const printHead=(title,sub='')=>`<header class="printhead"><img src="assets/logo.png" alt="LEBERCUT"><b>${esc(sub)}</b></header><h1>${esc(title)}</h1><p style="font-weight:bold">${orderText()}</p>`;
// Buduje tabelę pozycji na wydruku.
function listTable(items){return `<table class="printtable"><thead><tr><th>Nr</th><th>Wymiar (mm)</th><th>Ilość</th><th>Okleina</th><th>✓</th></tr></thead><tbody>${items.map(({p,q,i})=>`<tr><td>${letters(i)}</td><td><b>${fmt(p.l)} × ${fmt(p.w)}</b></td><td>${q}</td><td>${edgeCode(p)}</td><td><i class="checkprint"></i></td></tr>`).join('')}</tbody></table>`}
// Przygotowuje dokument do wydruku.
async function printPages(pages){
 const area=$('print-area');
 area.innerHTML=pages.join('');
 try{
  await Promise.all(Array.from(area.querySelectorAll('img'),img=>img.decode()));
 }catch{
  alert('Nie udało się wczytać logo LEBERCUT. Spróbuj wydrukować ponownie.');
  return;
 }
 window.print();
}
$('print-equal').onclick=()=>{
 const r=eq();
 if(r)printPages([`<article class="paper">${printHead('Cięcie na równe kawałki')}<h2>${fmt(r.piece)} mm / szt.</h2><p>Liczba kawałków: ${esc($('eq-n').value)} · Liczba fizycznych cięć: ${r.cuts}</p></article>`]);
};
// Drukuje zamówienie.
function printOrder(){
 if(!requireOrder())return;
 if(!state.groups.every(validateGroup))return;
 const printPlans=calculate();
 if(printPlans.some(p=>p.error||p.unplaced.length)){
  alert('Nie wszystkie formatki są umieszczone. Popraw dane przed wydrukiem.');
  return;
 }
 if(!printPlans.some(p=>p.boards.length)){
  alert('Dodaj formatki przed wydrukiem zamówienia.');
  return;
 }
 const pages=[];
 state.groups.forEach((g,gi)=>{
  const plan=printPlans[gi];
  for(const [i,board] of plan.boards.entries()){
   const head=printHead(label(g),`PŁYTA ${i+1}/${plan.boards.length} · ${fmt(board.w)} × ${fmt(board.h)} mm`);
   const counts=new Map();
   for(const {p} of board.parts)counts.set(p.id,(counts.get(p.id)||0)+1);
   const items=grouped(g).filter(({p})=>counts.has(p.id)).map(item=>({...item,q:counts.get(item.p.id)}));
   pages.push(`<article class="paper">${head}${diagram(board,g,true)}${grainNote(g)}<p class="printnote">Kreskowanie — odpad · Rzaz ${fmt(g.kerf)} mm${boardFor(g).trim?` · Brzegowanie ${fmt(boardFor(g).trim)} mm / strona · góra/lewo na początku, prawa/dolna w trakcie · płyta nominalna ${boardFor(g).nominal.map(fmt).join(" × ")} mm`:""} · Wymiary w mm</p><p>Formatki: ${board.parts.length}</p>${listTable(items.slice(0,8))}</article>`);
   for(let start=8;start<items.length;start+=30){
    pages.push(`<article class="paper">${head}${listTable(items.slice(start,start+30))}</article>`);
   }
  }
 });
 if(pages.length){if(!state.receipt){
 const summary=new Map();printPlans.forEach((p,i)=>{if(!p.boards.length)return;const g=state.groups[i],key=JSON.stringify([g.m,g.color,g.thickness]),a=summary.get(key)||{type:materials[g.m].label+(g.m==='osb'&&g.thickness?' '+g.thickness+' mm':''),color:g.color||'—',boards:0,parts:0};a.boards+=p.boards.length;a.parts+=p.boards.reduce((n,b)=>n+b.parts.length,0);summary.set(key,a)});
 const items=[...summary.values()], totalParts=items.reduce((n,a)=>n+a.parts,0),totalBoards=items.reduce((n,a)=>n+a.boards,0);
 for(let copy=0;copy<labelCopies;copy++)for(let start=0;start<items.length;start+=12){pages.push(`<article class="paper" style="text-align:center;color:black;padding-top:0"><div style="font-size:12pt;font-weight:bold;margin:0">NUMER ZAMÓWIENIA</div><div style="font-size:36pt;line-height:1.05;font-weight:bold">${esc(state.order)}</div>${orderBarcode(state.order)}<p style="font-size:16pt;font-weight:bold;margin:2mm 0 4mm">${labelCopies>1?'ŁĄCZNIE W ZAMÓWIENIU: ':''}${totalParts} FORMATEK · ${totalBoards} PŁYT</p><table class="printtable" style="width:100%;font-size:13pt;text-align:left"><thead><tr><th>Rodzaj płyty</th><th>Kolor / dekor</th><th>Płyty</th><th>Formatki</th></tr></thead><tbody>${items.slice(start,start+12).map(a=>`<tr><td>${esc(a.type)}</td><td>${esc(a.color)}</td><td>${a.boards}</td><td>${a.parts}</td></tr>`).join('')}</tbody></table>${items.length>12?`<p>Strona ${Math.floor(start/12)+1} / ${Math.ceil(items.length/12)}</p>`:''}</article>`)}
 }printPages(pages)}
};
$('project').oninput=e=>{state.name=e.target.value;save()};$('nav-layout').onclick=()=>mode('layout');$('nav-equal').onclick=()=>mode('equal');['eq-l','eq-n','eq-k'].forEach(id=>$(id).oninput=eq);$('new').onclick=()=>{if(confirm('Rozpocząć nowe zamówienie?')){state=fresh();past=[];future=[];activeBoard=0;render();mode('layout');openMaterialPicker(true)}};$('export').onclick=()=>{const u=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download='lebercut-projekt.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};$('import').onchange=async e=>{try{state=normalize(JSON.parse(await e.target.files[0].text()));render()}catch{alert('Nie można wczytać projektu')}e.target.value=''};$('fullscreen').onclick=()=>hidePlan();render();eq();document.addEventListener("keydown",e=>{if((e.ctrlKey||e.metaKey)&&!e.target.matches("input,textarea,select")&&["z","y"].includes(e.key.toLowerCase())){e.preventDefault();undo(e.shiftKey||e.key.toLowerCase()==="y")}});$("undo").onclick=()=>undo();$("redo").onclick=()=>undo(true);document.body.classList.remove("dark");try{localStorage.setItem("lebercut-dark","0")}catch{};

$('add-row').onclick=addRow;
// Otwiera podgląd rozkroju.
function revealPlan(){if(!state.groups.every(validateGroup))return;mergeAll();activeBoard=0;result();const d=$('results');if(!d.open)d.showModal();$('preview-material').replaceChildren(...state.groups.map((g,i)=>{const o=document.createElement('option');o.value=i;o.textContent=label(g);return o}));$('preview-material').value=state.active;d.querySelector('.preview-body').scrollTop=0;};
// Obsługuje dodanie formatek wpisanych tekstowo.
function commandAdd(){
 const g=current();
 try{
  const parts=$('command-parts').value.split(/\n/).filter(t=>t.trim()).map(t=>parseLine(t,g));
  if(!parts.length)throw Error('Wpisz wymiary formatki.');
  if(parts.reduce((n,p)=>n+p.q,0)+g.rows.filter(valid).reduce((n,p)=>n+p.q,0)>1000)throw Error('Limit 1000 formatek na materiał.');
  checkpoint();g.rows=g.rows.filter(p=>p.l||p.w||p.edgeInput||p.q!==1);g.rows.push(...parts);$('command-parts').value='';$('command-error').textContent='';render();
 }catch(e){$('command-error').textContent=e.message}
}
$('command-add').onclick=commandAdd;
$('command-parts').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();commandAdd()}};

const archiveKey='lebercut-orders-v1';
// Odczytuje archiwum z pamięci przeglądarki.
function getArchive(){try{const a=JSON.parse(localStorage.getItem(archiveKey)||'[]');return Array.isArray(a)?a:[]}catch{return []}}
// Zapisuje archiwum.
function putArchive(a){try{localStorage.setItem(archiveKey,JSON.stringify(a));return true}catch{alert('Brak miejsca w pamięci lokalnej. Wyeksportuj projekt do JSON.');return false}}
// Zapisuje zamówienie.
function saveOrder(){if(!state.groups.every(validateGroup))return;const name=state.receipt?'Kwit sprzedaży '+new Date().toLocaleString('pl-PL'):state.order;const a=getArchive(),existing=a.find(x=>x.name===name);if(existing&&!confirm('Nadpisać zlecenie '+name+'?'))return;const next=[{id:existing?.id||uid(),name,at:Date.now(),project:JSON.parse(JSON.stringify(state))},...a.filter(x=>x.id!==existing?.id)];if(putArchive(next))$('saved').textContent='Zapisano zlecenie'};
// Renderuje archiwum.
function archiveRender(){const host=$('archive-list');host.replaceChildren();const q=$('archive-search').value.trim().toLowerCase(),a=getArchive().filter(x=>(x.name+' '+new Date(x.at).toLocaleString('pl-PL')).toLowerCase().includes(q));if(!a.length)host.textContent='Brak zapisanych zleceń.';for(const x of a){const r=document.createElement('div');r.className='order-line';const name=document.createElement('b');name.textContent=x.name;const d=document.createElement('small');d.textContent=new Date(x.at).toLocaleString('pl-PL');const open=document.createElement('button');open.textContent='Otwórz';open.onclick=()=>{if(!confirm('Zastąpić bieżący projekt?'))return;try{state=normalize(x.project);past=[];future=[];activeBoard=0;render();mode('layout');$('archive').close()}catch{alert('Nieprawidłowy zapis')}};const del=document.createElement('button');del.textContent='Usuń';del.onclick=()=>{if(confirm('Usunąć zapisane zlecenie?')&&putArchive(getArchive().filter(y=>y.id!==x.id)))archiveRender()};r.append(name,d,open,del);host.append(r)}}
$('archive-open').onclick=()=>{archiveRender();$('archive').showModal()};$('archive-close').onclick=()=>$('archive').close();
$('csv-import').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>500000)throw Error('Maksymalny rozmiar CSV to 500 KB.');const g=current(),lines=(await file.text()).replace(/^\uFEFF/,'').split(/\r?\n/).filter(t=>t.trim());if(lines[0]&&/^(długość|dlugosc|length)[;,]/i.test(lines[0]))lines.shift();const parts=lines.map((l,i)=>{const cols=l.split(';').map(v=>v.trim().replace(/^"|"$/g,''));if(cols.length<2||cols.length>4)throw Error('Wiersz '+(i+1)+': oczekiwano 2–4 pól rozdzielonych średnikiem.');return parseLine(cols[0]+'x'+cols[1]+'x'+(cols[2]||1)+(cols[3]?' '+cols[3]:''),g)});if(!parts.length)throw Error('Pusty plik.');if(parts.reduce((n,p)=>n+p.q,0)+g.rows.filter(valid).reduce((n,p)=>n+p.q,0)>1000)throw Error('Limit 1000 formatek na materiał.');checkpoint();g.rows=g.rows.filter(p=>p.l||p.w||p.edgeInput||p.q!==1);g.rows.push(...parts);render();$('command-error').textContent='Zaimportowano '+parts.length+' wierszy.'}catch(err){$('command-error').textContent=err.message}finally{e.target.value=''}};
// Obsługa zakończenia planów.
function completePlans(){if(!state.groups.every(validateGroup))return false;if(!plans.length||plans.some(p=>p.error||p.unplaced.length)){alert('Najpierw oblicz kompletny rozkrój.');return false}return true}
$('print-labels').onclick=()=>{if(!completePlans())return;const cards=[];state.groups.forEach((g,gi)=>plans[gi].boards.forEach((b,bi)=>b.parts.forEach(o=>cards.push(`<div class="part-label"><img src="assets/logo.png" alt="LEBERCUT"><strong>${partLetter(g,o.p)} · ${fmt(o.p.l)} × ${fmt(o.p.w)} mm</strong><span>${esc(label(g))} · Płyta ${bi+1}</span><span>Okleina: ${edgeCode(o.p)} · ${esc(state.name)}</span></div>`))));const pages=[];for(let i=0;i<cards.length;i+=18)pages.push('<article class="paper labels-paper"><div class="label-grid">'+cards.slice(i,i+18).join('')+'</div></article>');if(pages.length)printPages(pages)};
$('report-csv').onclick=()=>{if(!completePlans())return;const quote=v=>'"'+String(v??'').replace(/^[=+@-]/,"'$&").replace(/"/g,'""')+'"';const lines=[['Zlecenie','Materiał','Arkusz','Element','Długość mm','Szerokość mm','Okleina','X mm','Y mm','Obrót','Okleina mm']];state.groups.forEach((g,gi)=>plans[gi].boards.forEach((b,bi)=>b.parts.forEach(o=>lines.push([state.name,label(g),bi+1,partLetter(g,o.p),o.p.l,o.p.w,edgeCode(o.p),o.x,o.y,o.rot?'TAK':'NIE',edgeLength(o.p)]))));const blob=new Blob(['\uFEFF'+lines.map(r=>r.map(quote).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='lebercut-raport.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)};

const stockKey='lebercut-remnants-v1';
// Odczytuje zapisane odpady lub materiały.
function getStock(){try{const a=JSON.parse(localStorage.getItem(stockKey)||'[]');return Array.isArray(a)?a.filter(x=>Object.hasOwn(materials,x.m)&&Number.isFinite(x.w)&&Number.isFinite(x.h)&&x.w>0&&x.h>0):[]}catch{return []}}
// Zapisuje stan magazynu.
function putStock(a){try{localStorage.setItem(stockKey,JSON.stringify(a));return true}catch{alert('Nie udało się zapisać magazynu.');return false}}
// Zapisuje pozostały materiał.
function saveRemnant(g,r){if(!r||!confirm('Zapisz fizycznie dostępny odpad '+fmt(r.w)+' × '+fmt(r.h)+' mm? Sprawdź wymiar przed zatwierdzeniem.'))return;const a=getStock(),w=Math.floor((r.w+1e-8)*10)/10,h=Math.floor((r.h+1e-8)*10)/10;if(putStock([{id:uid(),m:g.m,color:g.color,w,h,at:Date.now(),project:state.name},...a]))alert('Zapisano odpad. Przy zużyciu usuń go ręcznie z magazynu.')}
// Renderuje listę materiałów.
function stockRender(){const host=$('stock-list');host.replaceChildren();const a=getStock();if(!a.length)host.textContent='Brak odpadów. Dodaj je z obliczonego rozrysu.';for(const x of a){const r=document.createElement('div');r.className='order-line';const name=document.createElement('b');name.textContent=materials[x.m].label+' · '+fmt(x.w)+' × '+fmt(x.h)+' mm';const note=document.createElement('small');note.textContent=[x.color,x.project,new Date(x.at).toLocaleDateString('pl-PL')].filter(Boolean).join(' · ');const use=document.createElement('button');use.textContent='Użyj';use.onclick=()=>{if(state.groups.length>=30){alert('Limit 30 materiałów.');return}if(!confirm('Dodaj odpad jako osobny materiał z limitem jednego arkusza?'))return;checkpoint();const g=group(x.m,x.color);g.stockW=x.w;g.stockH=x.h;g.trim=0;g.maxSheets=1;state.groups.push(g);state.active=state.groups.length-1;activeBoard=0;render();mode('layout');$('stock-dialog').close()};const del=document.createElement('button');del.textContent='Usuń / zużyto';del.onclick=()=>{if(confirm('Usunąć ten odpad z magazynu?')&&putStock(getStock().filter(y=>y.id!==x.id)))stockRender()};r.append(name,note,use,del);host.append(r)}}
$('stock-open').onclick=()=>{stockRender();$('stock-dialog').showModal()};$('stock-close').onclick=()=>$('stock-dialog').close();

// Modal preview controls.
$('preview-prev').onclick=()=>{if(activeBoard>0){activeBoard--;renderBoards(current(),plans[state.active])}};
$('preview-next').onclick=()=>{const p=plans[state.active];if(p&&activeBoard+1<p.boards.length){activeBoard++;renderBoards(current(),p)}};
$('preview-material').onchange=e=>{state.active=Number(e.target.value);activeBoard=0;tabs();settings();rows();result();save();};
$('results').addEventListener('keydown',e=>{if(e.altKey||e.ctrlKey||e.metaKey||e.target.matches('input,textarea,select,button,[contenteditable]'))return;if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();$(e.key==='ArrowLeft'?'preview-prev':'preview-next').click();}});
$('results').addEventListener('close',()=>{$('reveal').focus();});


$('nav-order-label').onclick=()=>mode('order-label');
// Obsługa samodzielnej etykiety.
function standaloneLabel(){const n=$('standalone-order').value.trim();if(!/^180\d{7}$/.test(n)){ $('standalone-status').textContent='Wpisz 10 cyfr, zaczynając od 180.';return null} $('standalone-status').textContent='';return '<div style="text-align:center;color:black;background:white;padding:8mm 2mm"><h1 style="font-size:22pt">NUMER ZAMÓWIENIA</h1><div style="font-size:42pt;font-weight:bold">'+n+'</div>'+orderBarcode(n)+'</div>'}
$('standalone-order').oninput=e=>{e.target.value=e.target.value.replace(/\D/g,'').slice(0,10);$('standalone-preview').innerHTML=standaloneLabel()||''};$('standalone-print').onclick=()=>{const h=standaloneLabel();if(h)printPages(['<article class="paper">'+h+'</article>']);else $('standalone-order').focus()};$('standalone-order').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('standalone-print').click()}};

let labelCopies=1,finalAction=null;function finalize(action){finalAction=action;syncOrder();$('label-copies').value=1;$('copies-label').hidden=state.receipt||action!==printOrder;$('final-error').textContent='';$('finalize').showModal();$('order-number').focus()}
$('print').onclick=()=>finalize(printOrder);$('archive-save').onclick=()=>finalize(saveOrder);$('final-cancel').onclick=()=>$('finalize').close();$('order-receipt').addEventListener('change',()=>{$('copies-label').hidden=state.receipt||finalAction!==printOrder});$('final-confirm').onclick=()=>{if(!requireOrder()){$('final-error').textContent='Podaj poprawny numer lub zaznacz kwit sprzedaży.';return}const n=Number($('label-copies').value);if(!state.receipt&&finalAction===printOrder&&(!Number.isInteger(n)||n<1||n>30)){$('final-error').textContent='Wybierz od 1 do 30 etykiet.';return}labelCopies=n||1;$('finalize').close();finalAction?.()};
let replaceFirst=false;function openMaterialPicker(first=false){replaceFirst=first;if(state.groups.length>=30)return alert('Limit 30 materiałów.');$('pick-type').value='furniture';updatePicker();$('material-picker').showModal()}function updatePicker(){const m=$('pick-type').value;$('pick-color').replaceChildren(...materials[m].colors.map(c=>new Option(c||'Naturalna',c)));$('pick-thick-label').hidden=m!=='osb';$('pick-thick').value=''}$('pick-type').onchange=updatePicker;$('pick-cancel').onclick=()=>$('material-picker').close();$('pick-confirm').onclick=()=>{checkpoint();const g=group($('pick-type').value,$('pick-color').value);if(g.m==='osb'&&$('pick-thick').value)g.thickness=+$('pick-thick').value;if(replaceFirst){state.groups=[g];state.active=0}else{const existing=state.groups.findIndex(x=>x.m===g.m&&x.color===g.color&&(x.thickness||0)===(g.thickness||0)&&x.stockW===g.stockW&&x.stockH===g.stockH&&x.trim===g.trim&&x.kerf===g.kerf&&x.criterion===g.criterion&&x.technology===g.technology&&x.retainedV===g.retainedV&&x.retainedH===g.retainedH);if(existing>=0){state.active=existing}else{state.groups.push(g);state.active=state.groups.length-1}}$('material-picker').close();render()};

// Grupuje zgodne pozycje.
function mergeAll(){let changed=false;for(const g of state.groups){const seen=new Map(),out=[];for(const p of g.rows){if(!valid(p)){out.push(p);continue}const k=JSON.stringify([p.l,p.w,p.edges,p.grain,p.done]);const old=seen.get(k);if(old&&old.q+p.q<=1000){old.q+=p.q;changed=true}else{seen.set(k,p);out.push(p)}}g.rows=out}if(changed){rows();tabs();save()}}
$('archive-search').oninput=archiveRender;$('reveal').onclick=()=>{const d=$('optimizing');d.showModal();requestAnimationFrame(()=>requestAnimationFrame(()=>{try{d.close();revealPlan()}catch(e){if(d.open)d.close();alert('Błąd optymalizacji: '+e.message)}}))};

$('reset-floating').onclick=()=>$('reset-confirm').showModal();$('reset-no').onclick=()=>$('reset-confirm').close();$('reset-yes').onclick=()=>{$('reset-confirm').close();state=fresh();past=[];future=[];plans=[];activeBoard=0;render();mode('layout');openMaterialPicker(true)};

const flowLayout=$('layout'),flowReveal=$('reveal').onclick;const workspaceDesktop=matchMedia('(min-width:1001px) and (pointer:fine)');workspaceDesktop.addEventListener('change',()=>flowStep(flowLayout.dataset.flow));function flowStep(step){const changed=flowLayout.dataset.flow!==step;flowLayout.dataset.flow=step;if(changed&&!matchMedia('(prefers-reduced-motion: reduce)').matches){flowLayout.getAnimations().forEach(a=>a.cancel());flowLayout.animate([{opacity:.55,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:280,easing:'cubic-bezier(.22,1,.36,1)'})}$('flow-back').disabled=step==='material';document.querySelectorAll('[data-flow-step]').forEach(b=>b.setAttribute('aria-current',b.dataset.flowStep===step?'step':'false'));$('reveal').textContent=step==='material'&&!workspaceDesktop.matches?'Dalej →':'Pokaż rozkrój'}$('reveal').onclick=()=>{if(!workspaceDesktop.matches&&flowLayout.dataset.flow==='material'){flowStep('parts');$('rows').querySelector('input')?.focus()}else flowReveal()};document.querySelectorAll('[data-flow-step]').forEach(b=>b.onclick=()=>{if(b.dataset.flowStep==='preview'){flowStep('parts');flowReveal()}else flowStep(b.dataset.flowStep)});$('flow-archive').onclick=()=>$('archive-open').click();const flowReset=$('reset-yes').onclick;$('reset-yes').onclick=()=>{flowReset();flowStep('material')};const flowPick=$('pick-confirm').onclick;$('pick-confirm').onclick=()=>{flowPick();flowStep('parts')};flowStep('material');

$('flow-back').onclick=()=>{if(flowLayout.dataset.flow!=='material')flowStep('material')};

const mobileEqualOnly=window.matchMedia('(max-width: 767px), (max-width: 1000px) and (pointer: coarse)');let beforeMobileMode=tab;function syncMobileEqual(){if(new URLSearchParams(location.search).get('mode')==='lite'||(new URLSearchParams(location.search).get('mode')!=='pro'&&mobileEqualOnly.matches)){if(tab!=='equal')beforeMobileMode=tab;document.documentElement.classList.add('mobile-equal-only');if($('results').open)$('results').close();mode('equal')}else if(document.documentElement.classList.contains('mobile-equal-only')){document.documentElement.classList.remove('mobile-equal-only');mode(beforeMobileMode)}}if(mobileEqualOnly.addEventListener)mobileEqualOnly.addEventListener('change',syncMobileEqual);else mobileEqualOnly.addListener(syncMobileEqual);syncMobileEqual();

for(const [id,delta] of [['lite-minus',-1],['lite-plus',1]]){const b=$(id);if(b)b.onclick=()=>{const n=$('eq-n');n.value=Math.max(1,Math.floor(Number(n.value)||1)+delta);eq()}}if($('lite-clear'))$('lite-clear').onclick=()=>{$('eq-l').value='';$('eq-n').value='2';eq();$('eq-l').focus()};
