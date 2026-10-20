const test=require('node:test'),assert=require('node:assert/strict');
const filterModule=import('../assets/library-filter-model.js');
test('Cultural regions unify explicit legacy aliases but preserve culturally ambiguous categories',async()=>{
 const {canonicalRegion,REGION_GROUPS}=await filterModule;
 const groups=REGION_GROUPS.flatMap(x=>x.regions);
 assert.equal(groups.filter(x=>!['藏地与喜马拉雅','其他文化与待细分'].includes(x)).length,10);
 assert.equal(new Set(groups).size,groups.length);
 for(const [before,after] of Object.entries({'东南亚织绣':'东南亚','南亚织绣':'南亚','中亚与丝路':'中亚','欧洲与其他传统':'其他文化与待细分','藏地与喜马拉雅':'藏地与喜马拉雅'})){
  assert.equal(canonicalRegion({region:before}),after);
 }
 assert.equal(canonicalRegion({region:'波斯与西亚'}),'波斯与西亚');
 assert.equal(canonicalRegion({region:'中国传统'}),'中国传统');
 assert.equal(canonicalRegion({region:''}),'其他文化与待细分');
});
test('Independent basics, legacy simpler patterns, compound patterns and museum originals are separate style filters',async()=>{
 const {matchesMotifStyle,filteredMotifs,STYLE_GROUPS}=await filterModule;
 const basic={id:'b',title:'莲花',region:'中国传统',collection:'basic',isBasicElement:true,motifClass:'花卉枝叶果实'};
 const traditional={id:'t',title:'几何团花',region:'南亚织绣',collection:'basic',tags:['几何与团花']};
 const compound={id:'c',title:'卷草花边',region:'欧洲与其他传统',collection:'archive'};
 const museum={id:'m',title:'Lotus flower tapestry border',region:'东南亚',collection:'archive',isWorldMotif:true,sourcePlatform:'CMA'};
 const all=[basic,traditional,compound,museum];
 assert.equal(STYLE_GROUPS.length,2);
 assert.deepEqual(filteredMotifs(all,{style:'element'}).map(x=>x.id),['b']);
 assert.deepEqual(filteredMotifs(all,{style:'basic'}).map(x=>x.id),['b','t']);
 assert.deepEqual(filteredMotifs(all,{style:'archive'}).map(x=>x.id),['c']);
 assert.deepEqual(filteredMotifs(all,{style:'museum'}).map(x=>x.id),['m']);
 assert.deepEqual(filteredMotifs(all,{region:'南亚'}).map(x=>x.id),['t']);
 assert.deepEqual(filteredMotifs(all,{region:'其他文化与待细分'}).map(x=>x.id),['c']);
 assert.deepEqual(filteredMotifs(all,{style:'floral',keyword:'lotus'}).map(x=>x.id),['m']);
 assert.deepEqual(filteredMotifs(all,{style:'geometry',region:'南亚'}).map(x=>x.id),['t']);
 assert.equal(matchesMotifStyle(basic,'border'),false);
 assert.equal(matchesMotifStyle({...basic,elementForm:'repeatable'},'border'),true);
 assert.deepEqual(filteredMotifs(all,{keyword:'unknown'}),[]);
 assert.equal(filteredMotifs(all,{}).length,all.length);
});
test('Region grouping and style matching never write into or reclassify original museum record fields',async()=>{
 const {canonicalRegion,filteredMotifs}=await filterModule;
 const source=Object.freeze({id:'test',region:'南亚织绣',title:'Lotus',culture:'India',collection:'archive',isWorldMotif:true});
 assert.equal(canonicalRegion(source),'南亚');
 assert.equal(filteredMotifs([source],{region:'南亚',style:'museum'}).length,1);
 assert.equal(source.region,'南亚织绣');
});
