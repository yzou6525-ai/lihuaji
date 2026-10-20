// Non-destructive color quality audit: flag similarities, do not erase artworks.
// Museum provenance is independent from how similar two extracted palettes look.
import fs from 'node:fs';
import path from 'node:path';
import {lab} from '../assets/engine.js';
const root=path.resolve(import.meta.dirname,'..');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const design=read('content/color-atlas-design.json'),museum=read('content/color-atlas-museum.json'),world=read('content/color-atlas-world.json');
const entries=[...design.schemes,...museum.schemes,...world.schemes];
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const delta=(a,b)=>Math.sqrt(a.reduce((s,v,i)=>s+(v-b[i])**2,0));
const indexed=entries.map(s=>({...s,points:s.colors.map(h=>lab(rgb(h)))}));
const visualSpread=arr=>{
 let min=Infinity,sum=0,n=0;
 for(let i=0;i<arr.length;i++)for(let j=i+1;j<arr.length;j++){const d=delta(arr[i],arr[j]);min=Math.min(min,d);sum+=d;n++;}
 return {min:Math.round(min*10)/10,mean:Math.round(sum/n*10)/10,lightness:Math.round((Math.max(...arr.map(x=>x[0]))-Math.min(...arr.map(x=>x[0])))*10)/10};
};
const signature=s=>[...s.colors].map(x=>x.toUpperCase()).sort().join('|');
const exactMap=new Map(),exact=[];
for(const s of indexed){
 const key=signature(s),previous=exactMap.get(key);
 if(previous)exact.push({firstId:previous.id,secondId:s.id,firstName:previous.name,secondName:s.name,sources:[previous.source,s.source]});
 else exactMap.set(key,s);
}
const distance=(a,b)=>{
 const near=xs=>xs.reduce((sum,c)=>sum+Math.min(...b.points.map(x=>delta(c,x))),0)/xs.length;
 const reverse=b.points.reduce((sum,c)=>sum+Math.min(...a.points.map(x=>delta(c,x))),0)/6;
 return (near(a.points)+reverse)/2;
};
// One-to-one palette matching prevents a shared background color from making
// six materially different artworks appear falsely interchangeable.
const oneToOneDistance=(a,b)=>{
 const matrix=a.points.map(p=>b.points.map(q=>delta(p,q)));
 const dp=new Float64Array(64).fill(Infinity);dp[0]=0;
 for(let mask=0;mask<63;mask++){
  if(!Number.isFinite(dp[mask]))continue;
  let used=0;for(let k=0;k<6;k++)if(mask&(1<<k))used++;
  for(let j=0;j<6;j++)if(!(mask&(1<<j))){
   const next=mask|(1<<j),value=dp[mask]+matrix[used][j];
   if(value<dp[next])dp[next]=value;
  }
 }
 return dp[63]/6;
};
const near=[];
for(let i=0;i<indexed.length;i++)for(let j=i+1;j<indexed.length;j++){
 const a=indexed[i],b=indexed[j];
 if(a.source==='world-pattern'&&b.source==='world-pattern'&&a.artwork?.workId===b.artwork?.workId)continue;
 // Brightness histogram is a cheap, conservative precheck, not the final test.
 if(Math.abs(a.points.reduce((s,x)=>s+x[0],0)/6-b.points.reduce((s,x)=>s+x[0],0)/6)>20)continue;
 const screeningDistance=distance(a,b);
 if(screeningDistance>=11)continue;
 const d=oneToOneDistance(a,b);
 if(d<10&&!exact.some(x=>x.firstId===a.id&&x.secondId===b.id))
  near.push({idA:a.id,nameA:a.name,idB:b.id,nameB:b.name,sources:[a.source,b.source],distance:Math.round(d*10)/10});
}
near.sort((a,b)=>a.distance-b.distance);
const lowSpread=indexed.map(s=>({id:s.id,name:s.name,source:s.source,...visualSpread(s.points)})).filter(x=>x.mean<20||x.lightness<12||x.min<5).sort((a,b)=>a.mean-b.mean);
const originalStyles=indexed.filter(x=>x.source==='art-style-original').map(s=>({
 id:s.id,name:s.name,style:s.styleFamily,...visualSpread(s.points),
 reviewState:'algorithm-reviewed; manual designer review still required'
}));
const report={date:'2026-10-20',method:'sRGB to CIE Lab; screened by symmetric nearest-neighbor and verified by optimal one-to-one CIE Delta E 1976; screen-based not psychophysical expert review',bounds:'Only identical or similar visual signatures are reported; no museum record or existing palette is deleted automatically.',
 count:indexed.length,exactDuplicatePairs:exact.length,nearDuplicatePairs:near.length,weakSeparationCandidates:lowSpread.length,
 exactDuplicates:exact.slice(0,120),nearDuplicateReviewQueue:near.slice(0,120),weakSeparationReviewQueue:lowSpread.slice(0,120),originalStyleReviews:originalStyles,
 protocol:['Check the original picture beside the six colors before removing/merging any color proposal.',
 'Never merge distinct museum provenance records just because sampled colors look alike.',
 'Review accessibility and contrast on both light and dark embroidery grounds.',
 'Mark designer approval explicitly; automatic distance does not constitute professional aesthetic approval.']};
const output=path.join(root,'docs/color-atlas/palette-quality-review.json');
fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({count:report.count,exact:exact.length,similar:near.length,weak:lowSpread.length,originalStyles:originalStyles.length,report:output}));
if(originalStyles.length!==24||!indexed.every(x=>x.points.length===6))process.exitCode=1;
