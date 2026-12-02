(()=>{'use strict';
const $=id=>document.getElementById(id),settings=$('settings'),dialog=$('material-picker');
if(!settings||!dialog)return;
const colors={'Biała':'#eeeef1','Popiel':'#9da5ae','Sonoma':'#c6af8b','Wenge':'#50362b','Craft złoty':'#c99550','Dąb Grandson':'#ae895d','Surowa':'#ab855a','OSB':'#c09a62'};
const wood=new Set(['Sonoma','Wenge','Craft złoty','Dąb Grandson','Surowa']);
const th=[9,11,12,17,18,22];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const swatch=c=>c==='OSB'?'repeating-linear-gradient(24deg,#ad8047 0 4px,#d7b17b 4px 8px,#c69a5e 8px 11px)':wood.has(c)?'repeating-linear-gradient(2deg,transparent 0 3px,#00000014 4px 5px,transparent 6px 11px),'+colors[c]:(colors[c]||'#b9b9b9');
let seq=0,previous={main:'',dialog:''};
function scene(type,color,t,w,h,where){
 const key=[type,color,t,w,h].join('|'),animate=key!==previous[where];previous[where]=key;
 const id='lcs'+(++seq),name=type==='osb'?'OSB':color||'Naturalna',fill=colors[name]||'#b1a28e',edge=t?Math.max(3,Number(t)*.32):4;
 const bw=210,bh=Math.min(130,bw*h/w),x=39,y=168-bh;let texture='';
 if(type==='osb'){for(let i=0;i<115;i++){const a=(i*67%211),b=(i*43%131)/131*bh;texture+='<rect x="'+(x+a)+'" y="'+(y+b)+'" width="'+(5+i*7%15)+'" height="'+(1.3+i%3)+'" rx="1" fill="'+['#775126','#e4c28a','#ac7b45','#f2d3a0'][i%4]+'" opacity=".65" transform="rotate('+(-65+i*29%130)+' '+(x+a)+' '+(y+b)+')"/>';}}
 else if(wood.has(color)){for(let i=0;i<28;i++){const a=y+i*bh/28;texture+='<path d="M'+x+' '+a+' Q'+(x+45)+' '+(a-3+i%5)+' '+(x+98)+' '+(a+2)+' T'+(x+bw)+' '+a+'" stroke="'+(i%4===0?'#ffffff':'#342011')+'" stroke-opacity="'+(i%4===0?'.14':'.20')+'" stroke-width="'+(i%3===0?1.4:.6)+'" fill="none"/>';}}
 const rails=Array.from({length:8},(_,i)=>'<path d="M24 '+(28+i*19)+' H296" stroke="#30455b" stroke-width="2"/>').join('');
 const uprights=Array.from({length:7},(_,i)=>'<path d="M'+(26+i*44)+' 24 V169" stroke="#435a73" stroke-width="3"/>').join('');
 const rollers=Array.from({length:12},(_,i)=>'<rect x="'+(25+i*23)+'" y="169" width="17" height="7" rx="3.5" fill="#7890a6"/>').join('');
 const el=document.createElement('div');el.className='lc-material-scene';el.dataset.sceneKey=key;
 el.innerHTML='<div class="lc-scene-top"><b>STRIEBIG / PIONOWA</b><span>WIZUALIZACJA MATERIAŁU</span></div><svg viewBox="0 0 320 198" role="img" aria-label="'+esc(name+(t?' '+t+' mm':'')+' na pionowej pile')+'"><defs><linearGradient id="'+id+'beam"><stop stop-color="#8199ad"/><stop offset=".45" stop-color="#e1e9ee"/><stop offset="1" stop-color="#536d85"/></linearGradient><clipPath id="'+id+'board"><rect x="'+x+'" y="'+y+'" width="'+bw+'" height="'+bh+'"/></clipPath><clipPath id="'+id+'stage"><rect x="14" y="22" width="292" height="160" rx="5"/></clipPath></defs><rect x="15" y="19" width="290" height="162" rx="5" fill="#131f2e" stroke="#57708a" stroke-width="2"/>'+rails+uprights+'<g clip-path="url(#'+id+'stage)"><g class="'+(animate?'lc-board-in':'')+'"><path d="M'+x+' '+(y+bh)+' h'+bw+' l'+edge+' -'+edge+' v'+(-bh)+' l-'+edge+' '+edge+'Z" fill="#886b48" opacity=".8"/><rect x="'+x+'" y="'+y+'" width="'+bw+'" height="'+bh+'" fill="'+fill+'" stroke="#0006" stroke-width=".8"/><g clip-path="url(#'+id+'board)">'+texture+'</g><path d="M'+x+' '+(y+bh)+' H'+(x+bw)+'" stroke="#a57c4d" stroke-width="'+edge+'"/></g></g><path d="M16 19 H304 M16 181 H304" stroke="#93a6b8" stroke-width="5"/><path d="M21 184 V194 M298 184 V194" stroke="#677e95" stroke-width="5"/>'+rollers+'<rect x="264" y="15" width="13" height="169" rx="2" fill="url(#'+id+'beam)" stroke="#374d63"/><rect x="254" y="65" width="34" height="37" rx="5" fill="#1468b9" stroke="#82baff"/><rect x="258" y="69" width="26" height="12" rx="2" fill="#d9e7f2"/><circle cx="271" cy="94" r="4" fill="#f3c64e"/><path d="M269 103 V127" stroke="#9cb1c6" stroke-width="3" stroke-linecap="round"/></svg><div class="lc-scene-info"><div><b>'+esc(name+(t?' · '+t+' mm':''))+'</b><small>'+esc(type==='osb'?'Płyta OSB':type==='hdf'?'Płyta HDF':'Płyta meblowa')+'</small></div><span class="lc-scene-size">'+esc(w+' × '+h+' mm')+'</span></div>';
 return el;
}
function edgeButton(btn,n){if(btn.querySelector('.lc-edge-sample'))return;const i=document.createElement('i');i.className='lc-edge-sample';i.setAttribute('aria-hidden','true');i.style.setProperty('--edge',(n?Math.max(5,n*.83):4)+'px');btn.prepend(i);}
function decorateMain(force=false){
 const m=settings.querySelector('[data-material].selected');if(!m)return;
 const existing=settings.querySelector('.lc-material-scene');if(existing&&!force)return;
 const type=m.dataset.material,sel=settings.querySelector('[data-color][aria-pressed=true]'),thick=settings.querySelector('.thickness-buttons button[aria-pressed=true]'),t=thick?Number(thick.textContent.match(/\d+/)?.[0]):0;
 const w=Number($('stock-w')?.value)||(type==='osb'?2500:2800),h=Number($('stock-h')?.value)||(type==='osb'?1250:2070);
 const preview=scene(type,sel?.dataset.color||'',t,w,h,'main');if(existing)existing.replaceWith(preview);else settings.querySelector('.material-buttons').after(preview);
 for(const b of settings.querySelectorAll('[data-color]'))b.style.setProperty('--lc-swatch',swatch(b.dataset.color));
 for(const b of settings.querySelectorAll('.thickness-buttons button'))edgeButton(b,Number(b.textContent.match(/\d+/)?.[0]));
}
const type=$('pick-type'),color=$('pick-color'),thick=$('pick-thick'),opts=document.createElement('div');opts.className='lc-picker-options';
const cl=color.closest('label'),tl=$('pick-thick-label');cl.classList.add('lc-native-choice');tl.classList.add('lc-native-choice');type.closest('label').after(opts);
function decorateDialog(){
 const m=type.value,old=dialog.querySelector('.lc-material-scene'),t=Number(thick.value)||0,w=m==='osb'?2500:2800,h=m==='osb'?1250:2070,key=[m,color.value,t,w,h].join('|');if(old?.dataset.sceneKey===key&&previous.dialog===key)return;const p=scene(m,color.value,t,w,h,'dialog');
 if(old)old.replaceWith(p);else opts.before(p);
 opts.replaceChildren();const title=document.createElement('small');title.textContent=m==='osb'?'Grubość płyty':'Dekor płyty';opts.append(title);
 const grid=document.createElement('div');grid.className=m==='osb'?'lc-thickness-grid':'lc-decor-grid';opts.append(grid);
 if(m==='osb'){for(const n of [0,...th]){const b=document.createElement('button');b.type='button';b.textContent=n?n+' mm':'Nie określono';b.setAttribute('aria-pressed',String((Number(thick.value)||0)===n));edgeButton(b,n);b.onclick=()=>{thick.value=n?String(n):'';thick.dispatchEvent(new Event('change',{bubbles:true}));decorateDialog();};grid.append(b);}}
 else for(const option of color.options){const b=document.createElement('button'),i=document.createElement('i');b.type='button';b.textContent=option.textContent;b.setAttribute('aria-pressed',String(option.value===color.value));i.setAttribute('aria-hidden','true');b.style.setProperty('--lc-swatch',swatch(option.value));b.prepend(i);b.onclick=()=>{color.value=option.value;color.dispatchEvent(new Event('change',{bubbles:true}));decorateDialog();};grid.append(b);}
}
new MutationObserver(()=>decorateMain()).observe(settings,{childList:true});
settings.addEventListener('change',e=>{if(['stock-w','stock-h'].includes(e.target.id))decorateMain(true);});
new MutationObserver(()=>{if(dialog.open)decorateDialog();}).observe(color,{childList:true});
new MutationObserver(()=>{if(dialog.open){previous.dialog='';decorateDialog();}}).observe(dialog,{attributes:true,attributeFilter:['open']});
type.addEventListener('change',()=>queueMicrotask(()=>{if(dialog.open)decorateDialog();}));
decorateMain();
})();