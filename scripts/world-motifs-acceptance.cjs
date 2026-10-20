const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {serve}=require('./ar-local-server.cjs');
const dir=path.resolve(__dirname,'../docs/world-motifs/validation');
fs.mkdirSync(dir,{recursive:true});
(async()=>{let browser,server;const checks=[],errors=[];
 try{
  const local=await serve();server=local.server;
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:1360,height:950}});
  page.setDefaultTimeout(26000);page.on('pageerror',err=>errors.push(err.message));
  await page.route('https://collectionapi.metmuseum.org/public/collection/v1/objects/*',route=>{
   const objectID=Number(route.request().url().split('/').at(-1));
   const approved=objectID!==74539;
   return route.fulfill({status:200,headers:{'access-control-allow-origin':'*'},contentType:'application/json',body:JSON.stringify({
    objectID,title:'Museum accession '+objectID,isPublicDomain:approved,
    primaryImageSmall:'https://images.metmuseum.org/CRDImages/as/web-large/offline-example.jpg',
    accessionNumber:objectID===66209?'96.14.485':'Accession in original catalog',culture:'Japan',objectDate:'18th–19th century'
   })});
  });
  await page.route('https://images.metmuseum.org/**',route=>route.fulfill({status:200,contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lxcAAAAASUVORK5CYII=','base64')}));
  await page.goto(local.base+'#library',{waitUntil:'domcontentloaded'});
  await page.locator('#world-motif-grid [data-world-motif]').first().waitFor();
  assert.equal(await page.locator('#world-motif-grid [data-world-motif]').count(),43);
  assert((await page.locator('.page-title').innerText()).includes('祥云纹样库'));
  assert((await page.locator('#pattern-count').innerText()).includes('1088'));
  checks.push('Original 1088 local patterns, archive filters and cards remain available; exactly 43 independent world accession records appear');
  const pd=page.locator('[data-world-motif="worldmotif-met-66209"]');
  await pd.locator('[data-motif-show]').click();
  await pd.locator('img[src^="https://images.metmuseum.org/"]').waitFor();
  assert((await pd.innerText()).includes('96.14.485'));
  const refused=page.locator('[data-world-motif="worldmotif-met-74539"]');
  await refused.locator('[data-motif-show]').click();
  await page.waitForFunction(()=>document.querySelector('[data-world-motif="worldmotif-met-74539"] [data-motif-image]')?.textContent.includes('未标明 Public Domain'));
  assert.equal(await refused.locator('img').count(),0);
  checks.push('Met API object-rights and official image host are enforced: valid PD image appears, non-PD gallery is text-only');
  await page.screenshot({path:path.join(dir,'01-world-motifs-desktop.png'),fullPage:true});
  await page.locator('[data-motif-region="美洲"]').click();
  assert.equal(await page.locator('#world-motif-grid [data-world-motif]').count(),10);
  assert((await page.locator('#world-motif-status').innerText()).includes('当前匹配 10 条'));
  await page.locator('#world-motif-search').fill('星');
  assert((await page.locator('#world-motif-grid').innerText()).includes('伯利恒之星'));
  await page.screenshot({path:path.join(dir,'02-americas-star-patterns.png'),fullPage:true});
  checks.push('Global region filters separate nine origin regions and cultural subject search yields real US star quilts');
  await page.locator('#world-motif-search').fill('');await page.locator('[data-motif-region="波斯与西亚"]').click();
  assert.equal(await page.locator('#world-motif-grid [data-world-motif]').count(),4);
  assert((await page.locator('#world-motif-grid').innerText()).includes('伊朗'));
  checks.push('Persia / West Asia isolates four documented Iranian and Ottoman decoration objects');
  await page.locator('#pattern-search').fill('莲花');
  assert((await page.locator('#pattern-count').innerText()).includes('找到'));
  checks.push('Legacy 1088 item catalogue remains searchable using its original filters');
  await page.setViewportSize({width:390,height:844});
  await page.goto(local.base+'#library',{waitUntil:'domcontentloaded'});
  await page.locator('#world-motif-grid [data-world-motif]').first().waitFor();
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'390px motif atlas horizontal overflow');
  await page.screenshot({path:path.join(dir,'03-world-motifs-mobile.png'),fullPage:true});
  checks.push('390px mobile has usable museum cards, source actions and cultural region tabs with no horizontal overflow');
  assert.deepEqual(errors,[]);
  const report={ok:true,checks,errors};fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
 }catch(error){console.error(error.stack);fs.writeFileSync(path.join(dir,'failure.json'),JSON.stringify({error:error.stack,checks,errors},null,2));process.exitCode=1;}
 finally{await browser?.close();server?.close();}
})();
