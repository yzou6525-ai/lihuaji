const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {serve}=require('./ar-local-server.cjs');
const dir=path.resolve(__dirname,'../docs/game-park/validation');fs.mkdirSync(dir,{recursive:true});
(async()=>{let browser,server;const steps=[],errors=[];
try{
 const local=await serve();server=local.server;
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:1360,height:900},acceptDownloads:true});
 page.setDefaultTimeout(50000);page.on('pageerror',e=>errors.push(e.stack||e.message));
 const assetFailures=[];
 page.on('response',response=>{
  const pathname=new URL(response.url()).pathname;
  // Assert first-party game art only: external museum references may fail gracefully.
  if(response.status()>=400&&/\/assets\/(?:world-|pear-|game-stitched-motifs\/|basic-elements\/|motif-game-|embroidered-world)/.test(pathname)){
   assetFailures.push({status:response.status(),path:pathname});
  }
 });
 await page.goto(local.base+'#game',{waitUntil:'domcontentloaded'});
 await page.locator('#motif-game-park').waitFor();
 assert.equal(await page.locator('[data-park-open]').count(),6);
 await page.waitForFunction(()=>Boolean(document.querySelector('link[data-motif-park-brand]')?.sheet));
 assert.equal(await page.locator('.world-landmark').count(),6,'Six venues must be embedded in one scenic map');
 assert.equal(await page.locator('.park-game-card').count(),0,'Do not revert to six rectangular web cards');
 await page.locator('.world-landscape').waitFor();
 assert.equal(await page.locator('#world-immersive-toggle').count(),1,'Optional fullscreen is a real map control');
 const fullscreenSupported=await page.evaluate(()=>Boolean(document.fullscreenEnabled&&document.querySelector('#motif-game-park')?.requestFullscreen));
 if(fullscreenSupported){
  await page.locator('#world-immersive-toggle').click();
  await page.waitForFunction(()=>document.fullscreenElement?.id==='motif-game-park');
  await page.waitForFunction(()=>document.querySelector('#world-immersive-toggle')?.getAttribute('aria-pressed')==='true');
  await page.waitForFunction(()=>[...document.querySelectorAll('.world-venue-illustration')].every(img=>img.complete&&img.naturalWidth>0));
 await page.locator('.world-viewport').screenshot({path:path.join(dir,'00a-art-layered-viewport.png')});
  await page.screenshot({path:path.join(dir,'00b-immersive-world.png'),fullPage:false});
  await page.locator('#world-immersive-toggle').click();
  await page.waitForFunction(()=>document.fullscreenElement===null);
  await page.waitForFunction(()=>document.querySelector('#world-immersive-toggle')?.getAttribute('aria-pressed')==='false');
 }

 assert.equal(await page.locator('.world-venue-illustration').count(),6,'Six separate 2.5D venue assets retain their live game buttons');
 await page.waitForFunction(()=>[...document.querySelectorAll('.world-venue-illustration')].every(img=>img.complete&&img.naturalWidth>0));
 const clickableVenues=await page.locator('.world-landmark').evaluateAll(nodes=>nodes.every(el=>!!el.dataset.parkOpen && getComputedStyle(el).pointerEvents!=='none'));
 assert(clickableVenues,'Architecture and plaque must remain genuine clickable entrances');
 await page.waitForFunction(()=>{const img=document.querySelector('.world-landscape');return img?.complete&&img.naturalWidth>0});
 await page.waitForFunction(()=>Boolean(document.querySelector('link[data-world-scene]')?.sheet));
 assert(await page.locator('.world-canvas').evaluate(node=>node.getBoundingClientRect().height>=500));
 assert(await page.locator('.world-silk-thread').count()===1);
 assert(await page.locator('.world-viewport').evaluate(el=>el.scrollWidth>=el.clientWidth));
 const scene=await page.locator('.world-landscape').evaluate(el=>({width:el.naturalWidth,height:el.naturalHeight}));
 assert(scene.width>0&&scene.height>0,'Illustrated world image must actually load');
 await page.screenshot({path:path.join(dir,'00-embroidered-world-panorama.png'),fullPage:true});
 const brandTokens=await page.locator('#motif-game-park').evaluate(el=>{
  const style=getComputedStyle(el);
  return {paper:style.getPropertyValue('--park-paper').trim(),celadon:style.getPropertyValue('--park-celadon').trim(),ink:style.getPropertyValue('--park-ink').trim(),cinnabar:style.getPropertyValue('--park-cinnabar').trim(),cardShadow:getComputedStyle(el.querySelector('.world-landmark')).boxShadow}
 });
 assert.equal(brandTokens.paper,'#F8F6EF');assert.equal(brandTokens.celadon,'#C8D6C9');
 assert.equal(brandTokens.ink,'#3F5A4F');assert.equal(brandTokens.cinnabar,'#C95A4A');
 assert.equal(brandTokens.cardShadow,'none','New scene entrance must be a sculptural illustration, not a rectangular web card');
 const venueDepth=await page.locator('.world-landmark-building').first().evaluate(el=>getComputedStyle(el).filter);
 assert(venueDepth!=='none','Separate illustrated garden sculpture needs perceptible visual depth');
 for(const name of ['match3','link','jigsaw','color','studio','memory'])assert.equal(await page.locator('[data-park-open="'+name+'"]').count(),1);
 await page.screenshot({path:path.join(dir,'01-six-games-hub.png'),fullPage:true});
 steps.push('Six real game cards lead into the original memory map and five distinct games');
 async function enter(mode){
  if(!await page.locator('#motif-game-park').count()){const hub=page.locator('#park-hub');if(await hub.count())await hub.click();else await page.locator('#park-back').click()}
  await page.locator('[data-park-open="'+mode+'"]').click();
  await page.locator('#park-game-selection').waitFor();
  assert.equal(await page.locator('[data-park-level="1"]').count(),1);
  assert(await page.locator('#park-start').isEnabled(),mode+' has sufficient authentic gallery materials');
  await page.locator('#park-start').click();
  await page.locator('#park-playing').waitFor({timeout:65000});
  assert.equal(await page.locator('#park-playing').getAttribute('data-park-mode'),mode);
 }
 await page.locator('[data-park-open="match3"]').click();
 await page.locator('#park-game-selection').waitFor();
 await page.waitForFunction(()=>Boolean(document.querySelector('link[data-pear-garden-stage]')?.sheet));
 const gardenArt=await page.locator('.world-garden-art').evaluate(el=>getComputedStyle(el).backgroundImage);
 assert(gardenArt.includes('pear-garden-scene.svg'),'Garden stage requires unique original orchard art rather than tiled world map');
 const artLoaded=await page.evaluate(()=>new Promise(resolve=>{const img=new Image();img.onload=()=>resolve(img.naturalWidth>=1200&&img.naturalHeight>=1500);img.onerror=()=>resolve(false);img.src='./assets/pear-garden-scene.svg'}));
 assert(artLoaded,'2.5D bespoke pear scene must load in the actual browser');
 await page.screenshot({path:path.join(dir,'06-pear-garden-dedicated-scene.png'),fullPage:true});
 await page.waitForFunction(()=>Boolean(document.querySelector('link[data-world-scene]')?.sheet));
 assert.equal(await page.locator('.world-stage-node').count(),20,'First garden has real scrolling stage nodes');
 assert.equal(await page.locator('.park-level-grid').count(),0,'No button matrix in the primary game');
 const focus=await page.locator('.world-garden-screen').evaluate(el=>{
  const node=el.querySelector('.world-stage-node.chosen'),a=node.getBoundingClientRect(),b=el.getBoundingClientRect();
  return {visible:a.top>=b.top-15&&a.bottom<=b.bottom+15,scrollTop:el.scrollTop,mapHeight:el.scrollHeight,viewportHeight:el.clientHeight}
 });
 assert(focus.visible,'New users must actually see the current challenge inside garden map');
 assert.equal(await page.locator('[data-chapter-page]').count(),2,'Both ten-stage chapter pages are accessible');
 assert.equal(await page.locator('.world-stage-node:visible').count(),10,'Reference frame shows ten real stage controls at a time');
 await page.screenshot({path:path.join(dir,'01-embroidered-garden-first-stage.png'),fullPage:true});
 assert(await page.locator('#park-start').isEnabled());
 await page.locator('#park-start').click();
 await page.locator('#park-playing').waitFor({timeout:65000});
 assert.equal(await page.locator('#park-playing').getAttribute('data-park-mode'),'match3');
 assert.equal(await page.locator('.world-match-battle').count(),1,'Real match battle must live in scenic chapter');
 await page.waitForFunction(()=>Boolean(document.querySelector('link[data-pear-match-scene]')?.sheet));
 assert.equal(await page.locator('.world-match-story').count(),1,'Match-three has an independent chapter scene');
 assert.equal(await page.locator('.world-match-task').count(),1,'Real mission board is part of the game scene');
 assert.equal(await page.locator('.world-match-wood-frame').count(),1,'Carved embroidery board frame is a separate scene layer');
 const frameLoaded=await page.locator('.world-match-wood-frame').evaluate(img=>img.complete&&img.naturalWidth>0);
 assert(frameLoaded,'The woodwork SVG must actually render in Chrome');
 const textileLayer=await page.locator('.park-match-tile .park-piece-paper').first().evaluate(el=>getComputedStyle(el,'::before').backgroundImage);
 assert(textileLayer.includes('pear-match-silk-weave.svg'),'Each interactive tile should wear its own independent woven textile texture');
 const fabricLoaded=await page.evaluate(()=>new Promise(resolve=>{
  const img=new Image();img.onload=()=>resolve(img.naturalWidth===192&&img.naturalHeight===192);
  img.onerror=()=>resolve(false);img.src='./assets/pear-match-silk-weave.svg';
 }));
 assert(fabricLoaded,'Fabric material must load at intrinsic 192x192 rather than becoming a blank overlay');
 assert.equal(await page.locator('#park-match-grid').getAttribute('data-match-phase'),'idle');
 assert.equal(await page.locator('#park-match-grid').getAttribute('aria-busy'),'false');
 assert.equal(await page.locator('.world-match-garden-depth img').count(),1,'Workshop architecture must be an independent SVG layer');
 assert.equal(await page.locator('.world-match-garden-foreground img').count(),1,'Pear blossom foreground must be an independent SVG layer');
 await page.waitForFunction(()=>[...document.querySelectorAll('.world-match-garden-depth img,.world-match-garden-foreground img')].every(img=>img.complete&&img.naturalWidth===1440&&img.naturalHeight===860));
 const sceneLayers=await page.locator('.world-match-battle').evaluate(el=>({
  near:getComputedStyle(el.querySelector('.world-match-garden-foreground')).pointerEvents,
  far:getComputedStyle(el.querySelector('.world-match-garden-depth')).pointerEvents,
  tileTop:document.elementFromPoint(...(()=>{const box=el.querySelector('[data-match-tile]').getBoundingClientRect();return [box.x+box.width/2,box.y+box.height/2]})())?.closest('[data-match-tile]')!==null
 }));
 assert(sceneLayers.near==='none'&&sceneLayers.far==='none','Decorations must never intercept any click');
 assert(sceneLayers.tileTop,'Actual tiles must remain pointer-hit-testable through every art layer');

 assert.equal(await page.locator('#world-match-mission').count(),1);
 assert.equal(await page.locator('.world-match-track').count(),1);
 await page.locator('.park-match-tile').first().waitFor();
 assert.equal(await page.locator('.park-match-tile').count(),36);
 const spritePaths=await page.locator('.park-match-tile img').evaluateAll(nodes=>[...new Set(nodes.map(n=>n.getAttribute('src')))]);
 assert.equal(spritePaths.length,6,'Six distinct traceable source motifs per game');
 assert(spritePaths.every(x=>x.includes('/game-stitched-motifs/')),'All six default Match3 sprites must use original SVG-derived stitched layers');
 await page.waitForFunction(()=>[...document.querySelectorAll('.park-match-tile img')].every(img=>img.complete&&img.naturalWidth>0));
 const sampleSprite=await page.locator('.park-match-tile img').first().evaluate(img=>({w:img.naturalWidth,h:img.naturalHeight}));
 assert(sampleSprite.w>=200&&sampleSprite.h>=200,'Stitched motif must remain a full-resolution independent SVG');

 assert.equal(await page.locator('.park-guide-reference .park-guide-swatches img').count(),6);
 const motifTileMetrics=await page.locator('.world-match-experience .park-guide-swatches span').evaluateAll(items=>items.map(el=>({width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height})));
 assert.equal(motifTileMetrics.length,6);
 assert(motifTileMetrics.every(x=>x.width<110&&x.height<110),'Pattern atlas icons must remain game-token size, never expanded into posters');
 const battleMetrics=await page.locator('.world-match-battle').evaluate(el=>{
  const a=el.getBoundingClientRect(),guide=el.querySelector('.park-game-guide').getBoundingClientRect();
  const grid=el.querySelector('#park-match-grid').getBoundingClientRect();
  const tile=el.querySelector('.park-match-tile').getBoundingClientRect();
  return {width:a.width,height:a.height,guideHeight:guide.height,boardWidth:grid.width,tileWidth:tile.width}
 });
 assert(battleMetrics.height<=900,'Desktop battle must fit a game-stage-height scene, not a scrolling document: '+JSON.stringify(battleMetrics));
 assert(battleMetrics.guideHeight<=120,'Game guide must be a compact instrument strip: '+JSON.stringify(battleMetrics));
 assert(battleMetrics.tileWidth>=48,'Widescreen motif tokens must remain readable and clickable');
 assert(battleMetrics.width/battleMetrics.height>=1.43,'Scene must have a landscape composition: '+JSON.stringify(battleMetrics));
 assert.equal(await page.locator('.park-piece-mark').count(),36);
 assert((await page.locator('.park-game-guide').innerText()).includes('先'));
 await page.locator('#park-match-hint').click();
 await page.evaluate(()=>{
  window.__matchStagesObserved=[];
  window.__threadTrailMetrics={maxEdges:0,maxFlowers:0,blocked:false};
  const board=document.querySelector('#park-match-grid');
  const observer=new MutationObserver(()=>{
   const trails=board.querySelector('.world-match-thread-trails');
   if(trails){
    const metrics=window.__threadTrailMetrics;
    metrics.maxEdges=Math.max(metrics.maxEdges,trails.querySelectorAll('.world-match-thread-stitch path').length);
    metrics.maxFlowers=Math.max(metrics.maxFlowers,trails.querySelectorAll('.world-match-thread-petals g').length);
    metrics.blocked||=getComputedStyle(trails).pointerEvents!=='none';
   }
   const phase=board.dataset.matchPhase;
   if(phase && window.__matchStagesObserved.at(-1)!==phase)window.__matchStagesObserved.push(phase);
  });
  observer.observe(board,{attributes:true,attributeFilter:['data-match-phase']});
  window.__matchStageObserver=observer;
 });
 assert.equal(await page.locator('.park-match-tile.park-hint').count(),2,'A legitimate legal move is marked');
 await page.screenshot({path:path.join(dir,'04-match3-ivory-game-board.png'),fullPage:true});
 await page.locator('.world-match-battle').screenshot({path:path.join(dir,'04a-match3-compact-scene.png')});
 await page.screenshot({path:path.join(dir,'04b-match3-desktop-game-viewport.png'),fullPage:false});

 const dragTiles=await page.locator('.park-match-tile.park-hint').evaluateAll(nodes=>nodes.map(el=>Number(el.dataset.matchTile)));
 assert.equal(dragTiles.length,2,'Need a legitimate swap pair for real touch/pointer interaction');
 await page.locator('[data-match-tile="'+dragTiles[0]+'"]').scrollIntoViewIfNeeded();
 await page.waitForTimeout(120); // full-page screenshot may have scrolled the board out of view
 const [startBounds,endBounds]=await Promise.all(dragTiles.map(i=>page.locator('[data-match-tile="'+i+'"]').boundingBox()));
 assert(startBounds&&endBounds);
 const liveSilkSnapshot=page.locator('.world-match-thread-trails').waitFor({state:'attached',timeout:2500})
  .then(()=>page.locator('.world-match-battle').screenshot({path:path.join(dir,'04c-live-stitch-removal-frame.png'),timeout:4000}))
  .catch(()=>null); // Optional instant photograph; observer still asserts the real SVG path/flower nodes.
 await page.mouse.move(startBounds.x+startBounds.width/2,startBounds.y+startBounds.height/2);
 await page.mouse.down();
 await page.mouse.move(endBounds.x+endBounds.width/2,endBounds.y+endBounds.height/2,{steps:7});
 await page.mouse.up();
 await liveSilkSnapshot;
 const moved=await page.waitForFunction(()=>Boolean(document.querySelector('#park-result'))||Number(document.querySelector('#park-points')?.textContent)>0,null,{timeout:8000}).then(()=>true).catch(()=>false);
 if(!moved){const debug=await page.evaluate(()=>({score:document.querySelector('#park-points')?.textContent,
  remaining:document.querySelector('#park-detail')?.textContent,viewport:{h:innerHeight,w:innerWidth},
  board:document.querySelector('#park-match-grid')?.getBoundingClientRect().toJSON()}));
  throw new Error('Pointer swipe did not apply: '+JSON.stringify({startBounds,endBounds,debug}));}
 if(await page.locator('#park-playing').count()){
  const remaining=await page.locator('#park-detail').innerText();
  assert(/剩余\s*23\s*步/.test(remaining),'One real swipe should use exactly one step (24 → 23)');
 }
 const afterSwipeSelection=await page.locator('.park-match-tile.picked').count();
 console.log('MATCH_GESTURE_STATE',JSON.stringify({afterSwipeSelection,score:await page.locator('#park-points').count()?await page.locator('#park-points').textContent():null}));
 await page.waitForFunction(()=>document.querySelector('#park-match-grid')?.dataset.matchPhase==='idle'||document.querySelector('#park-result'),null,{timeout:12000});
 const observed=await page.evaluate(()=>window.__matchStagesObserved||[]);
 const silkMetrics=await page.evaluate(()=>window.__threadTrailMetrics);
 assert(silkMetrics.maxEdges>=2,'At least two authentic stitch segments must link three actually matched motif tiles: '+JSON.stringify(silkMetrics));
 assert(silkMetrics.maxFlowers>=3,'Matched tiles must emit restrained pear-flower glints: '+JSON.stringify(silkMetrics));
 assert(!silkMetrics.blocked,'Floss trail SVG must never intercept a tile press');
 steps.push('Visual silk feedback: real match indices produce ≥2 stitch lines, ≥3 flower glints, with no input overlay');
 for(const phase of ['swap','match','clear','fall','idle'])assert(observed.includes(phase),'Real match animation phase was not displayed: '+phase+'; saw '+observed.join(','));
 // A legal random first move can cascade straight into a victory. Start a
 // fresh real round for subsequent keyboard checks rather than querying a
 // board that correctly disappeared into the result screen.
 if(await page.locator('#park-result').count()){
  await page.locator('#park-retry').click();
  await page.locator('#park-match-grid').waitFor();
 }
 const boardIdle=await page.locator('#park-match-grid').getAttribute('aria-busy');
 assert.equal(boardIdle,'false','Board must unlock after all actual gravity stages');
 steps.push('Match-three: mouse swipe visibly swaps, clears, refills, returns to idle and uses exactly one step');

 // Native keyboard access must survive tile rerenders after selection.
 await page.locator('[data-match-tile="0"]').focus();
 await page.keyboard.press('Enter');
 assert.equal(await page.locator('.park-match-tile.picked').count(),1,'Keyboard Enter must select one actual motif');
 assert.equal(await page.evaluate(()=>document.activeElement?.dataset.matchTile),'0','Repainting the selection must not lose keyboard focus');
 await page.keyboard.press('ArrowRight');
 assert.equal(await page.evaluate(()=>document.activeElement?.dataset.matchTile),'1','Right arrow must focus the adjacent motif');
 await page.keyboard.press('Escape');
 assert.equal(await page.locator('.park-match-tile.picked').count(),0,'Escape must clear an unfinished swap');
 assert.equal(await page.evaluate(()=>document.activeElement?.dataset.matchTile),'1','Canceling selection must preserve keyboard focus');
 steps.push('Keyboard: Enter selects a true tile, arrow keys navigate, Escape cancels and focus survives DOM repaint');

 // Verify changing control methods does not break native mouse dragging.
 await page.locator('#park-match-hint').click();
 const keyboardThenMouse=await page.locator('.park-match-tile.park-hint').evaluateAll(nodes=>nodes.map(el=>Number(el.dataset.matchTile)));
 assert.equal(keyboardThenMouse.length,2);
 await page.locator('[data-match-tile="'+keyboardThenMouse[0]+'"]').scrollIntoViewIfNeeded();
 const nextRects=await Promise.all(keyboardThenMouse.map(id=>page.locator('[data-match-tile="'+id+'"]').boundingBox()));
 const pointsBeforeHybrid=Number(await page.locator('#park-points').innerText());
 assert(nextRects.every(Boolean));
 await page.mouse.move(nextRects[0].x+nextRects[0].width/2,nextRects[0].y+nextRects[0].height/2);
 await page.mouse.down();
 await page.mouse.move(nextRects[1].x+nextRects[1].width/2,nextRects[1].y+nextRects[1].height/2,{steps:7});
 await page.mouse.up();
 const hybridPassed=await page.waitForFunction(oldScore=>{
   const result=document.querySelector('#park-result');
   if(result){
    // Completing a genuine second cascade can win instantly, unmounting play HUD.
    return Number(result.querySelector('.world-result-score strong')?.textContent)>oldScore;
   }
   return Number(document.querySelector('#park-points')?.textContent)>oldScore &&
    document.querySelector('#park-match-grid')?.dataset.matchPhase==='idle';
  },pointsBeforeHybrid,{timeout:12000}).then(()=>true).catch(()=>false);
  if(!hybridPassed){
   const hitState=await page.evaluate(ids=>({
    scroll:{x:scrollX,y:scrollY},viewport:{w:innerWidth,h:innerHeight},
    result:Boolean(document.querySelector('#park-result')),
    resultScore:document.querySelector('.world-result-score strong')?.textContent,
    matchPhase:document.querySelector('#park-match-grid')?.dataset.matchPhase,
    score:document.querySelector('#park-points')?.textContent,
    hint:ids.map(id=>{
     const el=document.querySelector('[data-match-tile="'+id+'"]'),r=el?.getBoundingClientRect();
     const hit=r&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
     return {id,bounds:r?.toJSON(),hit:hit?.outerHTML?.slice(0,180),class:el?.className}
    })
   }),keyboardThenMouse);
   console.error('MATCH_HYBRID_HIT_DEBUG',JSON.stringify(hitState));
  }
  assert(hybridPassed,'A keyboard Enter/Escape sequence must not prevent the next physical mouse drag');
 steps.push('Mixed controls: real mouse drag still scores after keyboard Enter/Arrow/Escape sequence');


 for(let turn=0;turn<21&&!await page.locator('#park-result').count();turn++){
  await page.waitForFunction(()=>document.querySelector('#park-result')||document.querySelector('#park-match-grid')?.dataset.matchPhase==='idle',null,{timeout:12000});
  const move=await page.locator('.park-match-tile').evaluateAll(nodes=>{
   const tiles=nodes.map(n=>n.querySelector('img').getAttribute('src')),ids=[...new Set(tiles)],board=tiles.map(x=>ids.indexOf(x)),w=6;
   const matched=arr=>{for(let i=0;i<36;i++){let r=Math.floor(i/w),c=i%w;if(c<4&&arr[i]===arr[i+1]&&arr[i]===arr[i+2])return true;if(r<4&&arr[i]===arr[i+6]&&arr[i]===arr[i+12])return true}return false};
   for(let i=0;i<36;i++)for(const j of [i+1,i+6]){if(j>=36||Math.abs(Math.floor(j/6)-Math.floor(i/6))+Math.abs(j%6-i%6)!==1||board[i]===board[j])continue;let swapped=board.slice();[swapped[i],swapped[j]]=[swapped[j],swapped[i]];if(matched(swapped))return[i,j]}return null;
  });
  assert(move,'Match3 playfield should have a legal move');
  await page.locator('[data-match-tile="'+move[0]+'"]').click();
  await page.locator('[data-match-tile="'+move[1]+'"]').click();
  await page.waitForFunction(()=>document.querySelector('#park-result')||document.querySelector('#park-match-grid')?.dataset.matchPhase==='idle',null,{timeout:12000});
 }
 if(!await page.locator('#park-result').count()){
  const why=await page.evaluate(()=>({score:document.querySelector('#park-points')?.textContent,
    detail:document.querySelector('#park-detail')?.textContent,selected:document.querySelectorAll('.park-match-tile.picked').length,
    feedback:document.querySelector('#park-feedback')?.textContent,visibleTiles:document.querySelectorAll('.park-match-tile').length}));
  throw new Error('Match3 did not reach victory within test moves: '+JSON.stringify(why));
 }
 await page.locator('#park-result').waitFor();
 assert((await page.locator('#park-result').innerText()).includes('闯关成功'));
 assert((await page.locator('#park-result').innerText()).includes('绣点 +'),'Victory must disclose the actual earned points');
 assert.equal(await page.locator('.world-result-ledger').count(),1,'Real victory totals are presented on a separate embroidery ledger');
 const victoryLedger=await page.locator('.world-result-ledger').innerText();
 assert(victoryLedger.includes('实际得分')&&victoryLedger.includes('星级评定')&&victoryLedger.includes('本次绣点'));
 const displayed=await page.locator('.world-result-star-set').getAttribute('aria-label');
 const earned=await page.locator('.world-result-star.is-earned').count();
 assert.equal(await page.locator('.world-result-star').count(),3,'Ceremony must always represent exactly three possible stars');
 assert.equal(displayed,'获得 '+earned+' 颗星','Displayed reward animation must equal the real star verdict');
 assert(earned>=1&&earned<=3,'Victory animation must award only real grade stars');
 steps.push('Match-three: actual legal adjacent swaps, cascades and winning point target');
 await page.screenshot({path:path.join(dir,'02-match3-result.png'),fullPage:true});
 await page.locator('.world-result').screenshot({path:path.join(dir,'02a-match3-victory-scene.png')});
 await page.locator('#park-next').click();
 await page.locator('#park-game-selection').waitFor();
 assert.equal(await page.locator('.world-stage-node.chosen').getAttribute('data-park-level'),'2','Winning flows back to next playable spot on illustrated map');
 const firstWin=await page.evaluate(()=>JSON.parse(localStorage.getItem('lihuaji.motif-park.v1')));
 assert(firstWin?.results?.match3?.[1]?.stars>=1,'First victory must persist a real saved star grade immediately');
 steps.push('First victory: persistent star grade recorded before the user navigates anywhere');
 const routeProgress=await page.locator('.world-garden-route-lit').getAttribute('style');
 assert(routeProgress.includes('5 100'),'Successful first stage visibly lights one twentieth of silk road');
 await page.locator('#park-back').click();
 await enter('link');
 assert.equal(await page.locator('.park-link-tile').count(),36);
 assert.equal(await page.locator('.park-guide-swatches img').count(),8);
 assert((await page.locator('.park-game-guide').innerText()).includes('最多'));
 await page.locator('#park-link-hint').click();
 assert.equal(await page.locator('.park-link-tile.park-hint').count(),2);
 await page.screenshot({path:path.join(dir,'05-linkup-ivory-game-board.png'),fullPage:true});
 for(let i=0;i<36;i+=2){
  await page.locator('[data-link-tile="'+i+'"]').click();
  await page.locator('[data-link-tile="'+(i+1)+'"]').click();
 }
 await page.locator('#park-result').waitFor();
 assert((await page.locator('#park-result').innerText()).includes('闯关成功'));
 steps.push('Linkup: clear all 18 real tile pairs under two-turn path constraint');
 await page.locator('#park-hub').click();
 await enter('jigsaw');
 assert.equal(await page.locator('[data-jigsaw-slot]').count(),9);
 for(let i=0;i<9;i++){
  if(await page.locator('#park-result').count())break;
  const pos=await page.locator('[data-jigsaw-slot]').evaluateAll(nodes=>nodes.map(n=>n.style.backgroundPosition));
  const pieces=pos.map(s=>{let [xs,ys]=s.split(' ');return Math.round(parseFloat(xs)/50)+Math.round(parseFloat(ys)/50)*3});
  if(pieces[i]===i)continue;
  const j=pieces.indexOf(i);
  assert(j>=0);await page.locator('[data-jigsaw-slot="'+i+'"]').click();await page.locator('[data-jigsaw-slot="'+j+'"]').click();
 }
 await page.locator('#park-result').waitFor();
 assert((await page.locator('#park-result').innerText()).includes('闯关成功'));
 steps.push('Jigsaw: swap shuffled artwork tiles into correct locations to complete real motif image');
 await page.locator('#park-hub').click();
 await page.locator('[data-park-open="color"]').click();
 await page.locator('#park-game-selection').waitFor();
 await page.waitForFunction(()=>!document.querySelector('#park-start')?.disabled,{timeout:65000});
 await page.locator('#park-start').click();
 await page.locator('#park-playing').waitFor({timeout:65000});
 await page.locator('#park-color-canvas svg > text').first().waitFor();
 const colors=await page.locator('#park-color-canvas svg > text').allTextContents();
 assert(colors.length>=2);
 for(let i=0;i<colors.length;i++){
  await page.locator('[data-color-choice="'+(Number(colors[i])-1)+'"]').click();
  await page.locator('[data-paint-part="'+i+'"]').evaluate(el=>el.dispatchEvent(new MouseEvent('click',{bubbles:true})));
 }
 await page.locator('#park-result').waitFor();
 assert((await page.locator('#park-result').innerText()).includes('闯关成功'));
 steps.push('Color studio: original standalone SVG regions, numeric palette choices and complete real coloring round');
 await page.locator('#park-hub').click();
 await page.locator('[data-park-open="studio"]').click();
 await page.locator('#park-game-selection').waitFor();
 await page.waitForFunction(()=>!document.querySelector('#park-start')?.disabled,{timeout:65000});
 await page.locator('#park-start').click();
 await page.locator('#park-playing').waitFor();
 assert((await page.locator('[data-studio-add]').count())>=3);
 for(let i=0;i<3;i++)await page.locator('[data-studio-add="'+i+'"]').click();
 assert.equal(await page.locator('[data-studio-item]').count(),3);
 await page.locator('#park-studio-rotate').click();
 const download=page.waitForEvent('download');
 await page.locator('#park-studio-download').click();
 const downloaded=await download;assert(downloaded.suggestedFilename().endsWith('.png'));
 await page.locator('#park-studio-finish').click();
 await page.locator('#park-result').waitFor();
 assert((await page.locator('#park-result').innerText()).includes('闯关成功'));
 steps.push('Composition studio: add, rotate, arrange, export actual PNG and complete an original composition');
 await page.locator('#park-hub').click();
 const save=await page.evaluate(()=>JSON.parse(localStorage.getItem('lihuaji.motif-park.v1')));
 for(const mode of ['match3','link','jigsaw','color','studio'])assert(save.results[mode]?.[1]?.stars>0,'Saved win for '+mode);
 await page.reload({waitUntil:'domcontentloaded'});await page.locator('#motif-game-park').waitFor();
 await page.locator('[data-park-open="match3"]').click();
 await page.locator('[data-park-level="2"]').waitFor();assert(await page.locator('[data-park-level="2"]').isEnabled());
 assert.equal(await page.locator('.world-stage-node').count(),20,'All existing twenty Match3 stages remain accessible within the scenic garden');
 const reopenedBest=await page.evaluate(()=>JSON.parse(localStorage.getItem('lihuaji.motif-park.v1'))?.results?.match3?.[1]);
 assert(reopenedBest?.stars>=1,'Refresh must preserve earned stars, not only an unlocked button');
 assert.equal(reopenedBest.stars,firstWin.results.match3[1].stars,'Reload must not change previously won grade');
 // A fresh browser profile starts at stage one; saved achievements never cross profiles.
 const visitor=await browser.newContext({viewport:{width:390,height:844}});
 const visitorPage=await visitor.newPage();
 await visitorPage.goto(local.base+'#game',{waitUntil:'domcontentloaded'});
 await visitorPage.locator('[data-park-open="match3"]').waitFor();
 assert.equal(await visitorPage.evaluate(()=>localStorage.getItem('lihuaji.motif-park.v1')),null,'Another browser profile must not inherit progress');
 await visitorPage.locator('[data-park-open="match3"]').click();
 await visitorPage.locator('[data-park-level="2"]').waitFor();
 assert.equal(await visitorPage.locator('[data-park-level="2"]').isEnabled(),false,'Fresh player must not inherit previously unlocked levels');
 await visitor.close();
 steps.push('Reload preserves real stars; an independent browser profile keeps separate local progress');
 assert.equal(await page.locator('.park-level-grid').count(),0,'Match3 must have a winding garden instead of rectangular level matrix');
 await page.screenshot({path:path.join(dir,'06-embroidered-garden-stages.png'),fullPage:true});
 await page.locator('#park-back').click();
 const walletBeforeMemory=Number((await page.locator('.world-navbar-status').innerText()).match(/可用绣点\s*(\d+)/)?.[1]);
 assert(Number.isInteger(walletBeforeMemory),'Unified wallet must be visible in the game world');
 await page.locator('[data-park-open="memory"]').click();await page.locator('#motif-game-home').waitFor();
 assert.equal(await page.locator('.mg-route-node').count(),40);
 await page.locator('#motif-game-start').click();
 await page.locator('#motif-game-skip').waitFor({timeout:65000});
 // Play a real original memory round: the stage is first constructed from
 // real prepared motifs; the browser pairs the same loaded motif image URLs.
 const pairs=await page.locator('[data-game-card]').evaluateAll(buttons=>{
  const grouped={};
  for(const btn of buttons){
   const src=btn.querySelector('img')?.getAttribute('src')||'';
   (grouped[src]||=[]).push(Number(btn.dataset.gameCard));
  }
  return Object.values(grouped);
 });
 assert.equal(pairs.length,3,'Original level one must contain three genuine motif pairs');
 assert(pairs.every(pair=>pair.length===2),'Every memory motif must have exactly one match');
 await page.locator('#motif-game-skip').click();
 for(const pair of pairs){
  for(const index of pair)await page.locator('[data-game-card="'+index+'"]').click();
 }
 await page.locator('#motif-game-result').waitFor();
 assert.match(await page.locator('#motif-memory-earned-points').innerText(),/绣点\s*\+50/,'Original 40-stage game must award actual best-star credits');
 const recordedMemory=await page.evaluate(()=>JSON.parse(localStorage.getItem('lihuaji.motif-journey.v2')));
 assert.equal(recordedMemory.levels[1].stars,3);
 await page.locator('#motif-game-back').click();
 await page.locator('#park-memory-return').click();
 const walletAfterMemory=Number((await page.locator('.world-navbar-status').innerText()).match(/可用绣点\s*(\d+)/)?.[1]);
 assert.equal(walletAfterMemory-walletBeforeMemory,50,'Original memory victory must immediately credit exactly fifty spendable points');
 steps.push('Original 40-stage memory: truly complete level one, save three stars and credit fifty unified points');
 await page.setViewportSize({width:390,height:844});
 const mobileWorld=await page.locator('.world-viewport').evaluate(el=>{
  const before=el.scrollLeft;el.scrollLeft=200;return {before,after:el.scrollLeft,range:el.scrollWidth-el.clientWidth}
 });
 assert(mobileWorld.range>150,'Mobile users must be able to pan through a wider game world');
 assert(mobileWorld.after>mobileWorld.before,'Mobile game panorama must actually scroll sideways');
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
 await page.screenshot({path:path.join(dir,'03-mobile-six-games.png'),fullPage:true});
 // In an isolated browser acceptance session, seed prior passed records to
 // exercise stages 4 and 8 without grinding through seven real runs.
 await page.evaluate(()=>{
  const key='lihuaji.motif-park.v1',data=JSON.parse(localStorage.getItem(key));
  for(let n=2;n<=7;n++)data.results.match3[n]={score:800+n*100,stars:2};
  localStorage.setItem(key,JSON.stringify(data));
 });
 await page.reload({waitUntil:'domcontentloaded'});
 await page.locator('#motif-game-park').waitFor();
 await page.locator('[data-park-open="match3"]').click();
 await page.locator('[data-park-level="4"]').click();
 await page.locator('#park-start').click();
 await page.locator('[data-match-tile]').first().waitFor({timeout:65000});
 assert.equal(await page.locator('[data-match-tile]').count(),49,'Intermediate chapter should use actual 7x7 board');
 assert.equal(await page.locator('#park-match-grid').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),7);
 await page.locator('#park-back').click();
 await page.locator('[data-park-level="8"]').click();
 await page.locator('#park-start').click();
 await page.locator('[data-match-tile]').first().waitFor({timeout:65000});
 assert.equal(await page.locator('[data-match-tile]').count(),64,'Advanced chapter should use real 8x8 board');
 const mobileScene=await page.locator('#park-match-grid').evaluate(grid=>{
  const section=grid.closest('.world-match-battle');
  return {boardTop:grid.getBoundingClientRect().top+window.scrollY,
    boardHeight:grid.getBoundingClientRect().height,
    siteHeader:getComputedStyle(document.querySelector('#site-header')).display,
    guideRules:!!section?.querySelector('.world-match-mobile-how'),
    docWidth:document.documentElement.scrollWidth};
 });
 assert(mobileScene.boardTop<530,'Active mobile game must reach its playable board near the first screen: '+JSON.stringify(mobileScene));
 assert.equal(mobileScene.siteHeader,'none','Live phone game should hide redundant site header without hiding in-game back button');
 assert.equal(mobileScene.guideRules,true,'Mobile instructions must remain available on demand');
 const mobileHow=page.locator('.world-match-mobile-how');
 await mobileHow.locator('summary').click();
 assert.equal(await mobileHow.evaluate(el=>el.open),true,'Touch players must be able to reveal instructions');
 await mobileHow.locator('summary').click();
 assert.equal(await mobileHow.evaluate(el=>el.open),false,'Instructions can collapse to prioritise the game board');
 steps.push('390px mobile: actual 8x8 board is above the fold, original site header hidden, rules accessible on demand');
 assert.equal(await page.locator('#park-match-grid').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),8);
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'Advanced 8x8 board must fit 390px phone');
 assert(await page.locator('#bottom-nav').evaluate(el=>getComputedStyle(el).display==='none'),
  'While a phone game is active, the fixed website dock must not cover the playable board');
 const mobileTileWidth=await page.locator('[data-match-tile]').first().evaluate(el=>el.getBoundingClientRect().width);
 assert(mobileTileWidth>=28,'Advanced 8x8 phone board must keep individual tappable tiles');
 await page.screenshot({path:path.join(dir,'07-advanced-8x8-mobile.png'),fullPage:true});
 // Accessibility: reduced-motion users still get the exact same real match resolution.
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.locator('#park-match-hint').click();
 const phoneHint=await page.locator('.park-match-tile.park-hint').evaluateAll(nodes=>nodes.map(n=>Number(n.dataset.matchTile)));
 assert.equal(phoneHint.length,2,'A real 8x8 move must be available on mobile');
 await page.locator('[data-match-tile="'+phoneHint[0]+'"]').click();
 await page.locator('[data-match-tile="'+phoneHint[1]+'"]').click();
 await page.waitForFunction(()=>Number(document.querySelector('#park-points')?.textContent)>0&&document.querySelector('#park-match-grid')?.dataset.matchPhase==='idle',null,{timeout:12000});
 const phoneRemaining=await page.locator('#park-detail').innerText();
 assert(/剩余\s*21\s*步/.test(phoneRemaining),'Reduced-motion 8x8 game should apply exactly one real move');
 assert.equal(await page.locator('#park-match-grid').getAttribute('aria-busy'),'false');
 assert.equal(await page.locator('.world-match-thread-trails').count(),0,'Reduced-motion play skips all ornamental thread overlays');
 steps.push('390px mobile: reduced-motion accessibility still swaps, clears and refills a real 8x8 board');
 // CDP dispatches real browser touch gestures, rather than emulating two desktop clicks.
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.locator('#park-match-hint').click();
 const touchPair=await page.locator('.park-match-tile.park-hint').evaluateAll(nodes=>nodes.map(el=>Number(el.dataset.matchTile)));
 assert.equal(touchPair.length,2,'An additional legal 8x8 touch move must exist');
 await page.locator('[data-match-tile="'+touchPair[0]+'"]').scrollIntoViewIfNeeded();
 const [touchStart,touchEnd]=await Promise.all(touchPair.map(i=>page.locator('[data-match-tile="'+i+'"]').boundingBox()));
 assert(touchStart&&touchEnd,'Touch swipe tiles need real nonzero screen positions');
 const mid=rect=>({x:rect.x+rect.width/2,y:rect.y+rect.height/2});
 const a=mid(touchStart),b=mid(touchEnd),beforeTouch=Number(await page.locator('#park-points').textContent());
 const cdp=await page.context().newCDPSession(page);
 await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:a.x,y:a.y,id:1}]});
 for(let i=1;i<=6;i++)await cdp.send('Input.dispatchTouchEvent',{
  type:'touchMove',touchPoints:[{x:a.x+(b.x-a.x)*i/6,y:a.y+(b.y-a.y)*i/6,id:1}]
 });
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await page.waitForFunction(previous=>Number(document.querySelector('#park-points')?.textContent)>previous&&document.querySelector('#park-match-grid')?.dataset.matchPhase==='idle',beforeTouch,{timeout:12000});
 await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:false});
 await cdp.detach();
 const afterTouchMoves=await page.locator('#park-detail').innerText();
 assert(/剩余\s*20\s*步/.test(afterTouchMoves),'A genuine phone swipe must consume exactly one additional step');
 await page.screenshot({path:path.join(dir,'08-mobile-real-touch-swipe.png'),fullPage:true});
 steps.push('390px mobile: Chrome-emulated real touch drag scores, animates and uses precisely one step');
 // Small phones have less room than the 390px acceptance baseline. Keep the
 // complete 8x8 real board playable at 320/360 without page-wide horizontal scroll.
 for(const width of [320,360]){
  await page.setViewportSize({width,height:700});
  const compact=await page.locator('#park-match-grid').evaluate(el=>({
   columns:getComputedStyle(el).gridTemplateColumns.split(' ').length,
   minTile:Math.min(...[...el.querySelectorAll('.park-match-tile')].map(n=>n.getBoundingClientRect().width)),
   documentWidth:document.documentElement.scrollWidth,
   viewportWidth:innerWidth,
   boardVisible:el.getBoundingClientRect().height>0,
   backVisible:!!document.querySelector('#park-back')?.getBoundingClientRect().height
  }));
  assert.equal(compact.columns,8,'Small phone '+width+'px must retain eight actual columns');
  assert(compact.minTile>=24,'Touch tokens become unusably narrow on '+width+'px: '+JSON.stringify(compact));
  assert(compact.documentWidth<=compact.viewportWidth+2,'Page overflows at '+width+'px: '+JSON.stringify(compact));
  assert(compact.boardVisible&&compact.backVisible,'Game back button and real board must remain available: '+width+'px');
  if(width===320)await page.screenshot({path:path.join(dir,'09-compact-320px-match3.png'),fullPage:false});
 }
 steps.push('Small phones: 320px and 360px preserve 8x8 grid, tactile cells, back navigation and zero horizontal overflow');
 await page.setViewportSize({width:390,height:844});

 steps.push('Advanced difficulty genuinely escalates to 7x7 and 8x8, mobile layout stays usable');

 // Earned points -> persisted purchase -> actual in-game effect -> one-time use.
 // This uses the SAME actual completed levels played earlier in this run.
 await page.locator('#park-back').click();
 await page.locator('#park-game-selection').waitFor();
 await page.locator('#park-back').click();
 await page.locator('#motif-game-park').waitFor();
 assert.equal(await page.locator('#park-shop-open').count(),1,'Real points store must be reachable from the 6-region game world');
 await page.locator('#park-shop-open').click();
 await page.locator('#park-functional-shop').waitFor();
 const balanceStart=Number(await page.locator('#park-shop-balance').textContent());
 assert(balanceStart>=65,'Only actually earned stars pay for consumable items');
 await page.locator('[data-shop-buy="extra-moves"]').click();
 assert.equal(Number(await page.locator('#park-shop-balance').textContent()),balanceStart-35,'Purchase deducts exactly the posted 35 points');
 assert.equal(await page.locator('[data-shop-count="extra-moves"]').textContent(),'1','Bought item must enter inventory');
 await page.screenshot({path:path.join(dir,'10-real-earned-points-shop.png'),fullPage:true});
 await page.reload({waitUntil:'domcontentloaded'});
 await page.locator('#motif-game-park').waitFor();
 await page.locator('#park-shop-open').click();
 assert.equal(await page.locator('[data-shop-count="extra-moves"]').textContent(),'1','Inventory survives actual browser reload');
 assert.equal(Number(await page.locator('#park-shop-balance').textContent()),balanceStart-35,'Reload must not refund spent points');
 await page.locator('#park-shop-back').click();
 await page.locator('[data-park-open="match3"]').click();
 await page.locator('#park-game-selection').waitFor();
 await page.locator('#park-start').click();
 await page.locator('#park-match-extra-moves').waitFor({timeout:65000});
 assert.equal(await page.locator('#park-match-extra-moves').isEnabled(),true);
 const beforeBonusMoves=Number((await page.locator('#park-detail').textContent()).match(/剩余\s*(\d+)\s*步/)[1]);
 await page.locator('#park-match-extra-moves').click();
 const afterBonusMoves=Number((await page.locator('#park-detail').textContent()).match(/剩余\s*(\d+)\s*步/)[1]);
 assert.equal(afterBonusMoves-beforeBonusMoves,5,'Using a bought item changes actual playable turn count by 5');
 assert.equal(await page.locator('#park-match-extra-moves').isEnabled(),false,'The same item cannot be consumed twice');
 const usedMoves=await page.evaluate(()=>JSON.parse(localStorage.getItem('lihuaji.motif-store.v1')));
 assert.equal(usedMoves.events.filter(e=>e.item==='extra-moves'&&e.kind==='use').length,1);
 await page.locator('#park-back').click();
 await page.locator('#park-back').click();
 await page.locator('#park-shop-open').click();
 await page.locator('[data-shop-buy="extra-time"]').click();
 assert.equal(await page.locator('[data-shop-count="extra-time"]').textContent(),'1','Linkup item must enter the exact matching inventory');
 const afterTwoBuys=Number(await page.locator('#park-shop-balance').textContent());
 assert.equal(afterTwoBuys,balanceStart-65,'Each different purchase must deduct its own real posted price');
 await page.locator('#park-shop-back').click();
 await page.locator('[data-park-open="link"]').click();
 await page.locator('#park-game-selection').waitFor();
 await page.locator('#park-start').click();
 await page.locator('#park-link-extra-time').waitFor({timeout:65000});
 const secondsBefore=Number(await page.locator('#park-link-time').textContent());
 await page.locator('#park-link-extra-time').click();
 const secondsAfter=Number(await page.locator('#park-link-time').textContent());
 assert(secondsAfter-secondsBefore>=29&&secondsAfter-secondsBefore<=30,
  'Bought extra time must increase the actual timer by 30 seconds: '+secondsBefore+' to '+secondsAfter);
 assert.equal(await page.locator('#park-link-extra-time').isEnabled(),false);
 await page.locator('#park-back').click();
 await page.locator('#park-back').click();
 await page.locator('#park-shop-open').click();
 assert.equal(await page.locator('[data-shop-count="extra-time"]').textContent(),'0');
 assert.equal(await page.locator('[data-shop-count="extra-moves"]').textContent(),'0');
 assert.equal(Number(await page.locator('#park-shop-balance').textContent()),afterTwoBuys,
  'Actual item usage cannot create fake refunds');
 steps.push('True economy: five-mode star earnings, distinct 35/30 point purchases, reload persistence, five extra real moves, thirty real seconds, one-use stock and no refunds');

 assert.deepEqual(errors,[]);
 assert.deepEqual(assetFailures,[],'Essential first-party game images, scripts and CSS must never return HTTP errors');
 steps.push('Scores stored separately from original 40 memory levels, next mini-game level unlocks, and 390px mobile is overflow-free');
 const report={ok:true,steps,errors};fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2));
 console.log('PARK_ALL_SIX_GAMES_PASSED',JSON.stringify(report));
}catch(e){console.error('PARK_GAMES_FAILED',e.stack);fs.writeFileSync(path.join(dir,'failure.json'),JSON.stringify({error:e.stack,steps,errors},null,2));process.exitCode=1}
finally{await browser?.close();server?.close()}
})();
