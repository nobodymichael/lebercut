(()=>{'use strict';
const $=id=>document.getElementById(id),settings=$('settings'),rows=$('rows'),layout=$('layout'),tabs=$('tabs'),count=$('count');
if(!settings||!rows||!layout||!tabs||!count)return;
let techOpen=false;
function refreshFacts(){
 const w=$('stock-w'),h=$('stock-h'),kerf=$('kerf'),facts=settings.querySelector('.lc-material-facts');if(!facts||!w||!h||!kerf)return;
 facts.querySelector('strong').textContent=w.value+' × '+h.value+' mm';facts.querySelector('span').textContent='Rzaz '+kerf.value.replace('.',',')+' mm';
}
function organize(){
 const fields=settings.querySelector('.settings-fields');if(!fields||fields.closest('.lc-tech-settings'))return;
 const deco=fields.querySelector('.decor-picker');if(deco)fields.before(deco);
 const d=document.createElement('details'),s=document.createElement('summary');d.className='lc-tech-settings';s.textContent='Parametry techniczne';d.append(s);d.open=techOpen;d.addEventListener('toggle',()=>{if(d.isConnected)techOpen=d.open;});
 const facts=document.createElement('div');facts.className='lc-material-facts';facts.innerHTML='<strong></strong><span></span>';fields.before(facts,d);d.append(fields);refreshFacts();
}
const entry=layout.querySelector('.entry'),heading=document.createElement('div');heading.className='lc-parts-heading';heading.innerHTML='<strong></strong><span></span>';entry.querySelector('.sectionhead').after(heading);
const hint=document.createElement('p');hint.className='lc-keyhint';hint.textContent='Tab — następne pole · Enter — następna formatka';heading.after(hint);
function refreshHeader(){const sel=tabs.querySelector('.tab.selected');heading.querySelector('strong').textContent=sel?sel.textContent.replace(/ · \d+ szt\.$/,''):'Materiał';heading.querySelector('span').textContent=count.textContent;}
function rowLabels(){for(const tr of rows.rows){for(const [i,t] of [[1,'Długość · mm'],[2,'Szerokość · mm'],[3,'Liczba sztuk'],[4,'Okleina']]){if(tr.cells[i])tr.cells[i].dataset.lcLabel=t;}}}
new MutationObserver(organize).observe(settings,{childList:true});
settings.addEventListener('change',refreshFacts);settings.addEventListener('input',refreshFacts);
new MutationObserver(rowLabels).observe(rows,{childList:true});
new MutationObserver(refreshHeader).observe(tabs,{childList:true});
new MutationObserver(refreshHeader).observe(count,{childList:true,characterData:true,subtree:true});
organize();rowLabels();refreshHeader();
})();