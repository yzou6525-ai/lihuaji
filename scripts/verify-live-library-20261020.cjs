const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox']});
const page=await browser.newPage({viewport:{width:1320,height:900}});
page.setDefaultTimeout(30000);
const issues=[],remote=[];
page.on('pageerror',e=>issues.push(e.message));
page.on('requestfailed',r=>{if(/openaccess-api|openaccess-cdn|api.artic|collectionapi|images.metmuseum/.test(r.url()))remote.push({url:r.url().slice(0,150),error:r.failure()?.errorText})});
try{
 await page.goto('https://yzou6525-ai.github.io/lihuaji/?live_check=20261020_1#home',{waitUntil:'domcontentloaded'});
 await page.locator('#home-library-metrics.is-ready').waitFor({timeout:45000});
 const home=await page.evaluate(()=>({count:document.querySelector('[data-home-motifs-total]')?.textContent,added:document.querySelector('[data-home-motifs-new]')?.textContent,regions:document.querySelector('[data-home-motifs-regions]')?.textContent}));
 assert.equal(String(home.count).replace(/,/g,''),'1581');assert.equal(home.added,'450');assert.equal(home.regions,'9');
 console.log('LIVE_HOME',JSON.stringify(home));
 await page.goto('https://yzou6525-ai.github.io/lihuaji/?live_check=20261020_2#library',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.querySelector('#pattern-count')?.textContent.includes('1581'),{timeout:45000});
 await page.waitForFunction(()=>[...document.querySelectorAll('#patterns [data-pattern]')].some(x=>x.dataset.pattern.startsWith('worldmotif-cma-')),{timeout:45000});
 const gallery=await page.evaluate(()=>({heading:document.querySelector('.page-title')?.innerText,count:document.querySelector('#pattern-count')?.textContent,first24:[...document.querySelectorAll('#patterns [data-pattern]')].map(x=>x.dataset.pattern),controls:[...document.querySelectorAll('.filter-bar label')].map(x=>x.textContent.trim())}));
 assert(gallery.heading.includes('1,581'));assert(gallery.heading.includes('450'));
 assert(gallery.first24.some(x=>x.startsWith('worldmotif-cma-')));
 assert(gallery.first24.some(x=>!x.startsWith('worldmotif-')));
 assert.equal(gallery.controls.length,3);
 const firstCMA=page.locator('#patterns [data-pattern^="worldmotif-cma-"]').first();
 await firstCMA.scrollIntoViewIfNeeded();
 await firstCMA.locator('img').waitFor({timeout:45000});
 const image=await firstCMA.locator('img').evaluate(async img=>{if(!img.complete)await new Promise(resolve=>{img.addEventListener('load',resolve,{once:true});img.addEventListener('error',resolve,{once:true});setTimeout(resolve,25000)});return {url:img.currentSrc,naturalWidth:img.naturalWidth,complete:img.complete}});
 console.log('LIVE_LIBRARY',JSON.stringify({count:gallery.count,heading:gallery.heading,first24:gallery.first24,newCMAOnFirstPage:gallery.first24.filter(x=>x.startsWith('worldmotif-cma')).length,controls:gallery.controls,firstImage:image,remoteFails:remote.slice(0,10)}));
 assert(image.naturalWidth>0,'A real official CMA first-page image did not load on live Pages');
 await page.locator('#pattern-search').fill('worldmotif-cma-95500');
 await page.locator('[data-pattern="worldmotif-cma-95500"]').waitFor();
 const search=await page.locator('#pattern-count').innerText();assert(search.includes('找到1份'));
 await page.setViewportSize({width:390,height:844});
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'Mobile horizontal overflow');
 console.log('LIVE_MOBILE',JSON.stringify({ok:true,search,allBrowserErrors:issues}));
 assert.deepEqual(issues,[]);
}finally{await browser.close()}
})().catch(e=>{console.error('LIVE_SMOKE_FAILED',e.stack);process.exit(1)});
