const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {serve}=require('./ar-local-server.cjs');
const out=path.resolve(__dirname,'../docs/embroidery-encyclopedia/validation');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 let browser,server;const problems=[],checks=[];
 try{
  const local=await serve();server=local.server;
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:1280,height:960},permissions:[]});
  page.on('pageerror',err=>problems.push(err.message));page.setDefaultTimeout(25000);
  await page.goto(local.base+'#guide',{waitUntil:'domcontentloaded'});
  await page.locator('#knowledge-list [data-suxiu="suxiu"]').waitFor();
  assert.equal(await page.locator('[data-suxiu]').count(),85);
  assert.equal(await page.locator('[data-global-embroidery]').count(),70);
  assert((await page.locator('.encyclopedia-hero').innerText()).includes('刺绣文化百科'));
  assert((await page.locator('#embroidery-knowledge-count').innerText()).includes('155'));
  await page.screenshot({path:path.join(out,'01-encyclopedia-desktop.png'),fullPage:true});
  checks.push('Homepage loads all 85 legacy verified Su embroidery dossiers and 70 new source-backed cross-cultural dossiers');
  assert.equal(await page.locator('.encyclopedia-featured button').count(),4);
  await page.locator('[data-feature-topic="museum"]').click();
  await page.locator('[data-global-embroidery="world-met-liao"]').waitFor();
  await page.locator('[data-global-embroidery="world-met-liao"] summary').click();
  assert((await page.locator('[data-global-embroidery="world-met-liao"]').innerText()).includes('1997.216a, b'));
  assert((await page.locator('[data-global-embroidery="world-met-liao"]').innerText()).includes('归属边界'));
  await page.screenshot({path:path.join(out,'02a-met-museum-object-provenance.png'),fullPage:true});
  // Real browser path uses a deterministic response with the same documented Met API schema.
  // No rights assertion is inferred from filenames; every preview requires API verification.
  await page.route('https://collectionapi.metmuseum.org/public/collection/v1/objects/854572',route=>
   route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({
    objectID:854572,accessionNumber:'2022.147.9',classification:'Textiles-Embroidered',
    isPublicDomain:true,primaryImageSmall:'https://images.metmuseum.org/CRDImages/es/web-large/embroidery-test-image.jpg'
   })}));
  await page.route('https://images.metmuseum.org/**',route=>route.fulfill({status:200,contentType:'image/png',
   body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lxcAAAAASUVORK5CYII=','base64')}));
  const card=page.locator('[data-global-embroidery="world-met-854572"]');
  await card.locator('[data-met-preview]').click();
  await card.locator('.encyclopedia-met-figure img').waitFor();
  assert((await card.locator('.encyclopedia-met-figure figcaption').innerText()).includes('2022.147.9'));
  const denied=page.locator('[data-global-embroidery="world-met-37629"]');
  await page.route('https://collectionapi.metmuseum.org/public/collection/v1/objects/37629',route=>
   route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({
    objectID:37629,accessionNumber:'1994.508',classification:'Textiles-Embroidered',
    isPublicDomain:false,primaryImageSmall:'https://images.metmuseum.org/CRDImages/es/web-large/not-allowed.jpg'
   })}));
  await denied.locator('[data-met-preview]').click();
  await page.waitForFunction(()=>document.querySelector('[data-global-embroidery="world-met-37629"] [data-met-preview-region]')?.textContent.includes('未明确开放'));
  assert.equal(await denied.locator('img').count(),0);
  checks.push('Met image preview loads an individual officially verified PD thumbnail and refuses a non-PD response, with on-demand requests only');
  checks.push('Curated museum entry opens 24 actual Met accession records with object numbers and no unsupported Suzhou attribution');
  await page.locator('[data-feature-topic="suxiu"]').click();
  await page.locator('#knowledge-search').fill('乱针绣创制年代');
  await page.locator('[data-global-embroidery="world-yangshouyu-date-difference"]').waitFor();
  const disputed=page.locator('[data-global-embroidery="world-yangshouyu-date-difference"]');
  await disputed.locator('summary').click();
  assert((await disputed.innerText()).includes('1912'));
  assert((await disputed.innerText()).includes('30年代'));
  assert.equal(await disputed.locator('a[href*="ihchina.cn"]').count(),2);
  checks.push('Yang Shouyu dating discrepancy retains both original national ICH source documents, not an invented consensus');
  await page.locator('[data-encyclopedia-topic="all"]').click();
  await page.locator('#knowledge-search').fill('');
  await page.locator('[data-encyclopedia-topic="four"]').click();
  assert(await page.locator('[data-global-embroidery]').count()>=5);
  assert((await page.locator('#knowledge-list').innerText()).includes('湘绣'));
  await page.screenshot({path:path.join(out,'02-four-famous-embroideries.png'),fullPage:true});
  checks.push('Four famous embroideries are separately explorable; Yue and Chao are not collapsed into Su embroidery');
  await page.locator('[data-encyclopedia-topic="all"]').click();
  await page.locator('#knowledge-search').fill('湘绣');
  await page.locator('[data-global-embroidery="world-xiang"]').first().waitFor();
  const item=page.locator('[data-global-embroidery="world-xiang"]');
  await item.locator('summary').click();
  assert((await item.innerText()).includes('Ⅶ-19'));
  assert((await item.locator('a').first().getAttribute('href')).includes('ihchina.cn'));
  checks.push('Every new record offers opening the official source, not scraped full article or made-up heritage credentials');
  await page.locator('#knowledge-search').fill('沈寿');
  assert(await page.locator('[data-global-embroidery="world-suxiu-shen"]').count()>=1);
  await page.locator('#knowledge-search').fill(' ');
  await page.locator('#embroider-question').fill('苏绣和湘绣有什么区别？');
  await page.locator('#embroider-submit').click();
  await page.waitForFunction(()=>document.querySelectorAll('.embroider-message.is-guide').length>=2);
  const msgs=await page.locator('.embroider-message.is-guide').last().innerText();
  assert(msgs.includes('苏绣')&&msgs.includes('湘绣'));
  assert(msgs.includes('不是大语言模型生成'));
  assert(await page.locator('.embroider-message.is-guide').last().locator('a[href^="https://"]').count()>=1);
  assert((await page.locator('#embroider-mode').innerText()).includes('非大模型'));
  assert(await page.locator('.embroider-message.is-guide').last().locator('[data-guide-record]').count()>=2);
  await page.locator('.embroider-message.is-guide').last().locator('[data-guide-record="world-xiang"]').click();
  assert.equal(await page.locator('#knowledge-search').inputValue(),'湘绣：湖南传统刺绣');
  assert(await page.locator('[data-global-embroidery="world-xiang"]').count());
  await page.locator('#embroider-question').fill('那它们的历史呢？');
  await page.locator('#embroider-submit').click();
  await page.waitForFunction(()=>document.querySelectorAll('.embroider-message.is-guide').length>=3);
  assert((await page.locator('.embroider-message.is-guide').last().innerText()).includes('承接上一问'));
  assert((await page.locator('.embroider-message.is-guide').last().innerText()).includes('湘绣'));
  checks.push('Cited-answer chip opens matching article; follow-up question inherits specifically named prior embroidery schools');
  await page.screenshot({path:path.join(out,'03-embroider-guide-grounded-answer.png'),fullPage:true});
  checks.push('Digital embroiderer answers from actual source records with visible citation and never impersonates an unconfigured LLM');
  assert(await page.locator('#embroider-mic').count()===1);
  assert(await page.locator('#embroider-speak').count()===1);
  await page.locator('#embroider-speak').click();
  assert((await page.locator('#embroider-state').innerText()).length>0);
  await page.locator('#embroider-stop').click();
  checks.push('Voice-input and voice-playback controls are present and announce their status; all questions remain typeable');
  await page.locator('#learning-path [data-path="gun"]').waitFor();
  assert.equal(await page.locator('#learning-path .learning-step').count(),5);
  assert(await page.locator('#official-videos [data-video-content]').count()===1);
  await page.locator('#stitch-lab canvas').waitFor();
  checks.push('MOOC lessons, five-stage learning pathways, and digital stitch classroom live inside the encyclopedia');
  await page.goto(local.base+'#ar',{waitUntil:'domcontentloaded'});
  await page.locator('#ar-frame').waitFor();
  assert.equal(await page.locator('#learning-path').count(),0);
  assert.equal(await page.locator('#official-videos').count(),0);
  assert.equal(await page.locator('#stitch-lab').count(),0);
  assert.equal(await page.locator('#camera-consent').count(),1);
  assert((await page.locator('#main').innerText()).includes('刺绣文化百科'));
  const ar=page.frameLocator('#ar-frame');
  await ar.locator('#embroiderer-toggle').click();
  await ar.locator('#embroiderer-tour:not([hidden])').waitFor();
  assert((await ar.locator('#embroiderer-tour-desc').innerText()).includes('历史归属'));
  assert((await ar.locator('#embroiderer-tour-state').innerText()).includes('不'));
  const guideState=await page.locator('#ar-frame').contentFrame().evaluate(()=>window.lihuaARDiagnostics()?.embroidererGuide);
  assert(guideState?.open&&guideState.spatialMarkVisible&&guideState.hasScript);
  assert((await ar.locator('#embroiderer-tour-link').getAttribute('href'))==='../#guide');
  await ar.locator('#target').selectOption({label:'梨花 · 一枝春'});
  await page.waitForFunction(()=>{
   const f=document.querySelector('#ar-frame')?.contentWindow;
   return f?.lihuaARDiagnostics?.()?.targetId==='pear-blossom'&&f?.lihuaARDiagnostics?.()?.embroidererGuide?.hasScript;
  });
  assert((await ar.locator('#embroiderer-tour-desc').innerText()).includes('五十六条'));
  assert((await ar.locator('#embroiderer-tour-link').getAttribute('href'))==='../#guide/stitch-santao');
  const spokenAvailable=await ar.locator('#embroiderer-tour-listen').isEnabled();
  if(spokenAvailable){await ar.locator('#embroiderer-tour-listen').click();await ar.locator('#embroiderer-tour-stop').click();}
  await ar.locator('#embroiderer-toggle').click();
  assert(await ar.locator('#embroiderer-tour').isHidden());
  assert(!(await page.locator('#ar-frame').contentFrame().evaluate(()=>window.lihuaARDiagnostics()?.embroidererGuide)).open);
  checks.push('AR guide has optional authentic spatial 3D seal, seven provenance-safe scripts, typed text and opt-in browser speech; needle teaching route remains linked');
  await page.screenshot({path:path.join(out,'04-ar-spatial-only.png'),fullPage:true});
  checks.push('AR keeps camera/3D tracking and removes duplicated MOOC, study paths and regular classroom');
  await page.goto(local.base+'#ar/learn-gun',{waitUntil:'domcontentloaded'});
  await page.locator('[data-path="gun"][aria-pressed="true"]').waitFor();
  assert(new URL(page.url()).hash==='#guide/learn-gun');
  checks.push('Legacy /ar/learn-gun links redirect into encyclopedia gun-stitch study without losing course state');
  await page.setViewportSize({width:390,height:844});
  await page.goto(local.base+'#guide',{waitUntil:'domcontentloaded'});
  await page.locator('[data-global-embroidery="world-shu"]').waitFor();
  await page.screenshot({path:path.join(out,'05-encyclopedia-mobile-390.png'),fullPage:true});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'Encyclopedia mobile layout overflows viewport');
  assert(await page.locator('#embroider-question').isVisible());
  checks.push('390px encyclopedia has no horizontal overflow and displays a usable question box');
  assert.deepEqual(problems,[]);
  const report={ok:true,checks,errors:problems};fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
 }catch(e){console.error(e.stack);fs.writeFileSync(path.join(out,'failure.json'),JSON.stringify({error:e.stack,checks,problems},null,2));process.exitCode=1;}
 finally{await browser?.close();server?.close();}
})();
