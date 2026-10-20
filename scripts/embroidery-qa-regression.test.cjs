const {test}=require('node:test');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=relative=>JSON.parse(fs.readFileSync(path.join(root,relative),'utf8'));
const legacy=read('content/suxiu-knowledge.json'),sources=read('content/suxiu-sources.json'),wide=read('content/embroidery-world.json');
const imports=Promise.all([import('../assets/embroidery-evidence-coverage.js'),import('../assets/embroidery-knowledge.js'),import('../workers/embroidery-ai-worker.js')]);
const makeArchive=async()=>{
 const [,k]=await imports;const records=k.makeIndex(legacy,wide.records);
 const map=new Map(sources.filter(s=>s.verified).map(s=>[s.id,s]));
 for(const row of wide.records){map.set(row.source.url,{url:row.source.url,title:row.title,organization:row.source.title});for(const s of row.additionalSources||[])map.set(s.url,{...s,organization:s.title});}
 return {records,sources:map};
};
test('Relevant cultural questions retain evidence and citations across Su/Xiang/world/history',async()=>{
 const [guard,mod]=await imports,archive=await makeArchive();
 for(const question of [
  '苏绣和湘绣有什么区别？','苏绣起源于哪个朝代？','沈寿对苏绣的发展有什么影响？',
  '乱针绣创制年代有什么争议？','散套针怎么理解？','巴勒斯坦刺绣在什么名录里？'
 ]){
  const check=guard.assessEvidenceCoverage(question,archive.records);
  assert(check.allowed,question+' rejected: '+JSON.stringify(check));
  const answer=mod.evidenceReply(question,archive);
  assert(answer.records.length>0,question+' has no records');
  assert(answer.citations.length>0,question+' has no citations');
  assert(answer.answer.includes('不是大语言模型生成'),question+' loses mode disclosure');
 }
 const follow=mod.evidenceReply('那它们的历史呢？',archive,[{role:'user',content:'苏绣和湘绣有什么区别？'}]);
 assert.equal(follow.contextUsed,true);
 assert(follow.records.length);
});
test('No topical evidence: reject irrelevant or invented prize, unknown year, emperor, or Mars claim',async()=>{
 const [guard,mod,,]=await imports,archive=await makeArchive();
 for(const question of [
  '今天东京的天气如何？','2026年人民币汇率是多少？','2026年苏绣获得奥运金牌的选手是谁？',
  '苏绣在火星博览会获得什么金奖？','苏绣2030年才由谁创制？','谁是苏绣的明代皇帝？',
  '谁获得了2026年苏绣世界小姐冠军？'
 ]){
  const check=guard.assessEvidenceCoverage(question,archive.records);
  assert.equal(check.allowed,false,question+' unexpectedly accepted');
  const answer=mod.evidenceReply(question,archive);
  assert.equal(answer.records.length,0,question+' invented record');
  assert.equal(answer.citations.length,0,question+' invented citation');
 }
});
test('Worker refuses billable model use for unsupported topics even with valid bindings',async()=>{
 const [,,worker]=await imports;let modelCalls=0,fetchCalls=0;
 const fakeFetch=async url=>{fetchCalls++;return {ok:true,json:async()=>{
  if(url.includes('suxiu-knowledge'))return legacy;
  if(url.includes('suxiu-sources'))return sources;
  return wide;
 }}};
 const env={AI_ENABLED:'true',AI:{run:async()=>{modelCalls++;return {response:'来源〔1〕'}}},RATE_LIMITER:{limit:async()=>({success:true})},TOTAL_RATE_LIMITER:{limit:async()=>({success:true})},KNOWLEDGE_FETCH:fakeFetch};
 const request=question=>new Request('https://worker.example/api/embroidery/ask',{method:'POST',headers:{Origin:'https://yzou6525-ai.github.io','content-type':'application/json'},body:JSON.stringify({question})});
 const blank=await worker.default.fetch(request('苏绣在火星博览会获得什么金奖？'),env);
 assert.equal(blank.status,200);
 const noEvidence=await blank.json();
 assert.equal(noEvidence.mode,'insufficient-evidence');assert.equal(noEvidence.citations.length,0);
 assert.equal(modelCalls,0);assert(fetchCalls>0);
});
test('Worker accepts only source-numbered LLM responses and filters citations to actually used documents',async()=>{
 const [,,worker]=await imports;
 const trustedFetch=async url=>({ok:true,json:async()=>{
  if(url.includes('suxiu-knowledge'))return legacy;
  if(url.includes('suxiu-sources'))return sources;
  return wide;
 }});
 let reply='没有引文但是看似确定的结论';
 const env={AI_ENABLED:'true',AI:{run:async()=>({response:reply})},RATE_LIMITER:{limit:async()=>({success:true})},TOTAL_RATE_LIMITER:{limit:async()=>({success:true})},KNOWLEDGE_FETCH:trustedFetch};
 const request=()=>new Request('https://worker.example/api/embroidery/ask',{method:'POST',headers:{Origin:'https://yzou6525-ai.github.io','content-type':'application/json'},body:JSON.stringify({question:'苏绣和湘绣有什么区别？'})});
 const first=await worker.default.fetch(request(),env);
 assert.equal(first.status,200);
 assert.equal((await first.json()).mode,'insufficient-citations');
 reply='苏绣和湘绣是不同地方传统。〔1〕';
 const second=await worker.default.fetch(request(),env);
 assert.equal(second.status,200);
 const value=await second.json();
 assert.equal(value.mode,'ai-rag');assert.equal(value.usedRecordIds.length,1);
 assert(value.citations.length>=1&&value.citations.every(x=>x.url.startsWith('https://')));
 reply='不受约束的凭空编号〔99〕';
 assert.equal((await (await worker.default.fetch(request(),env)).json()).mode,'insufficient-citations');
});
test('Seven AR guide narrations match immutable cards and disclaimers',()=>{
 const scripts=read('content/ar-embroiderer-tours.json').entries,targets=read('assets/ar-assets/targets.json');
 assert.equal(scripts.length,targets.length);
 assert.deepEqual(new Set(scripts.map(s=>s.id)),new Set(targets.map(t=>t.id)));
 for(const row of scripts){
  assert(row.spoken.length>55&&row.spoken.length<450,row.id);
  assert(row.note&&/^\.\.\/#guide(?:\/[a-z0-9-]+)?$/.test(row.guideLink),row.id);
  assert(/并非|不代表|不是|不能|尚未|不等同/.test(row.spoken),row.id+' missing provenance limitation');
 }
 const ar=fs.readFileSync(path.join(root,'assets/ar-experience.js'),'utf8');
 assert(ar.includes('createARStoryGuide'));assert(ar.includes('embroidererGuide?.dispose()'));
 assert(ar.includes('embroidererGuide?.update(t)'));assert(ar.includes('embroidererGuide?.halt()'));
 assert.equal((ar.match(/new THREE.WebGLRenderer/g)||[]).length,1);
});
