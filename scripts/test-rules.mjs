import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import { getFirestore, connectFirestoreEmulator, doc, getDoc, setDoc, updateDoc, deleteDoc, getDocs, collection, terminate } from 'firebase/firestore';
import { assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
const projectId = 'demo-fmn';
if (process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8180') throw new Error('Refusing rules tests without the isolated localhost emulator.');
const apps = []; const databases = [];
function client(name, claims) {
  const app = initializeApp({ projectId, apiKey: 'test-only', appId: 'test-only' }, name); apps.push(app);
  const db = getFirestore(app, 'movienight'); databases.push(db);
  connectFirestoreEmulator(db, '127.0.0.1', 8180, claims ? { mockUserToken: { sub: name, user_id: name, ...claims } } : undefined);
  return db;
}
const movie = { title: 'Synthetic Fixture', pickedBy: 'Mom', status: 'watched', ratings: { Mom: 3.5, Dad: 0, Jack: 0.5 }, date: 'Unknown' };
const value = v => (v && typeof v === 'object' && ('integerValue' in v || 'doubleValue' in v || 'stringValue' in v || 'booleanValue' in v || 'nullValue' in v))
  ? v
  : typeof v === 'string'
  ? {stringValue:v}
  : typeof v === 'number'
  ? (Number.isInteger(v) ? {integerValue:String(v)} : {doubleValue:v})
  : typeof v === 'boolean'
  ? {booleanValue:v}
  : Array.isArray(v)
  ? {arrayValue:{values:v.map(value)}}
  : {mapValue:{fields:Object.fromEntries(Object.entries(v).map(([k,x])=>[k,value(x)]))}};
async function seed(path, data) {
  const response = await fetch(`http://127.0.0.1:8180/v1/projects/${projectId}/databases/movienight/documents/${path}`, { method:'PATCH',headers:{Authorization:'Bearer owner','Content-Type':'application/json'},body:JSON.stringify({fields:value(data).mapValue.fields}) });
  assert.equal(response.status,200,await response.text());
}
try {
  await seed('movies/fixture',movie);
  await seed('movies/legacy',{...movie, legacyNote:'Preserve this field'});
  await seed('movies/legacy-int-tmdb',{title:'The Sheep Detectives',pickedBy:'Jack',status:'wishlist',ratings:{},tmdbId:1301421,releaseYear:'1987'});
  await seed('metadata/config',{isSeeded:true,currentTurnIndex:0,profiles:[{id:'Mom',name:'Mom',color:'#000'}]});
  await seed('_authConfig/home',{paused:false,ipv4:'203.0.113.7'});
  const guest=client('guest'); const anonymous=client('anonymous',{}); const falseClaim=client('falseClaim',{family_device:false}); const family=client('family',{family_device:true});
  let checks=0;
  const allowed=async promise=>{await assertSucceeds(promise);checks++;};
  const denied=async promise=>{await assertFails(promise);checks++;};
  for(const db of [guest,anonymous,falseClaim]) {
    await denied(getDoc(doc(db,'movies/fixture')));
    await denied(getDocs(collection(db,'movies')));
    await denied(setDoc(doc(db,'movies/new'),movie));
    await denied(updateDoc(doc(db,'movies/fixture'),{ratings:{Mom:5}}));
    await denied(deleteDoc(doc(db,'movies/fixture')));
  }
  // The database boundary must reject expired credentials even if Firebase
  // issued a fresh ID token from an earlier session's refresh credential.
  for (const [name, expiry] of [['expired', Date.now() - 1000], ['negative', -1], ['string', '0'], ['null', null], ['float', 1.5]]) {
    const expired = client(name, { family_device: true, family_device_expires_at: expiry });
    await denied(getDoc(doc(expired, 'movies/fixture')));
    await denied(getDocs(collection(expired, 'movies')));
    await denied(setDoc(doc(expired, 'movies/expiry-write'), movie));
    await denied(updateDoc(doc(expired, 'movies/fixture'), { ratings: { Mom: 5 } }));
    await denied(deleteDoc(doc(expired, 'movies/fixture')));
    await denied(getDoc(doc(expired, 'metadata/config')));
    await denied(setDoc(doc(expired, 'metadata/pulse'), { type: 'rating', timestamp: Date.now() }));
  }
  for (const [name, expiry] of [['temporary', Date.now() + 3600000], ['remembered', 0]]) {
    const valid = client(name, { family_device: true, family_device_expires_at: expiry });
    await allowed(getDoc(doc(valid, 'movies/fixture')));
    await allowed(setDoc(doc(valid, 'movies/' + name), movie));
    await allowed(deleteDoc(doc(valid, 'movies/' + name)));
  }
  await allowed(getDocs(collection(family,'movies')));
  await allowed(setDoc(doc(family,'movies/new'),movie));
  await allowed(updateDoc(doc(family,'movies/new'),{ratings:{Mom:4.5,Dad:0,Simone:0.5}}));
  await allowed(updateDoc(doc(family,'movies/new'),{ratings:{}}));
  for(const ratings of [{Mom:6},{Mom:-1},{Mom:'5'},{Mom:3.25}]) await denied(updateDoc(doc(family,'movies/new'),{ratings}));
  await denied(updateDoc(doc(family,'movies/new'),{title:''}));
  await denied(updateDoc(doc(family,'movies/new'),{status:'admin'}));
  await denied(updateDoc(doc(family,'movies/new'),{secret:'injected'}));
  await allowed(updateDoc(doc(family,'movies/legacy'),{ratings:{Dad:4.5}}));
  await denied(updateDoc(doc(family,'movies/legacy'),{legacyNote:'changed'}));

  // Existing movies with int tmdbId and string releaseYear:
  // 1. Updating ratings
  await allowed(updateDoc(doc(family,'movies/legacy-int-tmdb'),{ratings:{Mom:4.5,Dad:4}}));
  // 2. Marking watched (status and date)
  await allowed(updateDoc(doc(family,'movies/legacy-int-tmdb'),{status:'watched',date:'2026-10-25'}));
  // 3. Setting with merge
  await allowed(setDoc(doc(family,'movies/legacy-int-tmdb'),{ratings:{Jack:5}},{merge:true}));
  await allowed(deleteDoc(doc(family,'movies/legacy-int-tmdb')));

  // Direct create and set with int tmdbId and string releaseYear
  await allowed(setDoc(doc(family,'movies/created-int-tmdb'),{...movie,tmdbId:9614,releaseYear:'1996'}));
  await allowed(updateDoc(doc(family,'movies/created-int-tmdb'),{status:'watched',date:'2026-10-25'}));
  await allowed(setDoc(doc(family,'movies/created-int-tmdb'),{ratings:{Dad:5}},{merge:true}));
  await allowed(deleteDoc(doc(family,'movies/created-int-tmdb')));

  // Direct create with string tmdbId and int releaseYear
  await allowed(setDoc(doc(family,'movies/created-str-tmdb'),{...movie,tmdbId:'1301421',releaseYear:1987}));
  await allowed(deleteDoc(doc(family,'movies/created-str-tmdb')));

  // Invalid tmdbId tests
  await denied(setDoc(doc(family,'movies/invalid-tmdb-zero'),{...movie,tmdbId:0}));
  await denied(setDoc(doc(family,'movies/invalid-tmdb-neg'),{...movie,tmdbId:-1}));
  await denied(setDoc(doc(family,'movies/invalid-tmdb-toolong'),{...movie,tmdbId:'a'.repeat(101)}));

  // Invalid releaseYear tests
  await denied(setDoc(doc(family,'movies/invalid-year-low'),{...movie,releaseYear:1799}));
  await denied(setDoc(doc(family,'movies/invalid-year-high'),{...movie,releaseYear:2201}));
  await denied(setDoc(doc(family,'movies/invalid-year-toolong'),{...movie,releaseYear:'12345678901'}));
  await denied(setDoc(doc(family,'movies/invalid-year-float'),{...movie,releaseYear:1995.5}));

  // watchHistory tests (rewatches)
  await allowed(setDoc(doc(family,'movies/with-watch-history'),{...movie,watchHistory:['2024-12-20','2026-11-21']}));
  await allowed(updateDoc(doc(family,'movies/with-watch-history'),{watchHistory:['2024-12-20','2026-11-21']}));
  await denied(setDoc(doc(family,'movies/invalid-watch-history-str'),{...movie,watchHistory:'2024-12-20'}));
  await denied(updateDoc(doc(family,'movies/with-watch-history'),{watchHistory:'2024-12-20'}));
  await denied(setDoc(doc(family,'movies/invalid-watch-history-size'),{...movie,watchHistory:Array.from({length:101},(_,i)=>`2024-01-${String(i).padStart(2,'0')}`)}));
  await denied(updateDoc(doc(family,'movies/with-watch-history'),{watchHistory:Array.from({length:101},(_,i)=>`2024-01-${String(i).padStart(2,'0')}`)}));
  await allowed(deleteDoc(doc(family,'movies/with-watch-history')));

  await allowed(getDoc(doc(family,'metadata/config')));
  await allowed(updateDoc(doc(family,'metadata/config'),{currentTurnIndex:0}));
  await denied(updateDoc(doc(family,'metadata/config'),{isSeeded:false}));
  await denied(deleteDoc(doc(family,'metadata/config')));
  await denied(setDoc(doc(family,'metadata/another'),{currentTurnIndex:0}));
  await allowed(setDoc(doc(family,'metadata/pulse'),{type:'rating',target:'all',timestamp:Date.now(),userName:'Mom',movieTitle:'Synthetic Fixture',value:4.5}));
  for(const path of ['_authConfig/home','_authSessions/device','_authOwner/owner','_authAudit/entry','_authFlows/flow','_authRate/rate']) {
    await denied(getDoc(doc(family,path))); await denied(setDoc(doc(family,path),{family_device:true}));
  }
  await allowed(deleteDoc(doc(family,'movies/new')));
  console.log(`Passed ${checks} rules checks against named movienight database in the isolated demo-fmn emulator. No production access.`);
} finally {
  await Promise.all(databases.map(db=>terminate(db)));
  await Promise.all(apps.map(app=>deleteApp(app)));
}
