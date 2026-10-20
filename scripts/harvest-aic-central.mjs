// Add distinct public-domain, accession-backed Central Asian ornament/image references
// from the Art Institute of Chicago, without reassigning Iranian or other cultures to Central Asia.
// API rate limit courtesy: one request per 1100 ms, no image downloads.
import fs from 'node:fs';
const terms=['Central Asia','Uzbekistan','Turkmenistan','Afghanistan','Gandhara','Bukhara','Samarkand','Turkestan','Sogdian','Tajikistan','Kashgar','Central Asian textiles','suzani'];
const origins=/\b(central asia|uzbekistan|turkmenistan|afghanistan|tajikistan|kyrgyzstan|kazakhstan|turkestan|bukhara|samarkand|sogdiana|sogdian|gandhara)\b/i;
const unsuitable=/bust|head|firearm|photograph|print|etching|portrait|drawing/i;
const existing=[...JSON.parse(fs.readFileSync('content/patterns.json','utf8')),...JSON.parse(fs.readFileSync('content/world-motifs.json','utf8')).records,...JSON.parse(fs.readFileSync('content/world-motifs-cma.json','utf8')).records];
const known=new Set(existing.flatMap(x=>[x.sourceUrl,x.sourceApiUrl,x.museumObjectId,x.accession].filter(Boolean).map(String)));
const fetched=new Map();
for(const term of terms){
 const u='https://api.artic.edu/api/v1/artworks/search?q='+encodeURIComponent(term)+'&query[term][is_public_domain]=true&limit=100&fields=id,title,image_id,place_of_origin,classification_title,main_reference_number,is_public_domain,date_display,description';
 try{
  let r;
  for(let attempt=0;attempt<3;attempt++){try{r=await fetch(u,{signal:AbortSignal.timeout(40000)});if(!r.ok)throw Error('HTTP '+r.status);break}catch(e){if(attempt===2)throw e;await new Promise(resolve=>setTimeout(resolve,1500*(attempt+1)))}}
  const d=await r.json();
  let n=0;
  for(const a of d.data||[]){
   if(!a.id||!a.title||!a.image_id||a.is_public_domain!==true||!origins.test(a.place_of_origin||'')||!a.main_reference_number)continue;
   if(known.has(String(a.id))||known.has('https://www.artic.edu/artworks/'+a.id)||known.has(a.main_reference_number))continue;
   if(unsuitable.test(a.classification_title||''))continue;
   // Original artwork may be embroidery, decorated vessel or relief iconography, not necessarily repeat-pattern.
   if(!/\b(textile|weav|needlework|embroider|carpet|rug|dish|bowl|ceramic|vessel|schist|sculpture|stuccowork|relief|marble|stone|reliquary|container|earthenware|painting|gouache)\b/i.test(a.classification_title||''))continue;
   n++;fetched.set(a.id,a);
  }
  console.log('AIC_SOURCE',term,'eligible',n,'unique',fetched.size);
 }catch(e){console.error('AIC_SOURCE_ERROR',term,String(e))}
 await new Promise(resolve=>setTimeout(resolve,1100));
}
const rows=[...fetched.values()].sort((a,b)=>{
 const rank=x=>/textile|weav|embroider|needlework|carpet|rug/i.test(x.classification_title||'')?100:/dish|bowl|ceramic|vessel|stucco|earthenware/i.test(x.classification_title||'')?80:/schist|stone|reliquary|relief/i.test(x.classification_title||'')?60:40;
 return rank(b)-rank(a)||a.id-b.id;
});
console.log('AIC_REGION_ELIGIBLE',rows.length,'selected',JSON.stringify(rows.slice(0,5).map(x=>({id:x.id,origin:x.place_of_origin,type:x.classification_title,title:x.title}))));
if(rows.length<45){console.error('AIC_HAS_FEWER_THAN_45_VERIFIABLE_ORNAMENT_ARTWORKS',rows.length);process.exit(2);}
const records=rows.slice(0,45).map(a=>{
 const t=(a.title+' '+(a.description||'')).replace(/<[^>]+>/g,' ').toLowerCase(),tags=[];
 if(/flower|floral|petal|lotus|leaf|vine/.test(t))tags.push('花草藤蔓');
 if(/animal|bird|dragon|fish|serpent|horse/.test(t))tags.push('鸟兽鱼虫');
 if(/figure|person|human|deity|buddha|bodhisattva/.test(t))tags.push('人物故事');
 if(/stripe|geometric|square|pattern|roundel|star|diamond|lattice/.test(t))tags.push('几何与团花');
 if(/textile|weav|needlework|embroider|carpet|rug/.test(a.classification_title||''))tags.push('边饰与织锦');
 if(!tags.length)tags.push('几何与团花');
 const description=String(a.description||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,220);
 return {id:'worldmotif-aic-'+a.id,title:a.title,originalTitle:a.title,sourcePlatform:'AIC',
 source:'Art Institute of Chicago',museumObjectId:a.id,accession:a.main_reference_number,
 sourceUrl:'https://www.artic.edu/artworks/'+a.id,sourceApiUrl:'https://api.artic.edu/api/v1/artworks/'+a.id,
 region:'中亚',culture:a.place_of_origin,date:a.date_display||'馆方未注明',
 motif:'中亚来源馆藏装饰或文化图像参考（未经纹样细部复核）',tags,
 description:description?'馆方说明（原文节录）：'+description:'馆方藏品为 '+a.classification_title+'；图像细节与象征意义仍待核验。',
 museumType:a.classification_title||'',meaningStatus:'unverified',
 semanticScope:'来源属中亚文化圈的馆藏图像参考；不推定吉祥，不宣称独立可复用纹样',
 collection:'world',batch:'world-motifs-aic-20261020',imagePolicy:'on-demand-official-api-public-domain-only',imageStatus:'awaiting-live-api-check',
 license:'Public Domain（仅在馆方对象API复核后展示）',licenseUrl:'https://www.artic.edu/terms',
 rightsCheckedFrom:'AIC搜索API is_public_domain=true 且有image_id；展示时仍使用馆方API核对',
 rightsVerifiedAt:'2026-10-20',collected:'2026-10-20',
 review:{sourceUrlChecked:true,expertReviewed:false,historicalOriginCertified:false,visualMotifLabelEditorial:false}};
});
const output={version:1,batch:'world-motifs-aic-20261020',updated:'2026-10-20',
 editorialNote:'45件有唯一藏品ID、公有领域图像、原产地标注的中亚馆藏装饰/图像来源参考，联合CMA库中中亚5件达50件；不等于45件已提取的独立传统纹样。',
 records};
fs.writeFileSync('content/world-motifs-aic.json',JSON.stringify(output,null,2)+'\n');
console.log('GENERATED_AIC_CENTRAL',records.length,'by_types',JSON.stringify(Object.entries(records.reduce((a,x)=>(a[x.museumType]=(a[x.museumType]||0)+1,a),{}))));
