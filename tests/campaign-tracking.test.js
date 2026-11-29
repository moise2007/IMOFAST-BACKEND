const test = require('node:test');
const assert = require('node:assert/strict');
const storage = new Map();
let sequence = 0;
const db = {
 collection(name) {
   return { doc(id = `event${++sequence}`) {
     const key = `${name}/${id}`;
     return {
       key,
       async get() { return {data: () => storage.get(key)}; },
       async create(value) {
         if (storage.has(key)) throw Object.assign(new Error('exists'), {code: 6});
         storage.set(key, value);
       }
     };
   }};
 },
 async runTransaction(fn) {
   return fn({get: ref => ref.get(), set: (ref, value) => storage.set(ref.key, value)});
 }
};
const config = require.resolve('../src/config/firebase');
require.cache[config]={id:config,filename:config,loaded:true,exports:{db}};
const {recordPage,recordConversion}=require('../src/services/metrics/campaign.service');
test('direct navigation retains campaign and session; a changed campaign starts a session',async()=>{
 storage.clear();
 const req={anonymousId:'visitor',body:{acquisition:{source:'facebook',campaign:'test',medium:'cpc'},device:{type:'mobile'}}};
 await recordPage(req,{country:'Cameroun'});
 const first=storage.get('campaignVisitors/visitor');
 await recordPage({...req,body:{}},null);
 const direct=storage.get('campaignVisitors/visitor');assert.equal(direct.attribution.source,'facebook');assert.equal(direct.session,first.session);
 await recordPage({...req,body:{acquisition:{source:'google',campaign:'test'}}},null);
 assert.notEqual(storage.get('campaignVisitors/visitor').session,first.session);
});
test('expired attribution resets and expired session renews',async()=>{
 storage.set('campaignVisitors/expired',{attribution:{source:'old'},attributedAt:'2020-01-01',lastAt:'2020-01-01',session:'old'});
 await recordPage({anonymousId:'expired',body:{}},null);
 const current=storage.get('campaignVisitors/expired');assert.equal(current.attribution.source,'direct');assert.notEqual(current.session,'old');
});
test('successful conversions deduplicate entities and ignore missing visitor and admins',async()=>{
 const req={signedCookies:{anonymousId:'visitor'},user:{role:'locataire'}};
 await recordConversion(req,'inscriptions',{id:'user1'});await recordConversion(req,'inscriptions',{id:'user1'});
 const count=()=>[...storage.values()].filter(v=>v.type==='inscriptions').length;
 assert.equal(count(),1);await recordConversion({...req,user:{role:'admin'}},'inscriptions',{id:'admin'});await recordConversion({signedCookies:{}},'inscriptions',{id:'missing'});assert.equal(count(),1);
});
