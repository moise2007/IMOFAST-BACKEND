const test=require('node:test');
const assert=require('node:assert/strict');
const data=new Map();let seq=0;
const db={collection(name){return {doc(id=`audit-${++seq}`){return {key:`${name}/${id}`};}};},async runTransaction(fn){return fn({async get(ref){return {exists:data.has(ref.key),data:()=>data.get(ref.key)};},update(ref,value){data.set(ref.key,{...data.get(ref.key),...value});},delete(ref){data.delete(ref.key);},set(ref,value){data.set(ref.key,value);}});}};
const path=require.resolve('../src/config/firebase');require.cache[path]={id:path,filename:path,loaded:true,exports:{db,admin:{firestore:{Timestamp:{now:()=>new Date()}}}}};
const {mutate}=require('../src/controllers/admin/alerts.controller');
async function call(action,id='a',method='PATCH'){const res={code:200,status(code){this.code=code;return this;},json(body){this.body=body;return this;}};await mutate({params:{id},body:{action},method,user:{id:'admin'}},res);return res;}
test('pause and activation preserve criteria and audit each action',async()=>{
 data.clear();data.set('alerte/a',{ville:'Douala',prix:50000});
 assert.equal((await call('pause')).code,200);assert.equal(data.get('alerte/a').actif,false);assert.equal(data.get('alerte/a').prix,50000);
 assert.equal((await call('activate')).code,200);assert.equal(data.get('alerte/a').actif,true);assert.equal([...data.keys()].filter(k=>k.startsWith('adminAudit/')).length,2);
});
test('invalid and missing alerts cannot be modified',async()=>{assert.equal((await call('invalid')).code,400);assert.equal((await call('pause','../bad')).code,400);assert.equal((await call('pause','missing')).code,404);});
test('delete removes only alert and preserves historical conversations',async()=>{data.set('conversation/keep',{});assert.equal((await call(null,'a','DELETE')).code,200);assert.equal(data.has('alerte/a'),false);assert.equal(data.has('conversation/keep'),true);});
