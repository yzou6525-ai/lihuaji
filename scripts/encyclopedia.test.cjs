const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const wide=read('content/embroidery-world.json'),legacy=read('content/suxiu-knowledge.json'),sources=read('content/suxiu-sources.json');
const units=Promise.all([import('../assets/embroidery-knowledge.js'),import('./validate-embroidery-world.mjs'),import('../workers/embroidery-ai-worker.js')]);
test('Sourced global/Chinese embroidery dossiers are verified and cannot masquerade as expert-reviewed',async()=>{
 const [,validator]=await units;const report=validator.validateWorldEncyclopedia(wide);
 assert.equal(report.records,20);assert(report.sources>=10);
 assert(wide.records.some(x=>x.title.includes('湘绣'))&&wide.records.some(x=>x.title.includes('蜀绣'))&&wide.records.some(x=>x.title.includes('潮绣')));
 assert(wide.records.some(x=>x.title.includes('巴勒斯坦')));
 assert(wide.records.every(x=>x.reviewStatus==='source-paraphrased-not-expert-reviewed'));
});
test('Offline Q&A is source-backed retrieval, not a fabricated LLM conversation',async()=>{
 const [mod]=await units,archive={records:mod.makeIndex(legacy,wide.records),sources:new Map(sources.map(s=>[s.id,s]))};
 for(const x of wide.records)archive.sources.set(x.source.url,{title:x.title,url:x.source.url,organization:x.source.title});
 assert.equal(archive.records.length,legacy.length+wide.records.length);
 assert.equal(new Set(archive.records.map(x=>x.id)).size,archive.records.length);
 const result=mod.evidenceReply('苏绣和湘绣有什么区别？',archive);
 assert.equal(result.mode,'evidence');assert.match(result.answer,/湘绣/);
 assert(result.citations.some(x=>x.url.startsWith('https://www.ihchina.cn/')));
 assert(result.answer.includes('不是大语言模型生成'));
 const other=mod.evidenceReply('巴勒斯坦刺绣在什么名录里？',archive);
 assert(other.citations.some(x=>x.url.includes('ich.unesco.org')));
 const missing=mod.evidenceReply('zzqvxyz-will-never-match-78324',archive);
 assert.equal(missing.records.length,0);
});
test('New article categories and identity routing retain the original verified knowledge archive',async()=>{
 const [mod]=await units,rows=mod.makeIndex(legacy,wide.records);
 const su=mod.rankKnowledge(rows,'沈寿',{section:'suxiu'});assert(su.some(x=>x.title.includes('沈寿')));
 const four=mod.rankKnowledge(rows,'',{section:'four'});assert(four.length>=5);
 const world=mod.rankKnowledge(rows,'',{section:'world'});assert(world.length>=3);
 const exact=mod.rankKnowledge(rows,'湘绣');assert.equal(exact[0].title,'湘绣：湖南传统刺绣');
 const ids=rows.filter(x=>x.official).map(x=>x.id);
 assert.equal(ids.length,85);assert(ids.includes('stitch-tao')&&ids.includes('stitch-gun'));
});
test('Optional secure Worker cannot call AI without trusted origin or mandatory rate limit',async()=>{
 const [,,worker]=await units;
 const base='https://embroidery.test/api/embroidery/ask';
 const invalid=await worker.default.fetch(new Request(base,{method:'POST',headers:{Origin:'https://evil.example','content-type':'application/json'},body:JSON.stringify({question:'苏绣是什么'})}),{});
 assert.equal(invalid.status,403);
 const origin='https://yzou6525-ai.github.io';
 const req=new Request(base,{method:'POST',headers:{Origin:origin,'content-type':'application/json'},body:JSON.stringify({question:'苏绣是什么'})});
 const failClosed=await worker.default.fetch(req,{});assert.equal(failClosed.status,503);
 const preflight=await worker.default.fetch(new Request(base,{method:'OPTIONS',headers:{Origin:origin}}),{});assert.equal(preflight.status,204);
 assert.equal(preflight.headers.get('access-control-allow-origin'),origin);
 const corpus=worker.chooseEvidence('苏绣 湘绣 区别',{knowledge:legacy,sources},wide);
 assert(corpus.some(x=>x.title==='湘绣：湖南传统刺绣'));
 assert(corpus.some(x=>x.title==='苏绣'));
});
test('Guide and AR responsibilities are separated in source code',()=>{
 const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
 const ar=app.slice(app.indexOf('async function ar('),app.indexOf('function officialKnowledgeCard('));
 const guide=app.slice(app.indexOf('async function guide('),app.indexOf('function profile('));
 assert(!ar.includes('mountLearningPath')&&!ar.includes('mountVideoArchive')&&!ar.includes('mountStitchLab'));
 assert(ar.includes('ar-frame')&&ar.includes('camera-consent'));
 assert(guide.includes('mountEmbroideryEncyclopedia')&&guide.includes('mountLearningPath')&&guide.includes('mountVideoArchive')&&guide.includes('mountStitchLab'));
 assert(fs.existsSync(path.join(root,'assets/embroidery-encyclopedia.css')));
});
