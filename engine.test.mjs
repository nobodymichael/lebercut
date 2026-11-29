import test from 'node:test';import assert from 'node:assert/strict';import {optimize,materials,edgeCode,equalCuts,orientations,estimateHandling,boardDimensions} from './assets/engine.js';
const p=(l,w,q=1,grain='any')=>({l,w,q,grain,edges:[true,true,false,true]});
test('wymiary i rzaz',()=>{assert.equal(materials.hdf.w,2800);assert.equal(materials.hdf.h,2070);assert.equal(materials.furniture.w,2760);assert.equal(equalCuts(2500,5,3.2).cuts,4);assert(Math.abs(equalCuts(2500,5,3.2).piece-497.44)<1e-8)});
test('okleina i słoje',()=>{assert.equal(edgeCode(p(600,400)),'1D2K');assert.equal(edgeCode(p(400,600)),'2D1K');assert.equal(orientations(p(400,600,1,'long'))[0].w,600);assert.equal(orientations(p(600,400,1,'short'))[0].w,400)});
test('wypełnianie wolnych obszarów',()=>{const r=optimize([p(120,105),p(90,60),p(85,40),p(140,55)],{w:280,h:207},3);assert.equal(r.placed,4);assert.equal(r.boards.length,1)});
test('losowe układy: granice, rzaz, brak nakładania i odpad',()=>{let seed=1234;const rand=()=>((seed=(seed*1664525+1013904223)>>>0)/2**32);for(let t=0;t<45;t++){const rows=Array.from({length:12},()=>p(100+Math.floor(rand()*1000),100+Math.floor(rand()*850),1+Math.floor(rand()*4),['any','long','short'][Math.floor(rand()*3)]));const r=optimize(rows,materials.furniture,3.2);assert.equal(r.placed,r.total);for(const b of r.boards){for(const a of b.parts){assert(a.x>=0&&a.y>=0&&a.x+a.w<=b.w+1e-6&&a.y+a.h<=b.h+1e-6);assert(orientations(a.p).some(o=>o.w===a.w&&o.h===a.h))}for(let i=0;i<b.parts.length;i++)for(let j=i+1;j<b.parts.length;j++){const a=b.parts[i],c=b.parts[j];assert(a.x+a.w+3.2<=c.x+1e-6||c.x+c.w+3.2<=a.x+1e-6||a.y+a.h+3.2<=c.y+1e-6||c.y+c.h+3.2<=a.y+1e-6)}for(const a of b.free)for(const c of b.parts)assert(a.x+a.w<=c.x+1e-6||c.x+c.w<=a.x+1e-6||a.y+a.h<=c.y+1e-6||c.y+c.h<=a.y+1e-6)}}});
test('za duże elementy',()=>assert.equal(optimize([p(3000,3000)],materials.hdf).unplaced.length,1));
test('kolejność pełnych cięć i bilans materiału',()=>{for(const rows of [[p(600,400,12),p(800,500,3)],[p(2760,2030)],[p(2760,400,4)],[p(400,600,8,'short')]]){const plan=optimize(rows,materials.furniture,3.2);for(const b of plan.boards){let rects=[{x:0,y:0,w:b.w,h:b.h}];for(const c of b.sequence){const v=c.axis==='vertical';const i=rects.findIndex(r=>v?Math.abs(r.y-c.y)<1e-6&&Math.abs(r.h-c.length)<1e-6&&c.x>r.x&&c.x+3.2<=r.x+r.w+1e-6:Math.abs(r.x-c.x)<1e-6&&Math.abs(r.w-c.length)<1e-6&&c.y>r.y&&c.y+3.2<=r.y+r.h+1e-6);assert(i>=0,'cięcie musi przechodzić przez cały aktualny fragment');const r=rects.splice(i,1)[0];const a=v?{...r,w:c.x-r.x}:{...r,h:c.y-r.y};const d=v?{...r,x:c.x+3.2,w:r.x+r.w-c.x-3.2}:{...r,y:c.y+3.2,h:r.y+r.h-c.y-3.2};rects.push(a);if(d.w>1e-6&&d.h>1e-6)rects.push(d)}assert.equal(b.cuts,b.sequence.length);for(const o of b.parts)assert(rects.some(r=>['x','y','w','h'].every(k=>Math.abs(r[k]-o[k])<1e-6)));}}});

test('technologie cięcia i niestandardowy arkusz',()=>{
 for(const technology of ['auto','guillotine','horizontal','vertical']){
  const r=optimize([p(720,510,9,'length'),p(410,180,4),p(230,150,3)],{w:2760,h:2030},3.2,'waste',technology);
  assert.equal(r.placed,r.total);
  for(const b of r.boards){
   let rects=[{x:0,y:0,w:b.w,h:b.h}];
   for(const c of b.sequence){
    const v=c.axis==='vertical';const i=rects.findIndex(r=>v?Math.abs(r.y-c.y)<1e-6&&Math.abs(r.h-c.length)<1e-6&&c.x>r.x&&c.x+3.2<=r.x+r.w+1e-6:Math.abs(r.x-c.x)<1e-6&&Math.abs(r.w-c.length)<1e-6&&c.y>r.y&&c.y+3.2<=r.y+r.h+1e-6);
    assert(i>=0,'cięcie musi przechodzić przez cały aktualny fragment');
    const r=rects.splice(i,1)[0],a=v?{...r,w:c.x-r.x}:{...r,h:c.y-r.y},d=v?{...r,x:c.x+3.2,w:r.x+r.w-c.x-3.2}:{...r,y:c.y+3.2,h:r.y+r.h-c.y-3.2};
    rects.push(a);if(d.w>1e-6&&d.h>1e-6)rects.push(d);
   }
   for(const o of b.parts){assert(rects.some(r=>['x','y','w','h'].every(k=>Math.abs(r[k]-o[k])<1e-6)));assert(orientations(o.p).some(a=>a.w===o.w&&a.h===o.h))}
  }
 }
});
test('odrzuć pole robocze o niedodatnim wymiarze',()=>{let thrown=false;try{optimize([p(100,100)],{w:-1,h:500})}catch{thrown=true}assert(thrown)});
test('pięć kryteriów i deterministyczny wynik',()=>{const rows=[p(380,200,7),p(250,510,3,'length'),p(170,170,10)];for(const k of ['cuts','length','scrap','patterns','waste']){const a=optimize(rows,{w:950,h:700},3.2,k);const b=optimize(rows,{w:950,h:700},3.2,k);assert.equal(a.placed,a.total);assert.equal(JSON.stringify(a),JSON.stringify(b))}});

test('powtarzalne formatki: bloki, rzaz, przejazdy i zgodność identyfikatorów',()=>{
 const rows=[{...p(1500,223,4,'length'),id:'B'},{...p(1599,123,1,'length'),id:'A'},{...p(600,402,2,'length'),id:'D'}];
 for(const criterion of ['cuts','length','scrap','patterns','waste']){
 const plan=optimize(rows,materials.furniture,3.2,criterion,'auto');assert.equal(plan.placed,7);assert.equal(plan.boards.length,1);
 if(criterion==='cuts')assert(plan.boards[0].cuts<=10);
 for(const b of plan.boards){
  const rects=[{x:0,y:0,w:b.w,h:b.h}];
  for(const c of b.sequence){const v=c.axis==='vertical';const i=rects.findIndex(r=>v?Math.abs(r.y-c.y)<1e-6&&Math.abs(r.h-c.length)<1e-6&&c.x>r.x&&c.x+3.2<=r.x+r.w+1e-6:Math.abs(r.x-c.x)<1e-6&&Math.abs(r.w-c.length)<1e-6&&c.y>r.y&&c.y+3.2<=r.y+r.h+1e-6);assert(i>=0,'niepełny przejazd');const r=rects.splice(i,1)[0],a=v?{...r,w:c.x-r.x}:{...r,h:c.y-r.y},d=v?{...r,x:c.x+3.2,w:r.x+r.w-c.x-3.2}:{...r,y:c.y+3.2,h:r.y+r.h-c.y-3.2};rects.push(a);if(d.w>1e-6&&d.h>1e-6)rects.push(d)}
  assert.equal(b.cuts,b.sequence.length);
  for(const o of b.parts){assert(rows.includes(o.p));assert(orientations(o.p).some(a=>a.w===o.w&&a.h===o.h));assert(rects.some(r=>['x','y','w','h'].every(k=>Math.abs(r[k]-o[k])<1e-6)))}
  const area=b.parts.reduce((n,o)=>n+o.w*o.h,0)+b.free.reduce((n,o)=>n+o.w*o.h,0)+b.sequence.reduce((n,c)=>n+c.length*3.2,0);
  assert(Math.abs(area-b.w*b.h)<1e-4);
 }
 }
});

test('WORKSHOP: fragment odłożony do docięcia liczy się jako załadunek',()=>{
 const b={w:100,h:100,sequence:[{axis:'vertical',x:40,y:0,length:100},{axis:'horizontal',x:0,y:30,length:40}]};
 assert.equal(estimateHandling(b,0).reloads,1);
 assert.equal(estimateHandling(b,0).reloadArea,4000);
 assert.equal(estimateHandling(b,0,{vertical:'near'}).reloads,0);
});
test('WORKSHOP: dwa rozgałęzienia wymagające dalszych cięć',()=>{
 const b={w:100,h:100,sequence:[{axis:'vertical',x:40,y:0,length:100},{axis:'horizontal',x:0,y:30,length:40},{axis:'horizontal',x:40,y:50,length:60}]};
 assert.equal(estimateHandling(b,0).reloads,1);
 assert.equal(estimateHandling(b,0,{vertical:'near'}).reloadArea,6000);
});
test('WORKSHOP: bez ponownego załadunku przy gotowych pasach',()=>{
 const b={w:100,h:100,sequence:[{axis:'vertical',x:40,y:0,length:100},{axis:'vertical',x:70,y:0,length:100}]};
 assert.equal(estimateHandling(b,0).reloads,0);
});
test('WORKSHOP: rzaz do krawędzi bez drugiego fragmentu',()=>{
 const b={w:100,h:100,sequence:[{axis:'vertical',x:96.8,y:0,length:100},{axis:'horizontal',x:0,y:30,length:96.8}]};
 assert.equal(estimateHandling(b,3.2).reloads,0);
});
test('WORKSHOP: zamówienie OSB z PDF, zachowana liczba płyt, mniej przekładań',()=>{
 const rows=[p(720,560,2),p(564,560,2),p(564,540,3),p(716,396,4),p(1200,600),p(1200,100,4)];
 const base=optimize(rows,materials.osb,3.2,'cuts');
 const w=optimize(rows,materials.osb,3.2,'workshop');
 assert.equal(w.placed,16);assert.equal(w.boards.length,2);
 assert(w.handling.reloads<=base.handling.reloads);
});
test('WORKSHOP: pełne przejazdy, bilans i słoje dla czterech profili piły',()=>{
 let seed=25;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
 const eq=(a,b)=>['x','y','w','h'].every(k=>Math.abs(a[k]-b[k])<1e-6);
 for(let t=0;t<20;t++){
 const rows=Array.from({length:7},()=>p(100+Math.floor(rand()*1000),100+Math.floor(rand()*850),1+Math.floor(rand()*3),['any','long','short','length'][Math.floor(rand()*4)]));
 const profile={vertical:t%2?'near':'far',horizontal:t%4<2?'near':'far'};
 const base=optimize(rows,materials.furniture,3.2,'cuts','auto',profile);
 const w=optimize(rows,materials.furniture,3.2,'workshop','auto',profile);
 assert.equal(w.placed,w.total);assert(w.boards.length<=base.boards.length);if(w.boards.length===base.boards.length)assert(w.handling.reloads<=base.handling.reloads);
 for(const b of w.boards){
 let rects=[{x:0,y:0,w:b.w,h:b.h}];
 for(const c of b.sequence){const v=c.axis==='vertical';const i=rects.findIndex(r=>v?Math.abs(r.y-c.y)<1e-6&&Math.abs(r.h-c.length)<1e-6&&c.x>r.x&&c.x+3.2<=r.x+r.w+1e-6:Math.abs(r.x-c.x)<1e-6&&Math.abs(r.w-c.length)<1e-6&&c.y>r.y&&c.y+3.2<=r.y+r.h+1e-6);assert(i>=0,'niepełny przejazd');const r=rects.splice(i,1)[0],a=v?{...r,w:c.x-r.x}:{...r,h:c.y-r.y},d=v?{...r,x:c.x+3.2,w:r.x+r.w-c.x-3.2}:{...r,y:c.y+3.2,h:r.y+r.h-c.y-3.2};rects.push(a);if(d.w>1e-6&&d.h>1e-6)rects.push(d)}
 assert.equal(b.parts.length+b.free.length,rects.length);
 for(const o of b.parts){assert(rows.includes(o.p));assert(orientations(o.p).some(a=>a.w===o.w&&a.h===o.h));assert(rects.some(r=>eq(r,o)))}
 for(const o of b.free)assert(rects.some(r=>eq(r,o)));
 assert.equal(estimateHandling(b,3.2,profile).reloads,b.handling.reloads);
 const area=b.parts.reduce((n,o)=>n+o.w*o.h,0)+b.free.reduce((n,o)=>n+o.w*o.h,0)+b.sequence.reduce((n,c)=>n+c.length*3.2,0);
 assert(Math.abs(area-b.w*b.h)<1e-4);
 }
 }
});

test('brzegowanie i rzaz: nominał, pole robocze i rzeczywista szczelina',()=>{
 const f=boardDimensions({m:'furniture'}),o=boardDimensions({m:'osb'}),h=boardDimensions({m:'hdf'});
 assert.equal(f.w,2760);assert.equal(f.h,2030);assert.equal(f.trim,20);assert.equal(f.nominal[0],2800);assert.equal(f.nominal[1],2070);
 assert.equal(o.w,2500);assert.equal(o.h,1250);assert.equal(o.trim,0);assert.equal(h.trim,0);
 const b={w:203.2,h:100};const plan=optimize([p(100,100,2,'length')],b,3.2,'workshop');
 assert.equal(plan.boards.length,1);assert.equal(plan.placed,2);
 const items=plan.boards[0].parts.slice().sort((a,b)=>a.x-b.x);
 assert(Math.abs(items[1].x-items[0].x-items[0].w-3.2)<1e-6);
 assert.equal(optimize([p(100,100,2,'length')],{w:203,h:100},3.2,'workshop').boards.length,2);
});

test('bazowanie góra/lewo: dwa pozostałe brzegi wymagają docięcia pełnej formatki',()=>{
 const stock=boardDimensions({m:'furniture'});assert.equal(stock.afterInitial[0],2780);assert.equal(stock.afterInitial[1],2050);
 const b={w:100,h:100,trim:20},rows=[p(100,100,1,'length')];
 const far=optimize(rows,b,3.2,'workshop','auto',{vertical:'far',horizontal:'far'});
 const near=optimize(rows,b,3.2,'workshop','auto',{vertical:'near',horizontal:'near'});
 assert.equal(far.placed,1);assert.equal(far.handling.trimCuts,2);assert.equal(far.handling.reloads,1);
 assert.equal(near.handling.reloads,0);assert.equal(near.handling.estimatedCuts,2);
});
test('bazowanie góra/lewo: odpad pochłania rezerwę prawej i dolnej krawędzi',()=>{
 const rows=[p(40,40,1,'length')],stock={w:100,h:100,trim:20};
 const plan=optimize(rows,stock,3.2,'cuts');assert.equal(plan.placed,1);assert.equal(plan.handling.trimCuts,0);
});
test('WORKSHOP z etapowym brzegowaniem zachowuje geometrię i wynik modelu',()=>{
 const rows=[p(1599,123,1,'length'),p(1500,223,4,'length'),p(200,233,1,'length'),p(600,402,1,'length')],stock=boardDimensions({m:'furniture'});
 for(const profile of [{vertical:'far',horizontal:'far'},{vertical:'near',horizontal:'far'},{vertical:'far',horizontal:'near'},{vertical:'near',horizontal:'near'}]){
 const a=optimize(rows,stock,3.2,'workshop','auto',profile),b=optimize(rows,stock,3.2,'cuts','auto',profile);
 assert.equal(a.placed,7);assert.equal(a.boards.length,1);assert(a.handling.reloads<=b.handling.reloads);
 for(const board of a.boards){const check=estimateHandling(board,3.2,{...profile,deferredTrim:stock.trim});assert.equal(check.reloads,board.handling.reloads);assert.equal(check.trimCuts,board.handling.trimCuts);assert(Math.abs(check.reloadArea-board.handling.reloadArea)<1e-5);for(const o of board.parts){assert(o.x>=0&&o.y>=0&&o.x+o.w<=stock.w+1e-6&&o.y+o.h<=stock.h+1e-6);assert(orientations(o.p).some(v=>v.w===o.w&&v.h===o.h))}}
 }
});
