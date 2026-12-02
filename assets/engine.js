/* Silnik obliczeń rozkroju. Jednostki: milimetry. Funkcje nie wymagają DOM; testy: engine.test.mjs. */
export const materials={furniture:{label:'Płyta meblowa',w:2760,h:2030,nominal:[2800,2070],colors:['Biała','Sonoma','Wenge','Popiel','Craft złoty','Dąb Grandson']},osb:{label:'OSB',w:2500,h:1250,nominal:[2500,1250],colors:['']},hdf:{label:'HDF',w:2800,h:2070,nominal:[2800,2070],colors:['Surowa','Biała']}};
// trim is the total strip removed at each edge, including the trim cut's kerf.
// Wyznacza nominalny format, wymiary po bazowaniu oraz gwarantowane pole robocze po brzegowaniu.
export function boardDimensions(g){const m=materials[g.m],w=g.stockW??m.nominal[0],h=g.stockH??m.nominal[1],trim=g.trim??(g.m==='furniture'?20:0);return {w:w-2*trim,h:h-2*trim,nominal:[w,h],afterInitial:[w-trim,h-trim],trim}}
export const grainDefault=(m,c)=>m==='furniture'&&!['Biała','Popiel'].includes(c)?'long':'any';
export const edgeCode=p=>{const horizontal=Number(!!p.edges[0])+Number(!!p.edges[2]),vertical=Number(!!p.edges[1])+Number(!!p.edges[3]);const [d,k]=p.l>=p.w?[horizontal,vertical]:[vertical,horizontal];return (d?d+'D':'')+(k?k+'K':'')||'—'};
export const edgeLength=p=>p.l*(Number(!!p.edges[0])+Number(!!p.edges[2]))+p.w*(Number(!!p.edges[1])+Number(!!p.edges[3]));
export const orientations=p=>{const a={w:p.l,h:p.w,rot:false},b={w:p.w,h:p.l,rot:true};if(p.grain==='length')return [a];if(p.grain==='any')return p.l===p.w?[a]:[a,b];if(p.grain==='long')return [p.l>=p.w?a:b];return [p.l>=p.w?b:a]};
const eps=1e-7;
// Dzieli wolny prostokąt pełnymi cięciami; uwzględnia szerokość rzazu i odrzuca zbyt wąskie resztki.
function split(r,o,k,axis){const dx=r.w-o.w,dy=r.h-o.h; if(dx < -eps||dy < -eps)return null; // a remaining strip narrower than the kerf cannot be isolated with an in-board cut
 if((dx>eps&&dx<k-eps)||(dy>eps&&dy<k-eps))return null;
 const rw=Math.max(0,dx-k),rh=Math.max(0,dy-k), x=r.x,y=r.y; const rest=axis===0?[{x:x+o.w+k,y,w:rw,h:r.h},{x,y:y+o.h+k,w:o.w,h:rh}]:[{x,y:y+o.h+k,w:r.w,h:rh},{x:x+o.w+k,y,w:rw,h:o.h}];return rest.filter(q=>q.w>eps&&q.h>eps)}
// Szuka dopuszczalnej pozycji formatki w wolnych prostokątach dla danego wariantu heurystyki.
function candidate(b,p,k,mode){let best=null;for(let i=0;i<b.free.length;i++){const r=b.free[i];for(const o of orientations(p))for(const axis of [0,1]){const rest=split(r,o,k,axis);if(!rest)continue;const leftover=r.w*r.h-o.w*o.h, short=Math.min(r.w-o.w,r.h-o.h),long=Math.max(r.w-o.w,r.h-o.h),largest=Math.max(0,...rest.map(q=>q.w*q.h));const cuts=Number(r.w-o.w>eps)+Number(r.h-o.h>eps);const s=mode===5?[-largest,leftover,cuts]:mode===4?[(axis===0?r.h+o.w:r.w+o.h),leftover,-largest]:mode===3?[cuts,leftover,-largest]:mode===0?[leftover,short,-largest]:mode===1?[short,long,-largest]:[long,leftover,-largest];if(!best||compare(s,best.s)<0)best={i,r,o,rest,s,axis,cuts}}}return best}
// Porównuje wyniki kandydatów według ich metryk.
function compare(a,b){for(let i=0;i<a.length;i++){if(Math.abs(a[i]-b[i])>eps)return a[i]-b[i]}return 0}
// Buduje plan pojedynczymi formatkami w wybranym porządku.
function run(parts,board,k,mode){const boards=[],unplaced=[];for(const p of parts){let b,c;for(const q of boards){const v=candidate(q,p,k,mode);if(v&&(!c||compare(v.s,c.s)<0)){b=q;c=v}}if(!c){b={w:board.w,h:board.h,free:[{x:0,y:0,w:board.w,h:board.h}],parts:[],cuts:0,sequence:[]};c=candidate(b,p,k,mode);if(!c){unplaced.push(p);continue}boards.push(b)}const {r,o,axis}=c; const vertical={axis:"vertical",x:r.x+o.w,y:r.y,length:axis===0?r.h:o.h};const horizontal={axis:"horizontal",x:r.x,y:r.y+o.h,length:axis===0?o.w:r.w};const steps=axis===0?[vertical,horizontal]:[horizontal,vertical];for(const step of steps){if(step.axis==="vertical"?r.w-o.w>eps:r.h-o.h>eps)b.sequence.push(step)}b.cuts+=c.cuts;b.free.splice(c.i,1,...c.rest);b.parts.push({...c.o,x:c.r.x,y:c.r.y,p,axis:c.axis});}return {boards,unplaced}}

/* Two-stage guillotine: cut full-width strips first, then crosscut each strip.
   The same implementation is transposed for vertical strips. */
// Buduje alternatywny plan pasami, również z zamianą osi.
function stripRun(parts,board,k,transpose=false,mode=0){
 const W=transpose?board.h:board.w,H=transpose?board.w:board.h,boards=[],unplaced=[];
 const fit=(remaining,need)=>remaining>=need-eps&&(remaining-need<=eps||remaining-need>=k-eps);
 const rect=(x,y,w,h)=>transpose?{x:y,y:x,w:h,h:w}:{x,y,w,h};
 function addCut(b,axis,x,y,length){b.sequence.push(transpose?{axis:axis==='horizontal'?'vertical':'horizontal',x:y,y:x,length}:{axis,x,y,length});b.cuts++}
 const options=p=>orientations(p).map(o=>({o,u:transpose?o.h:o.w,v:transpose?o.w:o.h}));
 function find(p){let best;for(const b of boards)for(const o of options(p)){
   for(const st of b.strips){if(Math.abs(st.h-o.v)>eps||!fit(W-st.x,o.u))continue;const score=[0,W-st.x-o.u,0];if(!best||compare(score,best.score)<0)best={b,st,o,score}}
   if(fit(W,o.u)&&fit(H-b.y,o.v)){const score=[1,mode===0?H-b.y-o.v:W-o.u,mode===0?W-o.u:H-b.y-o.v];if(!best||compare(score,best.score)<0)best={b,st:null,o,score}}
 }return best}
 for(const p of parts){let c=find(p);if(!c){const os=options(p).filter(o=>fit(W,o.u)&&fit(H,o.v)).sort((a,b)=>mode===0?b.v-a.v:b.u-a.u);if(!os.length){unplaced.push(p);continue}const b={w:board.w,h:board.h,parts:[],sequence:[],cuts:0,free:[],strips:[],y:0};boards.push(b);c={b,st:null,o:os[0]}}
  const {b,o}=c;let st=c.st;
  if(!st){st={x:0,y:b.y,h:o.v};b.strips.push(st);if(H-b.y-o.v>eps){addCut(b,'horizontal',0,b.y+o.v,W);b.y+=o.v+k}else b.y=H}
  const x=st.x,y=st.y;
  if(W-x-o.u>eps){addCut(b,'vertical',x+o.u,y,st.h);st.x+=o.u+k}else st.x=W;
  b.parts.push({...o.o,...rect(x,y,o.u,o.v),p,axis:transpose?0:1});
 }
 for(const b of boards){b.free=b.strips.filter(st=>W-st.x>eps).map(st=>rect(st.x,st.y,W-st.x,st.h));if(H-b.y>eps)b.free.push(rect(0,b.y,W,H-b.y));delete b.strips;delete b.y}
 return {boards,unplaced};
}

// Group identical dimensions and grain into guillotine-cuttable blocks.
// Próbuje grupować identyczne formatki w bloki.
function blockParts(parts,board,k,variant){
 const groups=new Map();
 for(const p of parts){const key=JSON.stringify([p.l,p.w,p.grain]);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(p)}
 const result=[];
 for(const items of groups.values()){
  let pos=0;
  while(pos<items.length){
   const remaining=items.length-pos;let best=null;
   for(const o of orientations(items[pos])) {
    const maxX=Math.min(remaining,Math.floor((board.w+k+eps)/(o.w+k))),maxY=Math.min(remaining,Math.floor((board.h+k+eps)/(o.h+k)));
    for(let nx=1;nx<=maxX;nx++){
     let nyMax=Math.min(maxY,Math.floor(remaining/nx));
     for(const ny of new Set([1,nyMax,Math.max(1,nyMax-1)])){
      if(ny<1||ny>nyMax||nx*ny<2)continue;
      if(variant===0&&nx!==1||variant===1&&ny!==1)continue;
      const w=nx*o.w+(nx-1)*k,h=ny*o.h+(ny-1)*k,count=nx*ny;
      const score=variant===3?[-count,Math.abs(w/h-board.w/board.h),-Math.min(w,h)]:[-count,-Math.max(w,h),Math.abs(w-h)];
      if(!best||compare(score,best.score)<0)best={o,nx,ny,w,h,count,score};
     }
    }
   }
   if(!best){result.push(items[pos++]);continue}
   result.push({l:best.w,w:best.h,q:1,grain:'length',block:{...best,items:items.slice(pos,pos+best.count)}});pos+=best.count;
  }
 }
 return result;
}
// Rozwija bloki na pojedyncze formatki, zachowując pozycje i rzaz.
function expandBlocks(plan,k,verticalFirst){
 const unplaced=plan.unplaced.flatMap(p=>p.block?p.block.items:[p]);
 for(const b of plan.boards){
  const next=[];
  // Original sequence isolates all the blocks. Now cut each isolated block.
  for(const entry of b.parts){
   const block=entry.p.block;if(!block){next.push(entry);continue}
   const {o,nx,ny,items}=block,{x,y,w,h}=entry;
   const add=(axis,x,y,length)=>b.sequence.push({axis,x,y,length});
   if(verticalFirst){
    for(let i=1;i<nx;i++)add('vertical',x+i*(o.w+k)-k,y,h);
    for(let i=0;i<nx;i++)for(let j=1;j<ny;j++)add('horizontal',x+i*(o.w+k),y+j*(o.h+k)-k,o.w);
   }else{
    for(let j=1;j<ny;j++)add('horizontal',x,y+j*(o.h+k)-k,w);
    for(let j=0;j<ny;j++)for(let i=1;i<nx;i++)add('vertical',x+i*(o.w+k)-k,y+j*(o.h+k),o.h);
   }
   for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)next.push({...o,x:x+i*(o.w+k),y:y+j*(o.h+k),p:items[j*nx+i],axis:verticalFirst?0:1});
  }
  b.parts=next;b.cuts=b.sequence.length;
 }
 return {...plan,unplaced};
}


// WORKSHOP: recover the slicing tree, then optimize material handling.
// "near" = left/top offcut; "far" = right/bottom. The machine profile
// specifies which side stays on the saw. Reloads exclude the initial sheet,
// finished parts, scrap and cuts that leave no second physical fragment.
// Odtwarza drzewo pełnych przejazdów piły z planu.
function cuttingTree(b,k){
 const root={x:0,y:0,w:b.w,h:b.h},open=[root],tol=1e-6,eq=(a,b)=>Math.abs(a-b)<=tol;
 for(const c of b.sequence){
  const v=c.axis==='vertical';
  const i=open.findIndex(r=>v?eq(r.y,c.y)&&eq(r.h,c.length)&&c.x>r.x+eps&&c.x+k<=r.x+r.w+tol:eq(r.x,c.x)&&eq(r.w,c.length)&&c.y>r.y+eps&&c.y+k<=r.y+r.h+tol);
  if(i<0)throw Error('Nieprawidłowe drzewo przejazdów');
  const n=open.splice(i,1)[0],{x,y,w,h}=n;
  const near=v?{x,y,w:c.x-x,h}:{x,y,w,h:c.y-y},far=v?{x:c.x+k,y,w:x+w-c.x-k,h}:{x,y:c.y+k,w,h:y+h-c.y-k};
  n.axis=c.axis;n.near=near;n.far=far.w>eps&&far.h>eps?far:null;
  open.push(near);if(n.far)open.push(n.far);
 }
 return {root,leaves:open};
}

// Initial datum edges are top/left only; right/bottom reserve is still attached.
// Evaluate subtree ordering with attached edge reserve. Waste absorbs reserve;
// a finished part touching the reserve needs a final trim.
// Szacuje obsługę i ponowne załadunki przy odroczonych cięciach.
function deferredHandling(root,leaves,b,k,profile,rearrange){
 const t=profile.deferredTrim,kept=axis=>profile[axis]==='near'?'near':'far';
 const eq=(r,o)=>['x','y','w','h'].every(key=>Math.abs(r[key]-o[key])<=1e-6);
 for(const leaf of leaves)leaf.isPart=b.parts.some(o=>eq(leaf,o));
 const mem=new WeakMap(),need=(n,dx,dy)=>!!n&&(!!n.axis||n.isPart&&(dx>eps||dy>eps));
 const empty=()=>({reloads:0,reloadArea:0,trimCuts:0,length:0});
 const add=(a,b)=>({reloads:a.reloads+b.reloads,reloadArea:a.reloadArea+b.reloadArea,trimCuts:a.trimCuts+b.trimCuts,length:a.length+b.length});
 const score=x=>[x.reloads,x.reloadArea,x.trimCuts,x.length];
 function solve(n,dx,dy){
  if(!n)return empty();
  const key=Number(dx>eps)*2+Number(dy>eps);
  let cache=mem.get(n);if(!cache){cache=new Map();mem.set(n,cache)}if(cache.has(key))return cache.get(key);
  let best;
  if(!n.axis){
   best=empty();
   if(n.isPart){
    const axes=[...(dx>eps?['vertical']:[]),...(dy>eps?['horizontal']:[])];
    if(axes.length===2){
     const choices=axes.map(axis=>({reloads:kept(axis)==='far'?1:0,reloadArea:kept(axis)==='far'?(axis==='vertical'?n.w*(n.h+dy):(n.w+dx)*n.h):0,trimCuts:2,length:axis==='vertical'?n.h+dy+n.w:n.w+dx+n.h}));
     best=choices.sort((a,b)=>compare(score(a),score(b)))[0];
    }else if(axes.length===1){best.trimCuts=1;best.length=axes[0]==='vertical'?n.h:n.w}
   }
  }else{
   const v=n.axis==='vertical';
   for(const swapped of rearrange&&n.far?[false,true]:[false]){
    const near=swapped?n.far:n.near,far=swapped?n.near:n.far;
    const nx=v?0:dx,ny=v?dy:0,fx=dx,fy=dy;
    const a=solve(near,nx,ny),c=solve(far,fx,fy),res=add(a,c);
    res.length+=v?n.h+dy:n.w+dx;
    if(far||(v?dx:dy)>eps){
     const removed=kept(n.axis)==='far'?near:far,rx=kept(n.axis)==='far'?nx:fx,ry=kept(n.axis)==='far'?ny:fy;
     if(need(removed,rx,ry)){res.reloads++;res.reloadArea+=(removed.w+rx)*(removed.h+ry)}
    }
    const candidate={...res,swapped};
    if(!best||compare(score(candidate),score(best))<0)best=candidate;
   }
  }
  cache.set(key,best);return best;
 }
 const result=solve(root,t,t);
 function apply(n,dx,dy){if(!n?.axis)return;const x=solve(n,dx,dy),v=n.axis==='vertical';if(x.swapped)[n.near,n.far]=[n.far,n.near];apply(n.near,v?0:dx,v?dy:0);apply(n.far,dx,dy)}
 if(rearrange)apply(root,t,t);
 return {reloads:result.reloads,reloadArea:result.reloadArea,trimCuts:result.trimCuts,estimatedLength:result.length,estimatedCuts:b.sequence.length+result.trimCuts};
}

// Oblicza metryki technologiczne dla drzewa cięć.
function handlingTree(b,k,profile={},rearrange=false,materialize=false){
 const {root,leaves}=cuttingTree(b,k),kept=axis=>profile[axis]==='near'?'near':'far';
 let reloads=0,reloadArea=0;
 const area=n=>n?n.w*n.h:0,needs=n=>!!n?.axis;
 function choose(n){
  if(!n?.axis)return;
  // Swapping children only translates pieces; widths, heights, grain and
  // edging orientation remain unchanged. No swap at a kerf-only boundary.
  if(rearrange&&n.far){
   const keep=kept(n.axis),remove=keep==='far'?'near':'far';
   const penalty=x=>[Number(needs(x)),needs(x)?area(x):0];
   if(compare(penalty(n[remove]),penalty(n[keep]))>0)[n.near,n.far]=[n.far,n.near];
  }
  if(n.far){
   const remove=kept(n.axis)==='far'?n.near:n.far;
   if(needs(remove)){reloads++;reloadArea+=area(remove)}
  }
  choose(n.near);choose(n.far);
 }
 const handling=profile.deferredTrim>eps?deferredHandling(root,leaves,b,k,profile,rearrange):(choose(root),{reloads,reloadArea,trimCuts:0,estimatedLength:b.sequence.reduce((s,c)=>s+c.length,0),estimatedCuts:b.sequence.length});
 if(!materialize)return handling;
 const eq=(r,o)=>['x','y','w','h'].every(key=>Math.abs(r[key]-o[key])<=1e-6);
 for(const leaf of leaves){
  const p=b.parts.find(o=>eq(leaf,o));
  if(p)leaf.part=p;
  else if(b.free.some(o=>eq(leaf,o)))leaf.scrap=true;
  else throw Error('Niezgodny fragment drzewa rozkroju');
 }
 const parts=[],free=[],sequence=[];
 function place(n,x,y){
  if(!n.axis){
   if(n.part)parts.push({...n.part,x,y});
   else if(n.scrap)free.push({x,y,w:n.w,h:n.h});
   return;
  }
  const v=n.axis==='vertical',cx=v?x+n.near.w:x,cy=v?y:y+n.near.h;
  sequence.push({axis:n.axis,x:cx,y:cy,length:v?n.h:n.w});
  const farX=v?cx+k:x,farY=v?y:cy+k;
  // Finish the retained side before reloading the removed branch.
  if(kept(n.axis)==='far'&&n.far){place(n.far,farX,farY);place(n.near,x,y)}
  else{place(n.near,x,y);if(n.far)place(n.far,farX,farY)}
 }
 place(root,0,0);
 if(parts.length!==b.parts.length||free.length!==b.free.length||sequence.length!==b.sequence.length)throw Error('Niezgodny wynik WORKSHOP');
 return {...b,parts,free,sequence,cuts:sequence.length,handling};
}
// Publiczny odczyt szacunków obsługi pojedynczego arkusza.
export function estimateHandling(board,k=3.2,profile={}){return handlingTree(board,k,profile)}
// Sumuje szacunki dla wszystkich arkuszy.
function handlingTotal(boards,k,profile,rearrange=false){return boards.reduce((s,b)=>{const h=handlingTree(b,k,profile,rearrange);s.reloads+=h.reloads;s.reloadArea+=h.reloadArea;s.trimCuts+=h.trimCuts;s.estimatedCuts+=h.estimatedCuts;s.estimatedLength+=h.estimatedLength;return s},{reloads:0,reloadArea:0,trimCuts:0,estimatedCuts:0,estimatedLength:0})}

// Główny punkt wejścia optymalizatora: porównuje dostępne heurystyki. Nie gwarantuje optimum globalnego.
export function optimize(rows,board,k=3.2,criterion='cuts',technology='auto',profile={}){profile={...profile,deferredTrim:board.trim??profile.deferredTrim??0};if(!Number.isFinite(k)||k<0)throw Error('Nieprawidłowy rzaz');if(!Number.isFinite(board.w)||!Number.isFinite(board.h)||board.w<=0||board.h<=0)throw Error('Nieprawidłowy wymiar arkusza');const parts=[];for(const p of rows){if(!Number.isFinite(p.l)||!Number.isFinite(p.w)||p.l<=0||p.w<=0||!Number.isInteger(p.q)||p.q<1||p.q>500)continue;if(parts.length+p.q>1000)throw Error('Limit 1000 formatek na materiał');for(let i=0;i<p.q;i++)parts.push(p)}const sorts=[(a,b)=>b.l*b.w-a.l*a.w,(a,b)=>Math.max(b.l,b.w)-Math.max(a.l,a.w),(a,b)=>Math.min(b.l,b.w)-Math.min(a.l,a.w),(a,b)=>b.l-a.l,(a,b)=>b.w-a.w,(a,b)=>b.l+b.w-a.l-a.w];let best,score;const assess=t=>{if(criterion==='workshop'&&score&&compare([t.unplaced.length,t.boards.length],score.slice(0,2))>0)return;const free=t.boards.flatMap(b=>b.free),largest=free.reduce((s,r)=>s+r.w*r.h*r.w*r.h,0);const cuts=t.boards.reduce((s,b)=>s+b.cuts,0),length=t.boards.reduce((s,b)=>s+b.sequence.reduce((n,c)=>n+c.length,0),0),patterns=new Set(t.boards.map(b=>JSON.stringify(b.parts.map(p=>[p.x,p.y,p.w,p.h]).sort((a,b)=>a[0]-b[0]||a[1]-b[1])))).size;const handling=criterion==='workshop'?handlingTotal(t.boards,k,profile,true):null;const secondary=criterion==='workshop'?[handling.reloads,handling.reloadArea,handling.estimatedCuts,handling.estimatedLength,-largest]:criterion==='length'?[length,cuts,-largest]:criterion==='scrap'?[-largest,cuts,length]:criterion==='patterns'?[patterns,cuts,length,-largest]:criterion==='waste'?[t.boards.reduce((n,b)=>n+b.sequence.reduce((a,c)=>a+c.length*k,0),0),-largest,cuts]:[cuts,-largest,free.length,length];const v=[t.unplaced.length,t.boards.length,...secondary];if(!best||compare(v,score)<0){best=t;score=v}};
for(const cmp of sorts){const sorted=[...parts].sort(cmp);if(technology==='auto'||technology==='guillotine')for(let mode=0;mode<6;mode++)assess(run(sorted,board,k,mode));if(technology!=='guillotine')for(const transpose of [false,true]){if(technology==='horizontal'&&transpose||technology==='vertical'&&!transpose)continue;for(let mode=0;mode<2;mode++)assess(stripRun(sorted,board,k,transpose,mode))}}/* Deterministic diversified search. The baseline stays in the candidate pool. */
if(technology==='auto'||technology==='guillotine'){
 const attempts=parts.length<=120?(criterion==='workshop'?36:18):parts.length<=350?(criterion==='workshop'?12:6):0;
 let seed=0x5eeda123;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 for(let i=0;i<attempts;i++){const weight=parts.map(p=>({p,score:(i%3===0?p.l*p.w:i%3===1?Math.max(p.l,p.w):Math.min(p.l,p.w))*(.6+rand()*.8)}));const order=weight.sort((a,b)=>b.score-a.score).map(v=>v.p);assess(run(order,board,k,i%6));assess(run(order,board,k,(i+2)%6))}
}
// Grouped blocks complement the baseline search, preserving existing options.
if((technology==='auto'||technology==='guillotine')&&parts.length>1&&parts.length<=350){
 for(let variant=0;variant<4;variant++){
  const grouped=blockParts(parts,board,k,variant);
  if(grouped.length===parts.length)continue;
  for(const cmp of sorts){
   const sorted=[...grouped].sort(cmp);
   for(const mode of [0,3,4,5]){
    for(const verticalFirst of [false,true])assess(expandBlocks(run(sorted,board,k,mode),k,verticalFirst));
   }
  }
 }
}
const boards=best.boards.map(b=>criterion==='workshop'?handlingTree(b,k,profile,true,true):{...b,handling:estimateHandling(b,k,profile)});const handling=boards.reduce((s,b)=>({reloads:s.reloads+b.handling.reloads,reloadArea:s.reloadArea+b.handling.reloadArea,trimCuts:s.trimCuts+b.handling.trimCuts,estimatedCuts:s.estimatedCuts+b.handling.estimatedCuts,estimatedLength:s.estimatedLength+b.handling.estimatedLength}),{reloads:0,reloadArea:0,trimCuts:0,estimatedCuts:0,estimatedLength:0});return {...best,boards,handling,total:parts.length,placed:parts.length-best.unplaced.length}}
// Obliczenia dzielenia materiału na równe kawałki z uwzględnieniem rzazu.
export function equalCuts(length,count,kerf){if(!Number.isFinite(length)||length<=0||!Number.isInteger(count)||count<1||!Number.isFinite(kerf)||kerf<0||length-(count-1)*kerf<=0)throw Error('Sprawdź wymiary');return {piece:(length-(count-1)*kerf)/count,cuts:count-1,loss:(count-1)*kerf}}
