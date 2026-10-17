import { chromium, webkit } from '@playwright/test';
import { spawn } from 'node:child_process';
import { exportPKCS8 } from 'jose';
import { build } from 'esbuild';
import assert from 'node:assert/strict';
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8180' || process.env.FIREBASE_AUTH_EMULATOR_HOST!=='127.0.0.1:9199') throw new Error('This browser test requires the isolated demo emulators.');
await build({entryPoints:['edge/test-entry.ts'],bundle:true,platform:'neutral',format:'esm',target:'es2022',outfile:'.test-build/browser-utils.mjs'});
const {customToken}=await import('../.test-build/browser-utils.mjs');
const keys=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const token=await customToken('browser_synthetic',{GOOGLE_PROJECT_ID:'demo-fmn',GOOGLE_CLIENT_EMAIL:'test@demo-fmn.iam.gserviceaccount.com',GOOGLE_PRIVATE_KEY:await exportPKCS8(keys.privateKey),GOOGLE_PRIVATE_KEY_ID:'browser-test'});
const origin='http://127.0.0.1:5188';
const encode=v=>typeof v==='string'?{stringValue:v}:typeof v==='number'?{doubleValue:v}:typeof v==='boolean'?{booleanValue:v}:Array.isArray(v)?{arrayValue:{values:v.map(encode)}}:{mapValue:{fields:Object.fromEntries(Object.entries(v).map(([k,x])=>[k,encode(x)]))}};
async function seed(path,data){const response=await fetch(`http://127.0.0.1:8180/v1/projects/demo-fmn/databases/movienight/documents/${path}`,{method:'PATCH',headers:{Authorization:'Bearer owner','Content-Type':'application/json'},body:JSON.stringify({fields:encode(data).mapValue.fields})});assert.equal(response.status,200);}
await seed('movies/browser-fixture',{title:'Browser Synthetic Film',pickedBy:'Mom',status:'watched',ratings:{Mom:3.5},date:'2026-01-01',poster_url:origin+'/pwa-192.png',summary:'Synthetic fixture only',genres:['Comedy'],tmdbId:'42',releaseYear:2000});
await seed('metadata/config',{isSeeded:true,currentTurnIndex:0,profiles:[{id:'Mom',name:'Mom',color:'#34d399'},{id:'Dad',name:'Dad',color:'#fbbf24'}]});
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','5188','--strictPort'],{stdio:['ignore','pipe','pipe'],env:{...process.env,VITE_FIREBASE_API_KEY:'test-only',VITE_FIREBASE_PROJECT_ID:'demo-fmn',VITE_FIREBASE_APP_ID:'test-only',VITE_FIREBASE_AUTH_DOMAIN:'demo-fmn.firebaseapp.com',VITE_USE_EMULATORS:'true'}});
let serverOutput='';server.stdout.on('data',d=>{serverOutput+=d;});server.stderr.on('data',d=>{serverOutput+=d;});
let browser;
try{
 for(let i=0;i<100;i++){if(server.exitCode!==null)throw new Error('Test server failed: '+serverOutput);try{if((await fetch(origin)).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));if(i===99)throw new Error('Test server did not start.');}
 const browserType=process.env.FMN_TEST_BROWSER==='webkit'?webkit:chromium;
 browser=await browserType.launch({headless:true});
 const context=await browser.newContext(process.env.FMN_TEST_BROWSER==='webkit'?{
   viewport:{width:390,height:844},
   userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
 }:{});
 const forbidden=[];const requests=[];let trusted=false,owner=false;
 const admin={devices:[{id:'synthetic-device',label:'Synthetic Phone',method:'home',createdAt:Date.now(),lastSeen:Date.now(),revoked:false,pendingFirebaseRevoke:false}],home:{paused:true},currentIp:'203.0.113.7'};
 await context.route('**/*',async route=>{
   const request=route.request();const url=new URL(request.url());const path=url.pathname;
   if(!['127.0.0.1','localhost'].includes(url.hostname)){forbidden.push(url.origin);return route.abort();}
   if(url.origin===origin && (path.startsWith('/auth/') || path.startsWith('/api/'))){
     requests.push({path,body:request.postDataJSON()});
     const send=(data,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
     if(path==='/auth/enroll/home')trusted=true;
     if(path==='/auth/bootstrap'||path==='/auth/enroll/home')return send(trusted?{customToken:token}:{authorized:false},trusted?200:401);
     if(path==='/auth/status')return send({authorized:trusted},trusted?200:401);
     if(path==='/auth/owner/start'){owner=true;return send({url:'/auth/owner/complete'});}
     if(path==='/auth/owner/complete')return route.fulfill({status:303,headers:{Location:'/stats'}});
     if(path==='/auth/logout'){trusted=false;return send({success:true});}
     if(path.startsWith('/api/admin/')&&!owner)return send({error:'Verify the owner email to manage devices.'},403);
     if(path==='/api/admin/devices')return send(admin);
     if(path==='/api/admin/home-network/current'){admin.home.ipv4=admin.currentIp;return send({home:admin.home});}
     if(path==='/api/admin/home-network/pause'){admin.home.paused=request.postDataJSON().paused;return send({home:admin.home});}
     if(path==='/api/admin/devices/label'){admin.devices[0].label=request.postDataJSON().label;return send({success:true});}
     if(path==='/api/admin/devices/revoke')return send({results:[{firebase:'complete'}]});
     return send({error:'No provider calls in this test'},503);
   }
   if(![origin,'http://127.0.0.1:8180','http://127.0.0.1:9199'].includes(url.origin)){forbidden.push(url.origin);return route.abort();}
   return route.continue();
 });
 const page=await context.newPage();
 if(process.env.FMN_TEST_STALLED_IDB==='true') await page.addInitScript(()=>{
   const open=indexedDB.open.bind(indexedDB);
   indexedDB.open=(name,...args)=>String(name).includes('firestore')?new EventTarget():open(name,...args);
 });
 await page.addInitScript(()=>localStorage.setItem('fmn_invite_code','familypizza'));
 await page.goto(origin+'/?invite=familypizza');
 await page.getByRole('button',{name:'Verify family email',exact:true}).waitFor();
 assert.equal(await page.getByText('Browser Synthetic Film',{exact:true}).count(),0);
 await page.getByRole('button',{name:'Use my home connection'}).click();
 if(process.env.FMN_TEST_EXPECT_LOAD_ERROR==='true') {
   await page.getByRole('button',{name:'Reload movie list',exact:true}).waitFor({timeout:20000});
   assert.equal(await page.getByText('Browser Synthetic Film',{exact:true}).count(),0);
   console.log('Passed bounded movie-load failure: a stalled Firestore cache shows a retry screen instead of an endless pizza spinner.');
 } else {
 await page.getByText('Browser Synthetic Film',{exact:true}).first().waitFor({timeout:20000});
 assert.equal(new URL(page.url()).search,'');
 if(process.env.FMN_TEST_BROWSER==='webkit' && process.env.FMN_TEST_STALLED_IDB==='true') {
   await page.reload();
   await page.getByText('Browser Synthetic Film',{exact:true}).first().waitFor({timeout:20000});
   console.log('Passed iPhone WebKit sign-in, real emulator movie sync and reload with Firestore IndexedDB permanently stalled.');
 } else {
 await page.goto(origin+'/stats');await page.getByRole('heading',{name:'Device access',exact:true}).waitFor();
 await page.getByRole('button',{name:'Show trusted devices'}).click();
 await page.getByText('Verify the owner email to manage devices.',{exact:true}).waitFor();
 assert.equal(await page.getByRole('button',{name:'Verify family email',exact:true}).count(),0);
 await page.getByRole('button',{name:'Verify owner email',exact:true}).click();
 await page.getByRole('button',{name:'Show trusted devices'}).click();
 await page.getByRole('button',{name:'Set Current IP as Trusted Home Network'}).waitFor();
 await page.getByRole('button',{name:'Set Current IP as Trusted Home Network'}).click();
 await page.getByText('This connection is saved as home. No deployment needed.',{exact:true}).waitFor();
 assert.deepEqual(requests.find(r=>r.path==='/api/admin/home-network/current').body,{});
 await page.getByLabel('Pause automatic home enrollment').uncheck();
 await page.waitForFunction(()=>!document.querySelector('input[type="checkbox"]')?.disabled);
 await page.getByLabel('Device name').fill('Renamed Synthetic Phone');
 const labeled=page.waitForResponse(r=>r.url().endsWith('/api/admin/devices/label'));
 await page.getByLabel('Device name').press('Tab');await labeled;
 await page.screenshot({path:'.test-build/device-access.png',fullPage:true});
 await page.getByRole('button',{name:'Forget this device'}).click();
 await page.waitForURL(url => url.searchParams.has('signedOut'));
 await page.getByRole('button',{name:'Verify family email',exact:true}).waitFor();
 assert.ok(new URL(page.url()).search.includes('signedOut'));
 // External posters/fonts are intentionally blocked; no production Auth/Firestore/API calls are allowed.
 assert.ok(!forbidden.some(v=>/(firestore|identitytoolkit|securetoken)\.googleapis|cloudfunctions|firebaseio/.test(v)),JSON.stringify(forbidden));
 await page.setViewportSize({width:390,height:844});
 await page.screenshot({path:'.test-build/sign-in-mobile.png',fullPage:true});
 const checkbox=page.getByRole('checkbox',{name:'Remember this device'});
 assert.equal(await checkbox.evaluate(el=>getComputedStyle(el).fontSize),'16px');
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
 console.log(`Passed isolated ${browserType.name()} gate, real emulator custom-token sign-in and named-database sync, legacy-invite rejection, owner UI, home-IP action, logout, and mobile layout checks. Stalled Firestore IndexedDB: ${process.env.FMN_TEST_STALLED_IDB==='true'}. Email/owner endpoints were mocked; no physical-device validation is claimed.`);
 }
 }
 await context.close();
}finally{await browser?.close();server.kill();}
