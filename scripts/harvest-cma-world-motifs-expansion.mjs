// Imports original, image-linked CC0 accessions from the Cleveland Museum of Art.
// No titles, dates, culture assignments, symbolism, or images are invented.
// Run in connected GitHub Actions with network access. Never overwrite 1088 original patterns.
import fs from 'node:fs';
const REGIONS={
 '中亚':/\b(uzbek|turkmen|tajik|kyrgyz|kazakh|afghan|bukhara|samarkand|central asia|sogdian|suzani|turkestan|khotan|gandhara)\b/i,
 '东南亚':/\b(thailand|thai|cambodia|vietnam|vietnamese|indonesia|indonesian|burma|myanmar|laos|lao|malaysia|philippines|siam|southeast asia|southeastern asia|brunei)\b/i,
 '南亚':/\b(india|indian|nepal|nepalese|pakistan|sri lanka|bangladesh|kashmir|gujarat|deccan|bengal|south asia)\b/i,
 '东亚邻邦':/\b(china|chinese|japan|japanese|korea|korean|mongol|tibet|taiwan)\b/i,
 '波斯与西亚':/\b(iran|persia|persian|ottoman|anatolia|turkey|turkish|syria|syrian|iraq|mesopotamia|lebanon|seljuk|west asia|western asia|isfahan|iranian|safavid|damascus|yemen|arabia)\b/i,
 '埃及与地中海':/\b(egypt|egyptian|coptic|greece|greek|cyprus|cypriot|roman|byzantine|mediterranean|hellenistic|phoenician)\b/i,
 '欧洲':/\b(italy|italian|france|french|england|english|britain|british|netherlands|dutch|germany|german|spain|spanish|portugal|portuguese|belgium|flemish|russia|russian|sweden|swedish|denmark|danish|norway|norwegian|austria|austrian|poland|polish|switzerland|europe|czech|hungary|ireland|scotland|wales)\b/i,
 '非洲':/\b(africa|african|nigeria|nigerian|ghana|ghanaian|mali|malian|ethiopia|ethiopian|congo|congolese|ivory coast|cote d.ivoire|côte d.ivoire|morocco|moroccan|tunisia|tunisian|algeria|algerian|kenya|kenyan|tanzania|uganda|senegal|cameroon|zambia|madagascar|malagasy|benin)\b/i,
 '美洲':/\b(peru|peruvian|mexico|mexican|united states|america|american|andes|andean|inca|moche|wari|chimu|maya|mayan|guatemala|guatemalan|bolivia|bolivian|brazil|brazilian|chile|chilean|colombia|colombian|panama|navajo|hopi|aztec|pre.columbian|ecuador|argentina|north america|south america)\b/i
};
const motifRx=/motif|pattern|design|ornament|decora|figura|floral|flower|leaf|foliage|vine|branch|bird|dragon|animal|plant|border|stripe|roundel|geometric|embroider|embroider|woven|weav|batik|ikat|tapestry|lace|rug|carpet|textile|cloth|garment|kimono|dress|quilt|scroll|calligraph|inscription|relief|carved|painted|ceramic|bead|silverwork|thread|symbol|festoon|zigzag|checker|lattice|rosette|serpent|elephant|plum|palm|suzani|kente|medallion|appliqu/i;
const garment=/textile|embroider|garment|clothing|costume|carpet|rug|lace|basket|sampler|weav|fabric|tapestry|needlework|quilt|cloth/i;
const craft=/ceramic|metalwork|silver|gold|wood|jewel|ivory|leather|arm|weapon|tool|vessel|mask|sculpture|calligraphy|manuscript|print|painting|carv|architecture|coin/i;
const legacy=JSON.parse(fs.readFileSync('content/patterns.json','utf8'));
const prior=[...JSON.parse(fs.readFileSync('content/world-motifs.json','utf8')).records,...JSON.parse(fs.readFileSync('content/world-motifs-cma.json','utf8')).records,...JSON.parse(fs.readFileSync('content/world-motifs-aic.json','utf8')).records];
const existing=new Set([...legacy,...prior].flatMap(p=>[p.sourceUrl,p.sourceApiUrl,p.accession,p.museumObjectId,p.id].filter(Boolean).map(String)));
const sourceBase='https://openaccess-api.clevelandart.org/api/artworks/';
async function get(url){
 for(let attempt=0;attempt<3;attempt++)try{
  const res=await fetch(url,{signal:AbortSignal.timeout(75000),headers:{Accept:'application/json'}});
  if(!res.ok)throw Error('HTTP '+res.status);
  return await res.json();
 }catch(error){if(attempt===2)throw new Error(url+' '+error);await new Promise(r=>setTimeout(r,1300*(attempt+1)))}
}
function regionOf(culture){
 const match=Object.entries(REGIONS).filter(([k,re])=>re.test(culture)).map(([k])=>k);
 return match.length===1?match[0]:null;
}
const gathered=new Map();
async function harvest(term,maxPages=2){
 const url=sourceBase+'?q='+encodeURIComponent(term)+'&cc0&has_image=1&limit=500';
 let pages=0,n=0;
 for(let skip=0;pages<maxPages;skip+=500,pages++){
 const j=await get(url+'&skip='+skip);const a=j.data||[];n+=a.length;
 for(const v of a){
  if(!v?.id||gathered.has(v.id)||v.share_license_status!=='CC0'||!v.images?.web?.url||!v.accession_number||!v.title||!v.culture?.length)continue;
  if(existing.has(v.url)||existing.has(v.accession_number)||existing.has(String(v.id))||existing.has('CMA-'+v.id))continue;
  const culture=v.culture.join('; '),region=regionOf(culture);
  if(!region)continue;
  const urlObj=new URL(v.images.web.url);
  if(urlObj.protocol!=='https:'||urlObj.hostname!=='openaccess-cdn.clevelandart.org')continue;
  if(!v.url?.startsWith('https://clevelandart.org/art/'))continue;
  const desc=String(v.description||v.artlens_description||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
  const title=String(v.title).trim(),type=String(v.type||v.department||'');
  if(!motifRx.test(title+' '+desc))continue;
  // A historical patterned surface, textile or ornament: exclude unrelated photographs, videos and books.
  if(!garment.test(type)&&!(craft.test(type)&&motifRx.test(title+' '+desc)))continue;
  const textile=garment.test(type),score=(textile?100:0)+(motifRx.test(title)?20:0)+(desc.length>60?12:0)+(desc.length>140?6:0)+(v.creation_date_earliest&&v.creation_date_earliest<=1930?8:0);
  gathered.set(v.id,{...v,__region:region,__desc:desc,__score:score});
 }
 console.log('FETCH',term,skip,'received',a.length,'total',j.info?.total,'candidates',gathered.size);
 if(a.length<500)break;
 }
}
await harvest('textile',8);
const expansion=['Central Asia','Uzbekistan','Turkmenistan','Afghanistan','Tajikistan','Bukhara','Samarkand','Sogdian','Silk Road','Southeast Asia','Thailand','Indonesia','Philippines','Vietnam','Nigeria','Ghana','Morocco','African textiles','West Africa','East Africa','Mali','Nepal','Iran','Peru'];
for(const term of expansion)await harvest(term,2);
const groups=Object.fromEntries(Object.keys(REGIONS).map(k=>[k,[]]));
for(const v of gathered.values())groups[v.__region].push(v);
for(const arr of Object.values(groups))arr.sort((a,b)=>b.__score-a.__score||a.id-b.id);
for(const [region,arr] of Object.entries(groups))console.log('REGIONAL-AUDIT',region,'eligible',arr.length,'from_CMA',JSON.stringify(arr.slice(0,3).map(v=>({id:v.id,title:v.title,culture:v.culture,type:v.type,score:v.__score}))));
const quota={'东亚邻邦':70,'东南亚':10,'南亚':70,'中亚':0,'波斯与西亚':95,'埃及与地中海':70,'欧洲':95,'非洲':70,'美洲':70};
const deficient=Object.entries(groups).filter(([region,arr])=>arr.length<quota[region]);
if(deficient.length){console.error('INSUFFICIENT_ELIGIBLE_NEW_WORKS',JSON.stringify(deficient.map(([region,arr])=>({region,available:arr.length,required:quota[region]}))));process.exit(2);}
const subset=Object.entries(groups).flatMap(([region,arr])=>arr.slice(0,quota[region]));
const ids=new Set(),origins=new Set(),imageURLs=new Set();
const records=subset.map(v=>{
 if(ids.has(v.id)||origins.has(v.url)||imageURLs.has(v.images.web.url))throw Error('Duplicate verified museum work '+v.id);
 ids.add(v.id);origins.add(v.url);imageURLs.add(v.images.web.url);
 const tagString=(v.title+' '+v.__desc).toLowerCase(),tags=[];
 if(/flor|flower|lotus|leaf|vine|foliage|petal|plant|rose|chrysanthem|palm/.test(tagString))tags.push('花草藤蔓');
 if(/bird|animal|lion|fish|dragon|phoenix|elephant|horse|serpent/.test(tagString))tags.push('鸟兽鱼虫');
 if(/figure|portrait|human|person|dancer|warrior|deity/.test(tagString))tags.push('人物故事');
 if(/geo|stripe|roundel|star|triangle|square|checker|circle|diamond|lattice|zigzag/.test(tagString))tags.push('几何与团花');
 if(garment.test(v.type||''))tags.push('边饰与织锦');
 if(!tags.length)tags.push('几何与团花'); // archival ornament candidate; actual motif family remains unverified
 const metadata=(v.__desc||'馆方仅提供作品标题、时代、文化归属及材质；图案细节尚待人工视觉复核。').slice(0,230);
 return {
  id:'worldmotif-cma-'+v.id,title:v.title,originalTitle:v.title,sourcePlatform:'CMA',
  source:'The Cleveland Museum of Art',museumObjectId:v.id,accession:v.accession_number,
  sourceUrl:v.url,sourceApiUrl:sourceBase+v.id,region:v.__region,culture:v.culture.join('；'),
  date:v.creation_date||'馆方未标明',motif:'馆藏实物纹样研究（细部未经专家复核）',tags,
  description:'馆方记录：'+metadata,meaningStatus:'unverified',
  semanticScope:'馆藏原作及文化身份有出处；纹样象征意义待核，不推定吉祥或可任意商业化',
  collection:'world',batch:'world-motifs-cma-expansion-20261020',museumType:v.type||v.department||'',
  technique:v.technique||'',imagePolicy:'on-demand-official-api-cc0-only',imageStatus:'awaiting-live-api-check',
  license:'CC0（按馆方API逐件实时核验）',licenseUrl:'https://www.clevelandart.org/open-access',
  rightsCheckedFrom:'馆方API share_license_status=CC0 且 web 图片来自官方CDN；展示时再次实时核验',
  rightsVerifiedAt:'2026-10-20',collected:'2026-10-20',
  review:{sourceUrlChecked:true,expertReviewed:false,historicalOriginCertified:false,visualMotifLabelEditorial:false}
 };
});
const result={
 version:1,batch:'world-motifs-cma-expansion-20261020',updated:'2026-10-20',
 editorialNote:'第二轮新增550条Cleveland Museum of Art CC0开放馆藏原作参考（不替换上一批，按唯一馆藏对象ID/藏品号去重）。新馆藏是可溯源的纹样或文化装饰研究参考，未等同于独立精细提取的图案。中亚实物来源较少，不能将西亚误标中亚。图像在线展示前重新核验授权。',
 counts:Object.fromEntries(Object.keys(REGIONS).map(k=>[k,records.filter(x=>x.region===k).length])),
 records
};
if(records.length!==550||new Set(records.map(x=>x.id)).size!==550)throw Error('550 distinct expansion accessions required');
fs.writeFileSync('content/world-motifs-cma-expansion.json',JSON.stringify(result,null,2)+'\n');
console.log('GENERATED_CMA_EXPANSION_REFERENCES',records.length,JSON.stringify(result.counts));
