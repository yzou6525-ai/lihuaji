const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox']});
 const p=await browser.newPage({viewport:{width:1360,height:900}});p.setDefaultTimeout(45000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
 try{
 await p.goto('https://yzou6525-ai.github.io/lihuaji/?check=game-v2-20261021#game',{waitUntil:'domcontentloaded',timeout:60000});
 await p.locator('#motif-game-home').waitFor();
 assert.equal(await p.locator('.mg-chapter').count(),5);
 assert.equal(await p.locator('.mg-level').count(),40);
 assert.equal(await p.locator('.mg-level:disabled').count(),39);
 await p.locator('#motif-game-start').click();
 await p.locator('#motif-game-phase').getByText('记忆预览').waitFor({timeout:60000});
 const cardImages=await p.locator('.mg-card img').evaluateAll(nodes=>nodes.map(x=>({src:x.src,complete:x.complete,width:x.naturalWidth})));
 assert.equal(cardImages.length,6);
 assert(cardImages.every(x=>x.complete&&x.width>0),'Public site must render all six card images before preview begins');
 assert(cardImages.some(x=>x.src.includes('assets/basic-elements/')),'Newest independent SVG patterns must visibly appear in campaign');
 await p.locator('#motif-game-skip').click();
 assert.equal(await p.locator('.mg-card.face-up').count(),0);
 const grouped=await p.locator('[data-game-card]').evaluateAll(nodes=>{let res={};for(let n of nodes){let url=n.querySelector('img').getAttribute('src');(res[url]??=[]).push(Number(n.dataset.gameCard))}return Object.values(res)});
 assert.equal(grouped.length,3);
 for(const [a,b] of grouped){await p.locator('[data-game-card="'+a+'"]').click();await p.locator('[data-game-card="'+b+'"]').click()}
 await p.locator('#motif-game-result').waitFor();
 assert.equal(await p.locator('.mg-result-stars').innerText(),'★★★');
 const save=await p.evaluate(()=>JSON.parse(localStorage.getItem('lihuaji.motif-journey.v2')));
 assert.equal(save.unlocked,2);
 console.log('LIVE_GAME_WIN',JSON.stringify({stars:save.levels[1].stars,score:save.levels[1].score,unlocked:save.unlocked,firstImages:cardImages.length,svg:cardImages.filter(x=>x.src.endsWith('.svg')).length}));
 await p.locator('#motif-game-back').click();
 await p.reload({waitUntil:'domcontentloaded'});
 await p.locator('#motif-game-home').waitFor();
 assert.equal(await p.locator('.mg-level:disabled').count(),38);
 await p.locator('[data-game-mode="free"]').click();
 await p.locator('#motif-game-style option[value="element"]').waitFor({state:'attached'});
 await p.locator('#motif-game-style').selectOption('element');
 await p.locator('#motif-game-region').selectOption('中国传统');
 assert(await p.locator('#motif-game-start').isDisabled());
 await p.locator('#motif-game-region').selectOption('');
 assert(await p.locator('#motif-game-start').isEnabled());
 await p.locator('#motif-game-start').click();
 await p.locator('#motif-game-phase').getByText('记忆预览').waitFor({timeout:60000});
 const free=await p.locator('.mg-card img').evaluateAll(nodes=>nodes.map(x=>x.getAttribute('src')));
 assert(free.every(x=>x.includes('assets/basic-elements/')));
 await p.locator('#motif-game-exit').click();
 await p.setViewportSize({width:390,height:844});
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
 assert.deepEqual(errors,[]);
 console.log('LIVE_GAME_FREE',JSON.stringify({allSvg:true,sourceCards:free.length,correctCultureFilter:true,mobileNoOverflow:true,scriptErrors:0}));
 console.log('LIVE_GAME_STAGE1_PASSED');
 }finally{await browser.close()}
})().catch(e=>{console.error('LIVE_GAME_STAGE1_FAILED',e.stack);process.exit(1)});
