// Browser-level, *mock-remote* E2E of full Supabase Auth/PostgREST
// across two independent Chrome profiles. This does not assert that the
// actual Supabase project or deployed preview is configured.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright'),{serve}=require('./ar-local-server.cjs');
(async()=>{
 let browser,server;const dir=path.resolve(__dirname,'../docs/game-park/validation');
 fs.mkdirSync(dir,{recursive:true});
 const report={ok:false,mockServer:true,steps:[],errors:[]};
 try{
  const local=await serve();server=local.server;
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox']});
  const rows=new Map(),tokens=new Map();let n=0;
  const accounts=new Map([
   ['first@example.com',{id:'00000000-0000-4000-8000-000000000001',password:'password123'}],
   ['second@example.com',{id:'00000000-0000-4000-8000-000000000002',password:'password456'}]
  ]);
  async function install(context){
   await context.route('**/content/cloud-config.json',route=>route.fulfill({
    status:200,contentType:'application/json',
    body:JSON.stringify({url:'https://previewgame.supabase.co',anonKey:'public_test_anonymous_key_1234567890_example'})
   }));
   await context.route('https://previewgame.supabase.co/**',async route=>{
    const request=route.request(),url=new URL(request.url()),headers=request.headers(),method=request.method();
    const payload=['POST','PATCH'].includes(method)?request.postDataJSON():null;
    const reply=(status,body)=>route.fulfill({status,contentType:'application/json',body:body==null?'':JSON.stringify(body)});
    if(url.pathname==='/auth/v1/token'){
     const selected=accounts.get(payload?.email);
     if(!selected||selected.password!==payload.password)return reply(400,{message:'invalid credentials'});
     const jwt='browser_mock_token_'+(++n);tokens.set(jwt,selected.id);
     return reply(200,{access_token:jwt,refresh_token:'refresh_'+jwt,expires_at:Math.floor(Date.now()/1000)+3600,
      user:{id:selected.id,email:payload.email}});
    }
    const actor=tokens.get((headers.authorization||'').replace('Bearer ',''));
    if(url.pathname==='/auth/v1/user'){
     if(!actor)return reply(401,{message:'session expired'});
     return reply(200,{id:actor,email:[...accounts.entries()].find(([,v])=>v.id===actor)[0]});
    }
    if(url.pathname==='/auth/v1/logout'){
     if(!actor)return reply(401,{message:'session expired'});
     tokens.delete((headers.authorization||'').replace('Bearer ',''));return reply(204,null);
    }
    if(url.pathname==='/rest/v1/game_saves'){
     if(!actor)return reply(401,{message:'not signed in'});
     const queryId=url.searchParams.get('user_id')?.replace('eq.','');
     if(queryId&&queryId!==actor)return reply(403,{message:'RLS denied'});
     const row=rows.get(actor);
     if(method==='GET')return reply(200,row?[structuredClone(row)]:[]);
     if(method==='POST'){
      if(rows.has(actor))return reply(409,{message:'duplicate cloud save'});
      const fresh={user_id:actor,version:1,data:payload.data};rows.set(actor,structuredClone(fresh));return reply(201,[fresh]);
     }
     if(method==='PATCH'){
      if(!row||Number(url.searchParams.get('version')?.replace('eq.',''))!==row.version)return reply(200,[]);
      const next={user_id:actor,version:payload.version,data:payload.data};rows.set(actor,structuredClone(next));return reply(200,[next]);
     }
     if(method==='DELETE'){rows.delete(actor);return reply(204,null)}
    }
    return reply(404,{message:'mock API route unavailable'});
   });
  }
  const ctxA=await browser.newContext({viewport:{width:390,height:844}});
  const ctxB=await browser.newContext({viewport:{width:1280,height:900}});
  await Promise.all([install(ctxA),install(ctxB)]);
  const a=await ctxA.newPage(),b=await ctxB.newPage();
  for(const page of [a,b])page.on('pageerror',e=>report.errors.push(e.message));
  await a.goto(local.base+'#profile',{waitUntil:'domcontentloaded'});
  await a.locator('#cloud-account-form').waitFor({timeout:20000});
  await a.evaluate(()=>localStorage.setItem('lihuaji.motif-park.v1',JSON.stringify({version:1,results:{match3:{1:{stars:3,score:935}}}})));
  await a.reload({waitUntil:'domcontentloaded'});
  await a.locator('#cloud-account-form').waitFor();
  await a.locator('#cloud-account-email').fill('first@example.com');
  await a.locator('#cloud-account-password').fill('password123');
  await a.locator('#cloud-import-guest').check();
  await a.locator('#cloud-account-login').click();
  await a.locator('#cloud-sync-now').waitFor({timeout:20000});
  assert.equal(rows.get(accounts.get('first@example.com').id)?.data.park.results.match3[1].stars,3);
  assert.equal(await a.evaluate(()=>JSON.parse(localStorage.getItem('lihuaji.motif-park.v1')).results.match3[1].stars),3);
  await a.screenshot({path:path.join(dir,'12-cloud-account-signed-in-mock.png'),fullPage:true});
  report.steps.push('Real Chrome: guest import + authenticated account A save to shared mock remote and reload');
  await b.goto(local.base+'#profile',{waitUntil:'domcontentloaded'});
  await b.locator('#cloud-account-form').waitFor({timeout:20000});
  await b.locator('#cloud-account-email').fill('first@example.com');
  await b.locator('#cloud-account-password').fill('password123');
  await b.locator('#cloud-account-login').click();
  await b.locator('#cloud-sync-now').waitFor();
  assert.equal(await b.evaluate(()=>JSON.parse(localStorage.getItem('lihuaji.motif-park.v1')).results.match3[1].stars),3);
  report.steps.push('Real Chrome: second independent browser downloads the same actual private game save');
  await a.locator('#cloud-sign-out').click();
  await a.locator('#cloud-account-form').waitFor();
  assert.equal(await a.evaluate(()=>sessionStorage.getItem('lihuaji.cloud.auth.session.v1')),null);
  assert.equal(await a.evaluate(()=>JSON.parse(localStorage.getItem('lihuaji.motif-park.v1')).results.match3[1].stars),3,
   'The original visitor state must be preserved on signout');
  await a.locator('#cloud-account-email').fill('second@example.com');
  await a.locator('#cloud-account-password').fill('password456');
  await a.locator('#cloud-account-login').click();
  await a.locator('#cloud-sync-now').waitFor();
  assert.equal(await a.evaluate(()=>JSON.parse(localStorage.getItem('lihuaji.motif-park.v1')).results.match3?.[1]),undefined);
  report.steps.push('Real Chrome: logout revokes session and switch to account B never exposes account A wins');
  assert.deepEqual(report.errors,[]);report.ok=true;
  console.log('CLOUD_TWO_BROWSER_MOCK_PASSED',JSON.stringify(report));
 }catch(error){report.errors.push(error.stack);console.error('CLOUD_TWO_BROWSER_MOCK_FAILED',error.stack);process.exitCode=1}
 finally{
  fs.writeFileSync(path.join(dir,'cloud-two-browser-report.json'),JSON.stringify(report,null,2));
  await browser?.close();server?.close();
 }
})();
