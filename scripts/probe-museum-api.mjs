const q=['Central Asia','Uzbekistan','Turkmenistan','Afghanistan','Tajikistan','Sogdian','Samarkand','Silk Road','Bukhara','Turkestan'];
const base='https://api.artic.edu/api/v1/artworks/search';
for(const term of q){try{const u=base+'?q='+encodeURIComponent(term)+'&query[term][is_public_domain]=true&limit=50&fields=id,title,image_id,place_of_origin,classification_title,main_reference_number,is_public_domain,date_display,description';
const r=await fetch(u,{signal:AbortSignal.timeout(26000)});if(!r.ok)throw Error('HTTP '+r.status);
const d=await r.json();console.log('AIC',term,'total',d.pagination?.total,'imagePD',d.data?.filter(x=>x.image_id&&x.is_public_domain).length,'sample',JSON.stringify(d.data?.filter(x=>x.image_id).slice(0,4).map(x=>({id:x.id,title:x.title,origin:x.place_of_origin,classification:x.classification_title}))))}catch(e){console.log('AIC ERROR',term,String(e))}await new Promise(r=>setTimeout(r,1100))}
