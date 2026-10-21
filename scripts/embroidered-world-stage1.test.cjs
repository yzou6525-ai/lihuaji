const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const templates=import('../assets/embroidered-world-ui.js');
const engine=import('../assets/motif-minigames-engine.js');
test('The approved game-world interaction uses six real landmarks, not six generic cards',async()=>{
 const {WORLD_SITES,worldMarkup}=await templates;
 assert.equal(WORLD_SITES.length,6);
 assert.deepEqual(WORLD_SITES.map(x=>x.id),['match3','link','jigsaw','color','studio','memory']);
 const view=worldMarkup({cleared:4,score:920});
 assert.equal((view.match(/data-park-open="/g)||[]).length,6);
 assert(view.includes('embroidery-world-map.svg'));
 assert(view.includes('梨花绣田'));
 assert(view.includes('东方染坊'));
 assert(view.includes('可横向探索'));
 assert(!view.includes('park-game-card'),'Must not fall back to old web card grid');
});
test('Match-three garden is a scenic route containing all 20 original progress levels',async()=>{
 const {gardenMarkup,WORLD_STAGE_POINTS}=await templates;
 const {newParkSave}=await engine;const save=newParkSave();save.results.match3={1:{score:920,stars:3}};
 const p=gardenMarkup({save,available:2,level:2,styleOptions:'<option value="">全部</option>',regionOptions:'<option value="">全部</option>'});
 assert.equal(WORLD_STAGE_POINTS.length,20);
 assert.equal((p.match(/data-park-level="/g)||[]).length,20);
 assert.equal((p.match(/class="world-stage-node/g)||[]).length,20);
 assert.equal((p.match(/disabled/g)||[]).length,18);
 assert(p.includes('第 02 关'));
 assert(p.includes('★★★'));
 assert(p.includes('id="park-start"'));
 assert(p.includes('park-region'));
 assert(p.includes('park-style'));
 assert(p.includes('park-query'));
 assert(p.includes('不是')===false);
});
test('Match-three progress and stars use real stage score, no simulated rewards',async()=>{
 const {missionProgress}=await templates;
 const html=missionProgress(2,320,14,560);
 assert(html.includes('57%'));
 assert(html.includes('320'));
 assert(html.includes('14'));
 assert(html.includes('560'));
});
test('Original six-location illustrations and world style files are part of app and brand',()=>{
 const world=fs.readFileSync(path.resolve(__dirname,'../assets/embroidery-world-map.svg'),'utf8');
 const styles=fs.readFileSync(path.resolve(__dirname,'../assets/embroidered-world.css'),'utf8');
 const host=fs.readFileSync(path.resolve(__dirname,'../assets/motif-game-park.js'),'utf8');
 assert(world.includes('viewBox="0 0 1400 800"'));
 assert(world.includes('url(#water)'));
 assert(world.includes('roof'));
 assert(styles.includes('#F8F6EF'));
 assert(styles.includes('#C95A4A'));
 assert(host.includes("import {worldMarkup,gardenMarkup,missionProgress,gardenRewardTotal,gardenRewardGain}"));
});

test('Flower points are idempotently earned from saved best stars, never farmed by retries',async()=>{
 const {rewardForStars,gardenRewardGain,gardenRewardTotal}=await templates;
 const {newParkSave,saveParkWin}=await engine;
 const initial=newParkSave(),first=saveParkWin(initial,'match3',1,500,1),best=saveParkWin(first,'match3',1,800,3),retry=saveParkWin(best,'match3',1,100,1);
 assert.equal(rewardForStars(0),0);
 assert.equal(rewardForStars(3),50);
 assert.equal(gardenRewardGain(initial,first,1),30);
 assert.equal(gardenRewardGain(first,best,1),20);
 assert.equal(gardenRewardGain(best,retry,1),0);
 assert.equal(gardenRewardTotal(retry),50);
});
