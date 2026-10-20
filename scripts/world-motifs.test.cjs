const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),data=JSON.parse(fs.readFileSync(path.join(root,'content/world-motifs.json'),'utf8')),baseline=JSON.parse(fs.readFileSync(path.join(root,'content/patterns.json'),'utf8'));
const modulePromise=import('../assets/world-motifs-page.js');
test('Original 1088 assets are preserved; global archive is a nonduplicating new accession batch',async()=>{
 assert.equal(baseline.length,1088);
 const {validateWorldMotifs}=await modulePromise;
 const {rows,duplicates}=validateWorldMotifs(data,baseline);
 assert.equal(data.records.length,43);
 assert.equal(rows.length+duplicates.length,43);
 assert.equal(duplicates.length,0,'Curated objects must be new, not re-imported original Met art');
 const ids=new Set(rows.map(x=>x.museumObjectId));assert.equal(ids.size,43);
 assert.deepEqual(new Set(rows.map(x=>x.region)),new Set(['东亚邻邦','东南亚','南亚','中亚','波斯与西亚','埃及与地中海','欧洲','非洲','美洲']));
 assert(rows.every(x=>x.sourceUrl==='https://www.metmuseum.org/art/collection/search/'+x.museumObjectId));
 assert(rows.every(x=>x.originalTitle&&!x.originalTitle.includes('见原始页面')&&x.rightsVerifiedAt==='2026-10-20'));
});
test('World motif covers concrete cultural forms without inventing universal auspicious interpretations',()=>{
 const titles=data.records.map(x=>[x.title,x.region,x.culture].join(' ')).join(' ');
 for(const phrase of ['松鹤','胸背','棕榈叶','伊朗','伊兹尼克','古埃及','古希腊','意大利','美国','秘鲁'])assert(titles.includes(phrase),phrase);
 assert(data.records.some(x=>x.meaningStatus==='auspicious'));
 assert(data.records.every(x=>x.meaningStatus==='auspicious'||x.semanticScope.includes('不推定吉祥')));
 assert(data.records.every(x=>x.review.expertReviewed===false&&x.review.historicalOriginCertified===false));
 assert(!data.records.some(x=>x.image||x.thumbnail),'Unverified image URLs must not be embedded in source');
});
test('A museum image is shown only when official object identity, Public Domain and image domain all match',async()=>{
 const {verifyMetPatternImage}=await modulePromise,record=data.records.find(x=>x.museumObjectId===66209);
 const original={objectID:66209,title:record.originalTitle,isPublicDomain:true,primaryImageSmall:'https://images.metmuseum.org/CRDImages/as/web-large/abc.jpg',accessionNumber:'96.14.485',objectDate:'18th–19th century',culture:'Japan'};
 const verified=verifyMetPatternImage(record,original);
 assert.equal(verified.ok,true);assert.equal(verified.accession,'96.14.485');
 for(const bad of [
  {...original,objectID:66210},{...original,isPublicDomain:false},
  {...original,primaryImageSmall:'https://evil.invalid/forgery.jpg'},
  {...original,primaryImageSmall:'http://images.metmuseum.org/CRDImages/as/a.jpg'},
  {...original,title:''},{...original,primaryImageSmall:''}
 ])assert.equal(verifyMetPatternImage(record,bad).ok,false);
});
test('World motif batch refuses duplicate IDs, foreign source URLs and unreviewed cultural meaning',async()=>{
 const {validateWorldMotifs}=await modulePromise;
 const other=structuredClone(data);other.records[0].id=other.records[1].id;
 assert.throws(()=>validateWorldMotifs(other),/编号|重复/);
 const forged=structuredClone(data);forged.records[2].sourceUrl='https://not-met.example/motif';
 assert.throws(()=>validateWorldMotifs(forged),/原始链接/);
 const judgment=structuredClone(data);judgment.records[4].review.expertReviewed=true;
 assert.throws(()=>validateWorldMotifs(judgment),/文化意义边界/);
 const collision=[{sourceUrl:data.records[0].sourceUrl}];
 const result=validateWorldMotifs(data,collision);
 assert.equal(result.rows.length,42);assert.equal(result.duplicates.length,1);
});

test('Thirteen second-wave works are official unique records with cultural context and no cached unverified images',async()=>{
 const {validateWorldMotifs}=await modulePromise;
 const ids=[321378,321217,307991,318889,313152,448214,78206,876115,74589,682119,217229,446138,229248];
 const added=data.records.filter(x=>x.curationWave==='museum-origin-expansion-20261020');
 assert.equal(added.length,13);assert.deepEqual(added.map(x=>x.museumObjectId),ids);
 assert.equal(new Set(added.map(x=>x.museumObjectId)).size,13);
 for(const r of added){assert.equal(r.sourcePlatform,'The Met');assert.equal(r.imagePolicy,'on-demand-official-api-public-domain-only');assert.equal(r.review.expertReviewed,false);assert.equal(r.imageStatus,'awaiting-live-api-check');assert(!r.image&&!r.thumbnail);assert(r.semanticScope.includes('不推定吉祥'));}
 assert.equal(validateWorldMotifs(data,baseline).duplicates.length,0);
});
