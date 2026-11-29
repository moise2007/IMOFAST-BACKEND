const test=require('node:test');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const records=new Map(),sent=[],emitted=[];
const id='support_'+'a'.repeat(64);
const db={collection(name){return {doc(key){return {id:key,async get(){return {id:key,exists:records.has(`${name}/${key}`),data:()=>records.get(`${name}/${key}`),ref:this};}};}};}};
const config=require.resolve('../src/config/firebase');require.cache[config]={id:config,filename:config,loaded:true,exports:{db}};
const support=require.resolve('../src/services/support/conversations');require.cache[support]={id:support,filename:support,loaded:true,exports:{SUPPORT_ID:'support_actor',participant:{nom:'Service client'}}};
const service=require.resolve('../src/services/ApiService/message.service');require.cache[service]={id:service,filename:service,loaded:true,exports:{async sendMessage(args){sent.push(args);return {idPublic:args.messageId,contenu:args.data.contenu};}}};
const {send}=require('../src/controllers/admin/support.controller');
async function call(conversationId,body){const res={code:200,status(code){this.code=code;return this;},json(body){this.body=body;return this;}};await send({params:{id:conversationId},body,app:{get:()=>({to:owner=>({emit:(event,data)=>emitted.push({owner,event,data})})})}},res);return res;}
test('admin sending only accepts support conversations and bounded text',async()=>{
 assert.equal((await call('ordinary',{contenu:'Bonjour',messageId:crypto.randomUUID()})).code,404);
 assert.equal((await call(id,{contenu:'',messageId:crypto.randomUUID()})).code,400);
 records.set(`conversation/${id}`,{type:'ordinary'});assert.equal((await call(id,{contenu:'Bonjour',messageId:crypto.randomUUID()})).code,404);assert.equal(sent.length,0);
});
test('retries use same message id and server chooses the service identity and recipient',async()=>{
 records.set(`conversation/${id}`,{type:'support',ownerId:'user',idPublic:id});const messageId=crypto.randomUUID();
 const a=await call(id,{contenu:'Bonjour, comment vous aider ?',messageId});const b=await call(id,{contenu:'Bonjour, comment vous aider ?',messageId});assert.equal(a.code,200);assert.equal(b.code,200);assert.equal(sent[0].auteurId,'support_actor');assert.equal(sent[0].messageId,sent[1].messageId);assert.equal(emitted[0].owner,'user');assert.equal(emitted[0].event,'newMessage');
 assert.equal((await call(id,{contenu:'Bonjour',messageId,auteurId:'forged'})).code,400);
});
