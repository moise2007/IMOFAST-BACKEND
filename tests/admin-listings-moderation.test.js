const test=require('node:test');
const assert=require('node:assert/strict');
const data=new Map(), batchSizes=[];
let seq=0;
function collection(name, filters=[], count=Infinity){
 return {doc(id=`auto${++seq}`){return {key:`${name}/${id}`};},where(field,op,value){return collection(name,[...filters,[field,value]],count);},limit(n){return collection(name,filters,n);},async get(){const docs=[...data].filter(([key,row])=>key.startsWith(`${name}/`)&&filters.every(([field,value])=>row[field]===value)).slice(0,count).map(([key,row])=>({ref:{key},data:()=>row}));return {docs,empty:!docs.length};}};
}
const writer=()=>({update(ref,value){data.set(ref.key,{...data.get(ref.key),...value});},set(ref,value){data.set(ref.key,value);},delete(ref){data.delete(ref.key);}});
const db={collection,async runTransaction(fn){return fn({...writer(),get:query=>query.get()});},batch(){const ops=[];return {delete(ref){ops.push(ref);},async commit(){batchSizes.push(ops.length);ops.forEach(ref=>data.delete(ref.key));}};}};
const config=require.resolve('../src/config/firebase');require.cache[config]={id:config,filename:config,loaded:true,exports:{db,admin:{firestore:{Timestamp:{now:()=>new Date()}}}}};
const index=require.resolve('../src/repositories/annonce-keywords.repository');require.cache[index]={id:index,filename:index,loaded:true,exports:{writeIndex(tx,a){tx.set({key:`annonce_motscles/${a.idPublic}`},{status:a.status});}}};
const repo=require('../src/repositories/annonce.repository');
test('bailleur cannot override admin suspension; admin updates index and audit',async()=>{
 data.clear();data.set('annonce/a',{idPublic:'pub',bienId:'b',status:'suspendus',adminSuspended:true});
 await assert.rejects(repo.update('pub',{status:'publier'}),/suspendue/);
 assert.equal(data.get('annonce/a').status,'suspendus');
 await repo.update('pub',{verifie:true},{adminOverride:true,audit:{action:'certify'}});
 assert.equal(data.get('annonce/a').verifie,true);assert.equal(data.get('annonce_motscles/pub').status,'suspendus');assert.ok([...data.keys()].some(key=>key.startsWith('adminAudit/')));
});
test('deletion removes search index and more than 500 dependencies in bounded batches',async()=>{
 data.clear();batchSizes.length=0;data.set('annonce/a',{idPublic:'pub'});data.set('annonce_motscles/pub',{});data.set('bien/keep',{});
 for(let i=0;i<805;i++)data.set(`favoris/${i}`,{annonceId:'pub'});
 data.set('candidature/1',{annonceId:'pub'});data.set('favoris/other',{annonceId:'other'});
 await repo.remove('pub');assert.equal(data.has('annonce/a'),false);assert.equal(data.has('annonce_motscles/pub'),false);assert.ok(data.has('bien/keep'));assert.ok(data.has('favoris/other'));assert.ok(batchSizes.every(n=>n<=400));assert.equal(data.size,2);
 await repo.remove('pub');assert.equal(data.size,2);
});
