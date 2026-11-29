const test=require('node:test');
const assert=require('node:assert/strict');
const {reportView,reviewSchema,reportStats}=require('../src/utils/admin/reports');
test('report projection excludes internal fields and handles legacy state',()=>{const view=reportView({idCible:'a',note:'secret',emailAdminPending:true},'doc');assert.equal(view.statut,'en_attente');assert.equal(view.note,undefined);assert.equal(view.emailAdminPending,undefined);assert.equal(reportStats([view]).en_attente,1);});
test('review rejects invalid status, long notes and field injection',()=>{const input={statut:'en_cours',note:'Vérification',version:0,idCible:'target',typeCible:'profil'};assert.equal(reviewSchema.safeParse(input).success,true);for(const patch of [{statut:'admin'},{note:'x'.repeat(4001)},{version:-1},{idAuteur:'other'}])assert.equal(reviewSchema.safeParse({...input,...patch}).success,false);});
const data=new Map();let seq=0;
function col(name,filters=[],limit=Infinity){return {doc(id=`new-${++seq}`){const key=`${name}/${id}`;return {id,key,async get(){return {id,ref:this,exists:data.has(key),data:()=>data.get(key)};}};},where(field,op,value){return col(name,[...filters,[field,value]],limit);},limit(n){return col(name,filters,n);},async get(){const docs=[...data].filter(([key,row])=>key.startsWith(`${name}/`)&&filters.every(([f,v])=>row[f]===v)).slice(0,limit).map(([key,row])=>({id:key.split('/')[1],ref:{key},data:()=>row}));return {docs,empty:!docs.length};}};}
const db={collection:col,async runTransaction(fn){return fn({get:ref=>ref.get(),update(ref,value){data.set(ref.key,{...data.get(ref.key),...value});},set(ref,value){data.set(ref.key,value);},delete(ref){data.delete(ref.key);}});}};
const config=require.resolve('../src/config/firebase');require.cache[config]={id:config,filename:config,loaded:true,exports:{db,admin:{firestore:{Timestamp:{now:()=>new Date()}}}}};
const controller=require('../src/controllers/admin/reports.controller');
async function call(name,body,id='report'){const res={code:200,status(code){this.code=code;return this;},json(body){this.body=body;return this;}};await controller[name]({params:{id},body,user:{id:'admin'}},res);return res;}
test('notes remain private and stale review versions are rejected',async()=>{
 data.clear();data.set('signalement/report',{idPublic:'public',idCible:'user',typeCible:'profil',statut:'en_attente'});
 const body={statut:'en_cours',note:'Private decision',version:0,idCible:'user',typeCible:'profil'};
 assert.equal((await call('review',body)).code,200);assert.equal(data.get('signalement/report').note,undefined);assert.equal(data.get('reportReviews/report').note,'Private decision');assert.equal(data.get('signalement/report').statut,'en_cours');assert.equal((await call('review',body)).code,409);
});
test('moderation rejects changed target and closed reports',async()=>{
 data.set('signalement/report',{idCible:'comment',typeCible:'commentaire',statut:'traite'});data.set('commentaire/comment',{idPublic:'comment',message:'text'});
 assert.equal((await call('moderate',{action:'deleteComment',idCible:'other',typeCible:'commentaire'})).code,409);assert.equal((await call('moderate',{action:'deleteComment',idCible:'comment',typeCible:'commentaire'})).code,409);assert.ok(data.has('commentaire/comment'));
});
test('comment moderation deletes replies with parent and clamps listing counter',async()=>{
 data.set('signalement/report',{idCible:'comment',typeCible:'commentaire',statut:'en_cours'});data.set('commentaire/comment',{idPublic:'comment',message:'text',typeCible:'annonce',cibleId:'listing',reponses:[{message:'reply'}]});data.set('annonce/listing',{idPublic:'listing',statistiques:{commentaires:0}});
 assert.equal((await call('moderate',{action:'deleteComment',idCible:'comment',typeCible:'commentaire'})).code,200);assert.equal(data.has('commentaire/comment'),false);assert.equal(data.get('annonce/listing')['statistiques.commentaires'],0);assert.equal(data.get('signalement/report').statut,'en_cours');
});
test('user moderation suspends only the resolved target account',async()=>{
 data.set('signalement/report',{idCible:'user',typeCible:'profil',statut:'en_cours'});data.set('locataire/user',{idPublic:'user',status:'actif'});
 assert.equal((await call('moderate',{action:'suspend',idCible:'user',typeCible:'profil'})).code,200);assert.equal(data.get('locataire/user').status,'suspendus');assert.equal(data.get('locataire/user').finSuspension,null);
});
