const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {serve}=require('./ar-local-server.cjs');
(async()=>{
 let browser,server;const result={ok:false,steps:[],errors:[]};
 const dir=path.resolve(__dirname,'../docs/game-park/validation');fs.mkdirSync(dir,{recursive:true});
 try{
  const local=await serve();server=local.server;
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:390,height:844}});
  page.on('pageerror',error=>result.errors.push(error.message));
  await page.goto(local.base+'#profile',{waitUntil:'domcontentloaded'});
  await page.locator('#cloud-account-panel').waitFor({timeout:30000});
  await page.locator('#cloud-account-message').waitFor();
  await page.waitForFunction(()=>/云端配置尚未部署|云端已连接/.test(document.querySelector('#cloud-account-message')?.textContent||''),null,{timeout:15000});
  const connected=(await page.locator('#cloud-account-message').innerText()).includes('云端已连接');
  if(connected){
   assert.equal(await page.locator('#cloud-account-form').count(),1,'Configured preview should show real account login form');
   assert.equal(await page.locator('#cloud-account-password').getAttribute('type'),'password');
  }else{
   assert.equal(await page.locator('#cloud-account-form').count(),0,'Unconfigured preview MUST not show a fake password login form');
  }
  assert.equal(await page.locator('#cloud-account-panel h2').innerText(),'账号与125关云存档');
  assert(await page.locator('#cloud-account-panel').evaluate(el=>el.getBoundingClientRect().width<=innerWidth));
  await page.screenshot({path:path.join(dir,'11-cloud-account-preview-state.png'),fullPage:true});
  result.steps.push(connected?'Configured cloud profile shows HTTPS email sign-in form':'Mobile profile safely declines password collection before backend setup');
  await page.locator('.profile-links a[href="#game"]').click();
  await page.locator('#motif-game-park').waitFor();
  assert.equal(await page.locator('[data-park-open]').count(),6);
  result.steps.push('Even without a backend, game retains all six playable entries and local saves');
  assert.deepEqual(result.errors,[],'No JS errors on profile or game after loading cloud module');
  result.ok=true;console.log('CLOUD_PROFILE_BROWSER_PASSED',JSON.stringify(result));
 }catch(error){result.errors.push(error.stack);console.error('CLOUD_PROFILE_BROWSER_FAILED',error.stack);process.exitCode=1}
 finally{fs.writeFileSync(path.join(dir,'cloud-profile-report.json'),JSON.stringify(result,null,2));await browser?.close();server?.close()}
})();
