import fs from 'node:fs';
const existing=JSON.parse(fs.readFileSync('content/patterns.json','utf8'));
const known=new Set(existing.flatMap(x=>[x.sourceUrl,x.sourceApiUrl,x.accession,x.museumObjectId,x.id].filter(Boolean).map(String)));
const terms=['Central Asia','Uzbekistan','Turkmenistan','Afghanistan','Khotan','Bukhara','Samarkand','Sogdian','Kazakhstan','Islamic art','Southeast Asia','Thailand','Indonesia','Philippines','Vietnam','Nigeria','Ghana','Morocco','African textiles'];
for(const term of terms){
 try{const u='https://openaccess-api.clevelandart.org/api/artworks/?q='+encodeURIComponent(term)+'&cc0&has_image=1&limit=250',r=await fetch(u,{signal:AbortSignal.timeout(35000)});if(!r.ok)throw Error('HTTP '+r.status);const j=await r.json();
 const newRows=(j.data||[]).filter(x=>!known.has(String(x.id))&&!known.has(x.url)&&!known.has(x.accession_number)&&x.share_license_status==='CC0'&&x.images?.web?.url);
 const types=Object.entries(newRows.reduce((a,x)=>(a[x.type||x.department]=(a[x.type||x.department]||0)+1,a),{})).sort((a,b)=>b[1]-a[1]).slice(0,7);
 console.log('QUERY',term,'total',j.info?.total,'freshCC0',newRows.length,'types',JSON.stringify(types),'cultureExamples',JSON.stringify(newRows.slice(0,3).map(x=>({id:x.id,title:x.title,culture:x.culture,type:x.type}))));
 }catch(e){console.log('ERROR',term,String(e))}
}
