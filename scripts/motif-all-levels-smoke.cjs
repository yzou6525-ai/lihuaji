// Browser-level inventory of EVERY numbered playable act, not a synthetic button count.
// This is a smoke test: all stages start and have real controls; full completion
// for each stage is tested independently by mode rules, not fabricated here.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {serve}=require('./ar-local-server.cjs');
const out=path.resolve(__dirname,'../docs/game-park/validation');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 let browser,server;
 const summary={ok:false,checked:[],errors:[],range:{match3:20,link:20,jigsaw:15,color:15,studio:15,memory:40}};
 try{
  const local=await serve();server=local.server;
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  page.setDefaultTimeout(45000);
  page.on('pageerror',err=>summary.errors.push(err.message));
  await page.goto(local.base+'#game',{waitUntil:'domcontentloaded'});
  await page.locator('#motif-game-park').waitFor();
  // Acceptance-only local browser context: earn neither coins nor real account
  // progression from these synthetic unlock fixtures.
  await page.evaluate(()=>{
   const stages={match3:20,link:20,jigsaw:15,color:15,studio:15};
   const results={};
   for(const [mode,count] of Object.entries(stages)){
    results[mode]={};
    for(let i=1;i<count;i++)results[mode][i]={score:600+i,stars:2};
   }
   localStorage.setItem('lihuaji.motif-park.v1',JSON.stringify({version:1,results}));
  });
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('#motif-game-park').waitFor();
  for(const [mode,last] of Object.entries({match3:20,link:20,jigsaw:15,color:15,studio:15})){
   await page.locator('[data-park-open="'+mode+'"]').click();
   await page.locator('#park-game-selection').waitFor();
   for(let level=1;level<=last;level++){
    if(mode==='match3')await page.locator('[data-chapter-page="'+Math.floor((level-1)/10)+'"]').click();
    if(mode!=='match3')await page.locator('[data-scene-page="'+Math.floor((level-1)/(mode==='link'?9:6))+'"]').click();
    const button=page.locator('[data-park-level="'+level+'"]');
    await button.click();
    await page.waitForFunction(()=>{const n=document.querySelector('#park-start');return n&&!n.disabled});
    await page.locator('#park-start').click();
    await page.locator('#park-playing').waitFor({timeout:65000});
    assert.equal(await page.locator('#park-playing').getAttribute('data-park-mode'),mode);
    let cells=0;
    if(mode==='match3'){
     cells=await page.locator('.park-match-tile').count();
     assert.equal(cells,level<=3?36:level<=7?49:64,'Match3 board level '+level);
     await page.locator('#park-match-hint').click();
     assert.equal(await page.locator('.park-match-tile.park-hint').count(),2,'Match3 legal move '+level);
    }else if(mode==='link'){
     cells=await page.locator('.park-link-tile').count();
     assert.equal(cells,36,'Linkboard '+level);
     await page.locator('#park-link-hint').click();
     assert.equal(await page.locator('.park-link-tile.park-hint').count(),2,'Linkup legal move '+level);
    }else if(mode==='jigsaw'){
     cells=await page.locator('.park-jigsaw-tile').count();
     assert.equal(cells,level<=5?9:level<=12?16:25,'Jigsaw level '+level);
    }else if(mode==='color'){
     cells=await page.locator('[data-paint-part]').count();
     assert(cells>=2,'Coloring must create real painted regions at '+level);
     await page.locator('[data-color-choice]').first().waitFor({timeout:10000});
     assert.equal(await page.locator('[data-color-choice]').count(),6,'Color palette must finish its requested animation frame');
    }else if(mode==='studio'){
     cells=await page.locator('[data-studio-add]').count();
     assert(cells>=3,'Workshop needs independently clickable motifs '+level);
     await page.locator('[data-studio-add="0"]').click();
     assert.equal(await page.locator('[data-studio-item]').count(),1,'Studio must add a real editable item '+level);
    }
    summary.checked.push({mode,level,cells});
    await page.locator('#park-back').click();
    await page.locator('#park-game-selection').waitFor();
   }
   await page.locator('#park-back').click();
   await page.locator('#motif-game-park').waitFor();
  }
  // A separate local browser fixture unlocks 40 memory stages only for testing:
  // it does not grant real rewards or mutate the user's original cloud/library data.
  await page.evaluate(()=>{
   const levels={};
   for(let i=1;i<40;i++)levels[i]={stars:2,score:600+i,seconds:25,moves:9};
   localStorage.setItem('lihuaji.motif-journey.v2',JSON.stringify({version:2,unlocked:40,levels,lastFree:null}));
  });
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('#motif-game-park').waitFor();
  await page.locator('[data-park-open="memory"]').click();
  await page.locator('.mg-route-node.selected').waitFor({timeout:65000});
  assert.equal(await page.locator('.mg-route-node').count(),40);
  for(let level=1;level<=40;level++){
   await page.locator('[data-scene-page="'+Math.floor((level-1)/6)+'"]').click();
   await page.locator('[data-game-level="'+level+'"]').click();
   await page.locator('#motif-game-start').click();
   await page.locator('#motif-game-playing').waitFor({timeout:65000});
   const cards=await page.locator('[data-game-card]').count();
   const expectedPairs=[3,4,6,8,10][Math.floor((level-1)/8)];
   assert.equal(cards,expectedPairs*2,'Original memory stage '+level+' must load its actual paired deck');
   const loaded=await page.locator('[data-game-card] img').evaluateAll(imgs=>imgs.every(img=>img.complete&&img.naturalWidth>0));
   assert(loaded,'Original memory stage '+level+' cannot render a broken motif asset');
   summary.checked.push({mode:'memory',level,cards});
   await page.locator('#motif-game-exit').click();
   await page.locator('#motif-game-home').waitFor();
  }
  assert.equal(summary.checked.length,125,'Every single one of the 125 levels must start actual gameplay');
  assert.equal(summary.errors.length,0,JSON.stringify(summary.errors));
  summary.ok=true;
  console.log('EVERY_GAME_LEVEL_STARTS',JSON.stringify({newStages:85,memoryStages:40,actualPlayableStages:125,modes:6}));
 }catch(error){console.error('GAME_LEVEL_COVERAGE_FAILED',error.stack);summary.errors.push(error.stack);process.exitCode=1}
 finally{
  fs.writeFileSync(path.join(out,'all-levels-report.json'),JSON.stringify(summary,null,2));
  await browser?.close();server?.close();
 }
})();
