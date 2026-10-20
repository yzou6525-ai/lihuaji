const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=s=>JSON.parse(fs.readFileSync(path.join(root,s),'utf8'));
const base=read('content/patterns.json'),met=read('content/world-motifs.json').records,cma=read('content/world-motifs-cma.json'),aic=read('content/world-motifs-aic.json'),extra=read('content/world-motifs-cma-expansion.json');
const cmaModule=import('../assets/world-motifs-cma.js'),aicModule=import('../assets/world-motifs-aic.js');
test('1088 immutable originals plus 43 Met and 450 source-checked two-museum references share one filterable library',async()=>{
 const c=await cmaModule,a=await aicModule;
 assert.equal(base.length,1088);assert.equal(met.length,43);
 assert.equal(cma.records.length,405);assert.equal(aic.records.length,45);
 assert.equal(c.validateCmaWorldMotifs(cma,[...base,...met]).rows.length,405);
 assert.equal(a.validateAicWorldMotifs(aic,[...base,...met,...cma.records]).rows.length,45);
 const counts={};for(const r of [...cma.records,...aic.records])counts[r.region]=(counts[r.region]||0)+1;
 assert.equal(Object.keys(counts).length,9);
 assert(Object.entries(counts).every(([region,count])=>count===50),JSON.stringify(counts));
 assert.equal(new Set([...base,...met,...cma.records,...aic.records].map(x=>x.id)).size,1581);
});
test('CMA image security fails closed for wrong IDs, license and foreign image URLs',async()=>{
 const {verifyCmaPatternImage}=await cmaModule;const r=cma.records[0];
 const art={id:r.museumObjectId,accession_number:r.accession,title:r.originalTitle,url:r.sourceUrl,share_license_status:'CC0',images:{web:{url:'https://openaccess-cdn.clevelandart.org/123/safe_web.jpg'}}};
 assert(verifyCmaPatternImage(r,{data:art}).ok);
 assert(!verifyCmaPatternImage(r,{data:{...art,id:0}}).ok);
 assert(!verifyCmaPatternImage(r,{data:{...art,share_license_status:'Copyrighted'}}).ok);
 assert(!verifyCmaPatternImage(r,{data:{...art,images:{web:{url:'https://phishing.invalid/image.jpg'}}}}).ok);
});
test('AIC IIIF public domain and origin verification is fail closed',async()=>{
 const {verifyAicPatternImage}=await aicModule;const r=aic.records[0],image_id='2d484387-2509-5e8e-2c43-22f9981972eb';
 const item={id:r.museumObjectId,title:r.originalTitle,main_reference_number:r.accession,image_id,is_public_domain:true,place_of_origin:r.culture};
 const api={data:item,config:{iiif_url:'https://www.artic.edu/iiif/2'}};
 assert(verifyAicPatternImage(r,api).ok);
 assert(!verifyAicPatternImage(r,{...api,data:{...item,is_public_domain:false}}).ok);
 assert(!verifyAicPatternImage(r,{...api,data:{...item,place_of_origin:'Iran'}}).ok);
 assert(!verifyAicPatternImage(r,{...api,config:{iiif_url:'https://evil.invalid/iiif/2'}}).ok);
});
test('Cultural meaning is explicitly unverified for every new museum image reference',()=>{
 for(const r of [...cma.records,...aic.records,...extra.records]){assert.equal(r.meaningStatus,'unverified');assert.equal(r.review.expertReviewed,false);assert(!r.thumbnail&&!r.image);assert(r.sourceUrl.startsWith('https://'));assert(r.semanticScope.includes('不推定吉祥'));}
});

test('Visible homepage and library counters reflect true separate source datasets',()=>{
 const stats=read('content/library-stats.json');
 assert.equal(stats.originalPatterns,base.length);
 assert.equal(stats.metMuseumReferences,met.length);
 assert.equal(stats.addedMuseumReferences,cma.records.length+aic.records.length+extra.records.length);
 assert.equal(stats.worldMuseumReferences,met.length+cma.records.length+aic.records.length+extra.records.length);
 assert.equal(stats.totalCatalogRecords,base.length+stats.worldMuseumReferences+stats.basicElementReferences);
 assert.equal(stats.basicElementReferences,22);
 assert.equal(stats.basicElementGoal,1000);
 assert.equal(stats.totalCatalogRecords,2143);
 assert(stats.totalCatalogRecords>2000);
 assert.equal(stats.latestBatchMuseumReferences,extra.records.length);
 assert.deepEqual(stats.addedByRegion,Object.fromEntries(Object.keys(stats.addedByRegion).map(name=>[name,[...cma.records,...aic.records,...extra.records].filter(x=>x.region===name).length])));
 assert.deepEqual(stats.latestBatchByRegion,extra.counts);
});

test('540 genuine additional museum originals are unique, region-grounded and keep all original sources intact',async()=>{
 const {validateCmaExpansionWorldMotifs}=await cmaModule;
 const prior=[...base,...met,...cma.records,...aic.records];
 const verified=validateCmaExpansionWorldMotifs(extra,prior);
 assert.equal(verified.rows.length,540);
 assert.equal(new Set([...prior,...verified.rows].map(x=>x.id)).size,2121);
 assert.deepEqual(verified.regions,extra.counts);
 assert.equal(verified.regions['中亚'],0,'Do not reclassify Persian objects as Central Asian');
 assert.equal(verified.regions['东南亚'],0,'Do not count undecorated Southeast Asian objects as motifs');
 assert(verified.rows.every(r=>!r.description.includes('smooth, undecorated surface')));
 assert(verified.rows.every(r=>r.sourceUrl.startsWith('https://clevelandart.org/art/')));
 const sources=[...cma.records,...extra.records];
 assert.equal(new Set(sources.map(r=>r.museumObjectId)).size,sources.length);
});
