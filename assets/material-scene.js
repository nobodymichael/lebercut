(()=>{'use strict';
const $=id=>document.getElementById(id),settings=$('settings'),dialog=$('material-picker');
if(!settings||!dialog)return;
const colors={'Biała':'#eeeef1','Popiel':'#9da5ae','Sonoma':'#c6af8b','Wenge':'#50362b','Craft złoty':'#c99550','Dąb Grandson':'#ae895d','Surowa':'#ab855a'};
const wood=new Set(['Sonoma','Wenge','Craft złoty','Dąb Grandson','Surowa']),th=[9,11,12,17,18,22];
function swatch(c){const base=colors[c]||'#b9b9b9';return wood.has(c)?'repeating-linear-gradient(88deg,transparent 0 2px,#00000018 3px 4px,transparent 5px 11px),repeating-linear-gradient(93deg,transparent 0 8px,#ffffff20 9px 10px,transparent 11px 17px),'+base:base;}
function caption(label,value){const d=document.createElement('div'),s=document.createElement('small'),b=document.createElement('b');d.className='lc-rack-caption';s.textContent=label;b.textContent=value;d.append(s,b);return d;}
function edge(b,n){if(b.querySelector('.lc-edge-sample'))return;const i=document.createElement('i');i.className='lc-edge-sample';i.setAttribute('aria-hidden','true');i.style.setProperty('--edge',(n*1.27)+'px');b.prepend(i);}
function clearButton(active,action){const b=document.createElement('button');b.type='button';b.className='lc-clear-thick';b.textContent='Nie określono grubości';b.hidden=!active;b.onclick=action;return b;}
function main(){
 const decor=settings.querySelector('.decor-picker');if(decor&&!decor.classList.contains('lc-sample-rack')){decor.classList.add('lc-sample-rack');const selected=decor.querySelector('[data-color][aria-pressed=true]');decor.prepend(caption('Próbnik dekorów',selected?.dataset.color||'Wybierz dekor'));for(const b of decor.querySelectorAll('[data-color]')){b.style.setProperty('--lc-swatch',swatch(b.dataset.color));b.title=b.dataset.color;}}
 const grid=settings.querySelector('.thickness-buttons');if(grid&&!grid.closest('.lc-osb-rack')){const old=grid.parentElement,active=grid.querySelector('[aria-pressed=true]'),rack=document.createElement('div');rack.className='lc-osb-rack';const val=active?active.textContent.trim():'Nie określono';rack.append(caption('Grubość OSB',val));for(const b of grid.querySelectorAll('button')){edge(b,Number(b.textContent.match(/\d+/)?.[0]));}old.replaceWith(rack);rack.append(grid,clearButton(active,()=>active?.click()));}
}
const type=$('pick-type'),color=$('pick-color'),thick=$('pick-thick'),cl=color.closest('label'),tl=$('pick-thick-label');
if(!type||!color||!thick||!cl||!tl)return;
const rack=document.createElement('div');type.closest('label').after(rack);
let last='';
function renderDialog(force=false){
 const osb=type.value==='osb',n=Number(thick.value)||0,key=[type.value,color.value,n,[...color.options].map(x=>x.value).join('|')].join(':');if(!force&&key===last)return;last=key;
 rack.className=osb?'lc-osb-rack':'lc-sample-rack';rack.replaceChildren();
 const selected=color.options[color.selectedIndex];rack.append(caption(osb?'Grubość OSB':'Próbnik dekorów',osb?(n?n+' mm':'Nie określono'):(selected?.textContent||'Wybierz dekor')));
 const grid=document.createElement('div');grid.className=osb?'lc-thickness-scale':'lc-rack-options';grid.setAttribute('role','group');grid.setAttribute('aria-label',osb?'Grubość OSB':'Dekor płyty');rack.append(grid);
 if(osb){for(const v of th){const b=document.createElement('button');b.type='button';b.textContent=v+' mm';b.setAttribute('aria-pressed',String(n===v));edge(b,v);b.onclick=()=>{thick.value=n===v?'':String(v);thick.dispatchEvent(new Event('change',{bubbles:true}));renderDialog();gridFocus(v);};grid.append(b);}rack.append(clearButton(n,()=>{thick.value='';thick.dispatchEvent(new Event('change',{bubbles:true}));renderDialog();}));}
 else{for(const option of color.options){const b=document.createElement('button'),i=document.createElement('i');b.type='button';b.textContent=option.textContent;b.title=option.textContent;b.setAttribute('aria-pressed',String(option.value===color.value));i.setAttribute('aria-hidden','true');b.style.setProperty('--lc-swatch',swatch(option.value));b.prepend(i);b.onclick=()=>{color.value=option.value;color.dispatchEvent(new Event('change',{bubbles:true}));renderDialog();rack.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});};grid.append(b);}}
 cl.classList.add('lc-native-choice');tl.classList.add('lc-native-choice');
}
function gridFocus(v){[...rack.querySelectorAll('.lc-thickness-scale button')].find(x=>x.textContent.trim()===v+' mm')?.focus({preventScroll:true});}
new MutationObserver(main).observe(settings,{childList:true});
new MutationObserver(()=>{if(dialog.open)renderDialog();}).observe(color,{childList:true});
new MutationObserver(()=>{if(dialog.open)renderDialog(true);}).observe(dialog,{attributes:true,attributeFilter:['open']});
type.addEventListener('change',()=>queueMicrotask(()=>{if(dialog.open)renderDialog();}));
main();if(dialog.open)renderDialog(true);
})();