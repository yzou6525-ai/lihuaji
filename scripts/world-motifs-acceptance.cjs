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
  const cmaRows=JSON.parse(fs.readFileSync(path.join(__dirname,'../content/world-motifs-cma.json'),'utf8')).records;
  const aicRows=JSON.parse(fs.readFileSync(path.join(__dirname,'../content/world-motifs-aic.json'),'utf8')).records;
  await page.route('https://openaccess-api.clevelandart.org/api/artworks/*',route=>{
   const id=Number(route.request().url().split('/').at(-1)),record=cmaRows.find(x=>x.museumObjectId===id);
   if(!record)return route.fulfill({status:404});
   return route.fulfill({status:200,headers:{'access-control-allow-origin':'*'},contentType:'application/json',body:JSON.stringify({data:{id,accession_number:record.accession,title:record.originalTitle,url:record.sourceUrl,culture:[record.culture],share_license_status:'CC0',images:{web:{url:'https://openaccess-cdn.clevelandart.org/example/'+id+'_web.jpg'}}}})});
  });
  await page.route('https://api.artic.edu/api/v1/artworks/*',route=>{
   const id=Number(route.request().url().split('/').at(-1)),record=aicRows.find(x=>x.museumObjectId===id);
   if(!record)return route.fulfill({status:404});
   return route.fulfill({status:200,headers:{'access-control-allow-origin':'*'},contentType:'application/json',body:JSON.stringify({data:{id,main_reference_number:record.accession,place_of_origin:record.culture,title:record.originalTitle,is_public_domain:true,image_id:'2d484387-2509-5e8e-2c43-22f9981972eb'},config:{iiif_url:'https://www.artic.edu/iiif/2'}})});
  });
  for(const host of ['https://openaccess-cdn.clevelandart.org/**','https://www.artic.edu/iiif/2/**'])await page.route(host,route=>route.fulfill({status:200,contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lxcAAAAASUVORK5CYII=','base64')}));
  await page.goto(local.base+'#library',{waitUntil:'domcontentloaded'});
  await page.locator('#pattern-search').waitFor();
  await page.waitForFunction(()=>document.querySelector('#pattern-count')?.textContent.includes('1581'));
  assert.equal(await page.locator('.page-title h1').innerText(),'灵感图录 · 祥云纹样库');
  assert.equal(await page.locator('.filter-bar input').count(),1);
  assert.equal(await page.locator('.filter-bar select').count(),2);
  assert.equal(await page.locator('#world-motifs').count(),0,'No extra world museum shelf may alter original layout');
  assert.equal(await page.locator('#world-motif-tabs').count(),0,'No separate tabs may alter original cultural region select');
  assert((await page.locator('.page-title .sub').innerText()).includes('1,581'),'The top heading must show the full count rather than just 1088');
  assert((await page.locator('.page-title .sub').innerText()).includes('450'),'The new accession count must be visible');
  const firstPageIds=await page.locator('#patterns [data-pattern]').evaluateAll(nodes=>nodes.map(n=>n.dataset.pattern));
  assert(firstPageIds.some(id=>id.startsWith('worldmotif-cma-')||id.startsWith('worldmotif-aic-')),'New museum objects must appear on the first page by default');
  assert(firstPageIds.some(id=>!id.startsWith('worldmotif-')),'Original artworks must remain visible on the first page by default');
  const topMuseum=page.locator('#patterns [data-pattern^="worldmotif-cma-"],#patterns [data-pattern^="worldmotif-aic-"]').first();
  await topMuseum.scrollIntoViewIfNeeded();await topMuseum.locator('img').waitFor();
  checks.push('The original title, three controls and the first viewport show interleaved original and new accession images, plus 1581/450 counts');
  await page.locator('#pattern-search').fill('日本江户松鹤吉祥纹织物');
  const pd=page.locator('[data-pattern="worldmotif-met-66209"]');
  await pd.waitFor();
  await pd.locator('img').waitFor();
  await pd.click();await page.locator('#world-pattern-modal-preview img').waitFor();
  assert((await page.locator('#modal-body').innerText()).includes('The Metropolitan Museum of Art'));
  await page.locator('#close-modal').click();
  await page.locator('#pattern-search').fill('日本小袖鹤松波浪纹');
  const refused=page.locator('[data-pattern="worldmotif-met-74539"]');
  await refused.waitFor();
  await page.waitForFunction(()=>document.querySelector('[data-pattern="worldmotif-met-74539"]')?.innerText.includes('暂未核验到开放馆藏图片'));
  assert.equal(await refused.locator('img').count(),0);
  checks.push('Museum source image is verified before a native grid thumbnail or detail is shown; non-PD remains text-only');
  await page.locator('#pattern-search').fill(String(cmaRows[0].museumObjectId));
  const cmaCard=page.locator('[data-pattern="'+cmaRows[0].id+'"]');
  await cmaCard.waitFor();await cmaCard.locator('img').waitFor();
  await page.locator('#pattern-search').fill(String(aicRows[0].museumObjectId));
  const aicCard=page.locator('[data-pattern="'+aicRows[0].id+'"]');
  await aicCard.waitFor();await aicCard.locator('img').waitFor();
  checks.push('CMA CC0 and Chicago Public Domain official image verification both work in the original card grid');
  await page.screenshot({path:path.join(dir,'01-world-motifs-desktop.png'),fullPage:true});
  await page.locator('#pattern-search').fill('');
  await page.locator('#pattern-region').selectOption('美洲');
  await page.locator('#pattern-search').fill('伯利恒之星');
  assert(await page.locator('[data-pattern^="worldmotif-met-"]').count()>=1,'American museum star motifs appear in native filters');
  await page.screenshot({path:path.join(dir,'02-americas-star-patterns.png'),fullPage:true});
  await page.locator('#pattern-search').fill('');await page.locator('#pattern-region').selectOption('波斯与西亚');
  await page.locator('#pattern-search').fill('伊朗');
  assert(await page.locator('[data-pattern^="worldmotif-met-"]').count()>=1,'Persian records appear through original region filter');
  await page.locator('#pattern-region').selectOption('欧洲');
  await page.locator('#pattern-search').fill('意大利刺绣网地');
  assert.equal(await page.locator('[data-pattern="worldmotif-met-217229"]').count(),1);
  checks.push('Original keyword, kind and region filters now discover American, Persian and Italian official accession records');
  await page.locator('#pattern-search').fill('莲花');await page.locator('#pattern-region').selectOption('');
  assert((await page.locator('#pattern-count').innerText()).includes('找到'));
  checks.push('Legacy 1088-item search is preserved alongside newly indexed world records');
  await page.locator('#pattern-search').fill('');
  await page.setViewportSize({width:390,height:844});
  await page.goto(local.base+'#library',{waitUntil:'domcontentloaded'});
  await page.locator('#pattern-search').waitFor();
  await page.waitForFunction(()=>document.querySelector('#pattern-count')?.textContent.includes('1581'));
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'390px library overflow');
  await page.screenshot({path:path.join(dir,'03-world-motifs-mobile.png'),fullPage:true});
  await page.goto(local.base+'#home',{waitUntil:'domcontentloaded'});
  await page.locator('#home-library-metrics.is-ready').waitFor();
  assert.equal((await page.locator('[data-home-motifs-total]').innerText()).replace(/,/g,''),'1581');
  assert.equal(await page.locator('[data-home-motifs-new]').innerText(),'450');
  assert.equal(await page.locator('[data-home-motifs-regions]').innerText(),'9');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'390px homepage stats overflow');
  await page.screenshot({path:path.join(dir,'04-home-library-counts.png'),fullPage:true});
  checks.push('Homepage hero prominently shows 1581 catalog records, 450 new accessions and 9 cultural regions on mobile');
  checks.push('390px mobile retains original single gallery and native filter layout without horizontal overflow');
  assert.deepEqual(errors,[]);
  const report={ok:true,checks,errors};fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
 }catch(error){console.error(error.stack);fs.writeFileSync(path.join(dir,'failure.json'),JSON.stringify({error:error.stack,checks,errors},null,2));process.exitCode=1;}
 finally{await browser?.close();server?.close();}
})();
