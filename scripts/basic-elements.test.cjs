const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const plan=read('content/basic-elements-plan-b.json'),batch=read('content/basic-elements-v1.json'),stats=read('content/library-stats.json');
const previous=[...read('content/world-motifs-cma.json').records,...read('content/world-motifs-cma-expansion.json').records,...read('content/world-motifs-aic.json').records],original=read('content/patterns.json');
test('Plan B reserves exactly 1000 real future motifs by 10 regions, six classes and three forms, not placeholder live cards',()=>{
 assert.equal(Object.values(plan.regions).reduce((a,b)=>a+b,0),1000);
 assert.equal(Object.keys(plan.regions).length,10);
 assert.equal(Object.values(plan.motifClasses).reduce((a,b)=>a+b,0),1000);
 assert.equal(Object.values(plan.formats).reduce((a,b)=>a+b,0),1000);
 assert.equal(plan.formats.single,800);
 assert.equal(plan.formats.repeatable,150);
 assert.equal(plan.formats.cornerConnector,50);
 assert.equal(plan.baselineRecords,2121);
 assert.equal(plan.afterTarget,3121);
 assert.equal(plan.policy.noPlaceholderCounting,true);
 assert.equal(stats.totalCatalogRecords,2121+batch.records.length);
 assert.notEqual(stats.totalCatalogRecords,3121,'Do not pretend 1000 planned elements are already available');
});
test('Independent SVG studies have distinct structural drawings, not color/scale clones or museum object photos',async()=>{
 assert.equal(batch.records.length,22);
 assert.equal(new Set(batch.records.map(x=>x.shapeSignature)).size,22);
 assert.equal(new Set(batch.records.map(x=>x.id)).size,22);
 assert.equal(new Set(batch.records.map(x=>x.region)).size,10);
 assert.equal(new Set([...original,...previous,...batch.records].map(x=>x.id)).size,1088+990+22);
 const {validateBasicElements}=await import('../assets/basic-elements-page.js');
 const out=validateBasicElements(batch,previous,original);
 assert.equal(out.count,22);
 for(const r of batch.records){
  const filename=path.join(root,r.image.replace(/^\.\//,''));
  const svg=fs.readFileSync(filename,'utf8');
  assert(svg.startsWith('<svg'));
  assert(svg.includes('viewBox="0 0 200 200"'));
  assert(svg.includes('<title>'));
  assert(!/javascript:|<script|<foreignObject|xlink:href|https?:\/\//i.test(svg.replace('http://www.w3.org/2000/svg','')));
  assert(svg.includes('fill="none"'));
  const shape=svg.replace(/<svg[^>]*><title>[^<]*<\/title>/,'').replace(/<\/svg>\s*$/,'').trim();
  assert.equal(crypto.createHash('sha256').update(shape).digest('hex'),r.shapeSignature);
  assert.equal(r.historicalOriginCertified,false);
  assert.equal(r.review.curatorialFaithfulnessVerified,false);
  assert(r.supportedUse.includes('SVG导出'));
 }
});
test('Fail closed on forged accession, duplicate vector geometry and foreign image paths',async()=>{
 const {validateBasicElements}=await import('../assets/basic-elements-page.js');
 let bad=structuredClone(batch);bad.records[0].sourceUrl='https://example.invalid/art/123';
 assert.throws(()=>validateBasicElements(bad,previous,original),/真实唯一馆藏来源/);
 bad=structuredClone(batch);bad.records[1].shapeSignature=bad.records[0].shapeSignature;
 assert.throws(()=>validateBasicElements(bad,previous,original),/几何结构/);
 bad=structuredClone(batch);bad.records[0].image='https://example.invalid/lotus.svg';
 assert.throws(()=>validateBasicElements(bad,previous,original),/路径/);
});
