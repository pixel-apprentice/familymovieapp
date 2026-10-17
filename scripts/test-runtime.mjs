import fs from 'node:fs';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import { exportPKCS8, jwtVerify } from 'jose';
import assert from 'node:assert/strict';
const keys=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const serviceEmail='test@demo-fmn.iam.gserviceaccount.com';
const runtime=new Miniflare(convertV4MiniflareOptions({
  workers: [{
  name: 'runtime-test',
  compatibilityDate:'2026-10-17',compatibilityFlags:['nodejs_compat'],
  modules:[
    {type:'ESModule',path:'entry.mjs',contents:`import worker from './production.mjs'; import {customToken} from './test-utils.mjs'; export default {async fetch(request,env){if(new URL(request.url).pathname==='/test-native-signing')return Response.json({token:await customToken('device_runtime',env)});return worker.fetch(request,env);}};`},
    {type:'ESModule',path:'production.mjs',contents:fs.readFileSync('dist/_worker.js','utf8')},
    {type:'ESModule',path:'test-utils.mjs',contents:fs.readFileSync('.test-build/edge-test.mjs','utf8')}
  ],
  bindings:{APP_ORIGIN:'https://movies.test',GOOGLE_PROJECT_ID:'demo-fmn',GOOGLE_CLIENT_EMAIL:serviceEmail,GOOGLE_PRIVATE_KEY:await exportPKCS8(keys.privateKey),GOOGLE_PRIVATE_KEY_ID:'runtime-test'},
  serviceBindings:{ASSETS:async()=>new Response('synthetic static shell')},
  outboundService:async()=>{throw new Error('Runtime smoke tests forbid external network access');}
  }]
}));
try {
  const signed=await runtime.dispatchFetch('https://movies.test/test-native-signing');
  const {payload}=await jwtVerify((await signed.json()).token,keys.publicKey,{issuer:serviceEmail,audience:'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit'});
  assert.equal(payload.claims.family_device,true);assert.equal(payload.uid,'device_runtime');
  assert.equal(await(await runtime.dispatchFetch('https://movies.test/stats')).text(),'synthetic static shell');
  assert.equal((await runtime.dispatchFetch('https://movies.test/auth/bootstrap',{method:'POST'})).status,503);
  console.log('Passed workerd-native RS256 signing, static forwarding and fail-closed configuration checks. External network was blocked.');
} finally {await runtime.dispose();}
