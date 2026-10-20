const base='https://openaccess-api.clevelandart.org/api/artworks/';
const groups={
'东亚邻邦':/\b(china|chinese|japan|japanese|korea|korean|mongol|tibet)\b/i,
'东南亚':/\b(thailand|thai|cambodia|vietnam|vietnamese|indonesia|indonesian|burma|myanmar|laos|lao|malaysia|philippines|siam|southeast asia|southeastern asia)\b/i,
'南亚':/\b(india|indian|nepal|nepalese|pakistan|sri lanka|bangladesh|kashmir|gujarat|deccan|bengal|south asia)\b/i,
'中亚':/\b(uzbek|turkmen|tajik|kyrgyz|kazakh|afghan|bukhara|samarkand|central asia|sogdian|suzani|turkestan|khotan)\b/i,
'波斯与西亚':/\b(iran|persia|persian|ottoman|anatolia|turkey|turkish|syria|syrian|iraq|mesopotamia|lebanon|seljuk|west asia|western asia|isfahan|iranian|safavid|damascus)\b/i,
'埃及与地中海':/\b(egypt|egyptian|coptic|greece|greek|cyprus|cypriot|roman|byzantine|mediterranean|hellenistic|phoenician)\b/i,
'欧洲':/\b(italy|italian|france|french|england|english|britain|british|netherlands|dutch|germany|german|spain|spanish|portugal|portuguese|belgium|flemish|russia|russian|sweden|swedish|denmark|danish|norway|norwegian|austria|austrian|poland|polish|switzerland|europe)\b/i,
'非洲':/\b(africa|african|nigeria|nigerian|ghana|ghanaian|mali|malian|ethiopia|ethiopian|congo|congolese|ivory coast|cote d.ivoire|côte d.ivoire|morocco|moroccan|tunisia|tunisian|algeria|algerian|kenya|kenyan|tanzania|uganda|senegal|cameroon|zambia|madagascar)\b/i,
'美洲':/\b(peru|peruvian|mexico|mexican|united states|america|american|andes|andean|inca|moche|wari|chimu|maya|mayan|guatemala|guatemalan|bolivia|bolivian|brazil|brazilian|chile|chilean|colombia|colombian|panama|navajo|hopi|aztec|pre.columbian|ecuador|argentina)\b/i
};
const urls=['?q=textile&cc0&has_image=1&limit=500&skip=0','?q=textile&cc0&has_image=1&limit=500&skip=500','?q=textile&cc0&has_image=1&limit=500&skip=1000','?q=textile&cc0&has_image=1&limit=500&skip=1500','?q=textile&cc0&has_image=1&limit=500&skip=2000','?q=textile&cc0&has_image=1&limit=500&skip=2500','?q=textile&cc0&has_image=1&limit=500&skip=3000','?q=textile&cc0&has_image=1&limit=500&skip=3500'];
const summary=Object.fromEntries(Object.keys(groups).map(k=>[k,[]])), errors=[];
for(const path of urls){try{const r=await fetch(base+path,{signal:AbortSignal.timeout(50000)});if(!r.ok)throw Error('HTTP '+r.status);const data=await r.json();console.log('PAGE',path,'items',data.data?.length,'total',data.info?.total);
for(const v of data.data||[]){const culture=Array.isArray(v.culture)?v.culture.join(' '):String(v.culture||'');const match=Object.entries(groups).filter(([k,re])=>re.test(culture)).map(x=>x[0]);if(match.length===1&&v.images?.web?.url&&v.share_license_status==='CC0')summary[match[0]].push(v);}
}catch(e){errors.push(path+':'+String(e));}}
for(const [region,rows] of Object.entries(summary))console.log('REGION',region,'COUNT',rows.length,'EXAMPLE',JSON.stringify(rows.slice(0,3).map(x=>({id:x.id,title:x.title,culture:x.culture,department:x.department,description:(x.description||'').slice(0,100)}))));
console.log('ERRORS',JSON.stringify(errors));
