const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox']});
const page=await browser.newPage({viewport:{width:1360,height:940}}),errors=[];
const dir=path.resolve('docs/game-v2/arcade-live-check');fs.mkdirSync(dir,{recursive:true});
page.setDefaultTimeout(50000);page.on('pageerror',e=>errors.push(e.message));
try{
 await page.goto('https://yzou6525-ai.github.io/lihuaji/?verify=arcade-map-20261021#game',{waitUntil:'domcontentloaded',timeout:60000});
 await page.locator('#motif-game-home').waitFor();
 await page.waitForFunction(()=>!!document.querySelector('link[data-motif-arcade]')?.sheet);
 assert.equal(await page.locator('.mg-landscape').count(),5);
 assert.equal(await page.locator('.mg-route-node').count(),40);
 assert.equal(await page.locator('.mg-route-node:disabled').count(),39);
 assert.equal(await page.locator('.mg-route-ink').count(),5);
 const mission=await page.evaluate(()=>{
  const b=document.querySelector('#motif-game-start'),a=document.querySelector('.mg-route-node.selected'),s=document.querySelector('.mg-map-scroll');
  const r=b.getBoundingClientRect(),n=a.getBoundingClientRect(),v=s.getBoundingClientRect();
  return{cta:b.innerText,buttonHeight:r.height,buttonWidth:r.width,buttonBg:getComputedStyle(b).backgroundImage,mapScrollable:s.scrollHeight>s.clientHeight,currentNodeVisible:n.top>=v.top-7&&n.bottom<=v.bottom+12,sceneTop:[...document.querySelectorAll('.mg-landscape')][0]?.getAttribute('aria-label'),viewportTop:v.top,viewportBottom:v.bottom,nodeTop:n.top,nodeBottom:n.bottom,scrollTop:s.scrollTop,scrollMax:s.scrollHeight-s.clientHeight,mapHeight:s.clientHeight,nodeParent:a.offsetParent?.className,chapter:a.closest('.mg-landscape')?.getAttribute('aria-label')};
 });
 console.log('LIVE_ARCADE_INITIAL_MISSION',JSON.stringify(mission));
 assert(mission.cta.includes('开始挑战'));
 assert(mission.buttonHeight>=76&&mission.buttonWidth>200);
 assert(mission.buttonBg.includes('gradient'));
 assert(mission.mapScrollable&&mission.currentNodeVisible);
 assert(mission.sceneTop?.includes('第5章'));
 await page.screenshot({path:path.join(dir,'01-live-desktop-arcade.png'),fullPage:true});
 await page.locator('#motif-game-start').click();
 await page.locator('#motif-game-phase').getByText('记忆预览').waitFor({timeout:60000});
 const real=await page.locator('.mg-card img').evaluateAll(x=>x.map(i=>({src:i.getAttribute('src'),ready:i.complete&&i.naturalWidth>0})));
 assert.equal(real.length,6);assert(real.every(x=>x.ready));assert(real.some(x=>x.src.includes('basic-elements/')));
 await page.screenshot({path:path.join(dir,'02-live-game-preview.png'),fullPage:true});
 await page.locator('#motif-game-skip').click();
 let pairs=await page.locator('.mg-card').evaluateAll(x=>{const pairs={};for(const node of x){let url=node.querySelector('img').getAttribute('src');(pairs[url]??=[]).push(Number(node.dataset.gameCard))}return Object.values(pairs)});
 for(const [a,b] of pairs){await page.locator('[data-game-card="'+a+'"]').click();await page.locator('[data-game-card="'+b+'"]').click();}
 await page.locator('#motif-game-result').waitFor();
 assert.equal(await page.locator('.mg-result-stars').innerText(),'★★★');
 await page.screenshot({path:path.join(dir,'03-live-victory.png'),fullPage:true});
 const save=await page.evaluate(()=>JSON.parse(localStorage.getItem('lihuaji.motif-journey.v2')));assert.equal(save.unlocked,2);
 await page.setViewportSize({width:390,height:844});
 await page.locator('#motif-game-back').click();
 const mobile=await page.evaluate(()=>{
  const b=document.querySelector('#motif-game-start'),s=document.querySelector('.mg-map-scroll'),card=document.querySelector('.mg-mission-card'),map=document.querySelector('.mg-map-column');
  return{noHorizontalOverflow:document.documentElement.scrollWidth<=innerWidth+2,buttonHeight:b.getBoundingClientRect().height,mapSideways:s.scrollWidth-s.clientWidth,missionBeforeMap:card.getBoundingClientRect().top<map.getBoundingClientRect().top,unlocked:document.querySelectorAll('.mg-route-node:not(:disabled)').length};
 });
 assert(mobile.noHorizontalOverflow);
 assert(mobile.buttonHeight>=70);
 assert(mobile.mapSideways<=2);
 assert(mobile.missionBeforeMap);
 assert.equal(mobile.unlocked,2);
 await page.screenshot({path:path.join(dir,'04-live-mobile-arcade.png'),fullPage:true});
 assert.deepEqual(errors,[]);
 const report={ok:true,mission,stars:save.levels[1].stars,unlocked:save.unlocked,mobile,errors};
 console.log('LIVE_ARCADE_MAP_PASSED',JSON.stringify(report));
 fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2));
}catch(error){console.error('LIVE_ARCADE_MAP_FAILED',error.stack);process.exitCode=1;
fs.writeFileSync(path.join(dir,'failure.txt'),error.stack+'\n'+errors.join('\n'));}
finally{await browser.close()}
})();