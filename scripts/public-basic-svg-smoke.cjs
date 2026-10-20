const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox']});
 const p=await b.newPage({viewport:{width:1360,height:900},acceptDownloads:true});
 p.setDefaultTimeout(45000);const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 try{
 await p.goto('https://yzou6525-ai.github.io/lihuaji/?smoke=basic-2143#home',{waitUntil:'domcontentloaded',timeout:60000});
 await p.locator('#home-library-metrics.is-ready').waitFor();
 const home=await p.evaluate(()=>({count:document.querySelector('[data-home-motifs-total]')?.textContent,museum:document.querySelector('[data-home-motifs-new]')?.textContent,basic:document.querySelector('[data-home-basic-count]')?.textContent}));
 assert.equal(home.count.replace(/,/g,''),'2143');assert.equal(home.museum,'990');assert.equal(home.basic,'22');console.log('PUBLIC_BASIC_HOME',JSON.stringify(home));
 await p.goto('https://yzou6525-ai.github.io/lihuaji/?smoke=basic-2143#library',{waitUntil:'domcontentloaded',timeout:60000});
 await p.waitForFunction(()=>document.querySelector('#pattern-count')?.textContent.includes('2143'));
 const summary=await p.evaluate(()=>({count:document.querySelector('#pattern-count')?.textContent,title:document.querySelector('.page-title')?.innerText,first24:[...document.querySelectorAll('#patterns [data-pattern]')].map(x=>x.dataset.pattern),controls:[...document.querySelectorAll('.filter-bar label')].map(x=>x.textContent.trim())}));
 assert.equal(summary.controls.length,3);assert(summary.title.includes('22'));assert(summary.first24.some(x=>x.startsWith('basic-')));assert(summary.first24.some(x=>x.startsWith('worldmotif-')));assert(summary.first24.some(x=>x.startsWith('met-cloud-')));
 const card=p.locator('[data-pattern="basic-cn-lotus-petal"]');await card.waitFor();let img=card.locator('img');await img.waitFor();
 const graphic=await img.evaluate(async x=>{if(!x.complete)await new Promise(resolve=>{x.addEventListener('load',resolve,{once:true});x.addEventListener('error',resolve,{once:true});setTimeout(resolve,20000)});return{src:x.currentSrc,width:x.naturalWidth,complete:x.complete}});
 assert(graphic.src.includes('basic-cn-lotus-petal.svg'));assert(graphic.width>0);
 await card.click();await p.locator('#modal-body a[download]').waitFor();const downloadPromise=p.waitForEvent('download');await p.locator('#modal-body a[download]').click();const dl=await downloadPromise;assert.equal(dl.suggestedFilename(),'basic-cn-lotus-petal.svg');
 const fs=require('node:fs');const data=fs.readFileSync(await dl.path(),'utf8');assert(data.includes('<svg')&&data.includes('viewBox'));
 await p.locator('#close-modal').click();await p.locator('#pattern-kind').selectOption('basic');assert((await p.locator('#pattern-count').innerText()).includes('找到311份'));
 await p.locator('#pattern-search').fill('basic-cn-lotus-petal');await card.waitFor();
 await p.setViewportSize({width:390,height:844});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));assert.deepEqual(errors,[]);
 console.log('PUBLIC_BASIC_LIBRARY',JSON.stringify({count:summary.count,first24Basic:summary.first24.filter(x=>x.startsWith('basic-')).length,original3Controls:summary.controls,graphic,download:dl.suggestedFilename(),basicFilter:'311',errors}));
 console.log('PUBLIC_BASIC_SMOKE_PASSED');
 }finally{await b.close()}
})().catch(e=>{console.error('PUBLIC_BASIC_SMOKE_FAILED',e.stack);process.exit(1)});
