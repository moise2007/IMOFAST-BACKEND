const test=require('node:test');
const assert=require('node:assert/strict');
const express=require('express');
const request=require('supertest');
const cookieParser=require('cookie-parser');
const docs=new Map();
const firebase=require.resolve('../src/config/firebase');
require.cache[firebase]={id:firebase,filename:firebase,loaded:true,exports:{db:{collection(){return {doc(id){return {async get(){return {exists:docs.has(id),data:()=>docs.get(id)};},async set(value){docs.set(id,value);},async update(patch){const previous=docs.get(id);docs.set(id,{...previous,...patch,pages:[...previous.pages,...patch.pages.union]});}};}};}},admin:{firestore:{FieldValue:{arrayUnion:(...values)=>({union:values})}}}}};
const session=require.resolve('../src/utils/session');require.cache[session]={id:session,filename:session,loaded:true,exports:{getToken:()=>null}};
const identity=require.resolve('../src/services/ApiService/session.service');require.cache[identity]={id:identity,filename:identity,loaded:true,exports:{resolveSession:async()=>null}};
const campaign=require.resolve('../src/services/metrics/campaign.service');require.cache[campaign]={id:campaign,filename:campaign,loaded:true,exports:{recordPage:async()=>{}}};
global.fetch=async()=>({ok:true,json:async()=>({country_name:'Cameroun',city:'Douala'})});
const {routerAnalitic}=require('../src/routes/analytic.route');
const {validateAnalytics}=require('../src/validators/analytics.validator');
const {visitorCookieOptions}=require('../src/middlewares/sessionAnaliticsMiddleware');
const {aggregateAnalytics}=require('../src/utils/admin/analytics');
const app=express();app.use(express.json());app.use(cookieParser('test-cookie-secret'));app.use('/api/analitic/initialize',validateAnalytics);app.use('/api/analitic',routerAnalitic);
test('first visit sets signed HttpOnly cookie and feeds dashboard; second reuses visitor',async()=>{
 docs.clear();const agent=request.agent(app);
 const first=await agent.post('/api/analitic/initialize').send({page:{path:'/annonces'},userAgent:'Mozilla/5.0',operatingSystem:{name:'Linux'},device:{type:'desktop'}});
 assert.equal(first.status,200);assert.equal(first.body.success,true);const cookie=first.headers['set-cookie'][0];assert.match(cookie,/anonymousId=s%3AAnnm_/);assert.match(cookie,/HttpOnly/);assert.match(cookie,/SameSite=Lax/);assert.doesNotMatch(cookie,/Domain=/);
 assert.equal(docs.size,1);assert.equal([...docs.values()][0].pages[0].path,'/annonces');assert.equal([...docs.values()][0].userAgent,'Mozilla/5.0');
 const second=await agent.post('/api/analitic/initialize').send({page:{path:'/annonce/demo'}});assert.equal(second.status,200);assert.equal(second.headers['set-cookie'],undefined);assert.equal(docs.size,1);
 const stats=aggregateAnalytics({analitic:[...docs.values()],locataire:[],bailleur:[],annonce:[],alerte:[]},7);assert.equal(stats.visitors,1);assert.equal(stats.totals.visites,2);assert.equal(stats.os[0].name,'Linux');
});
test('invalid payload rejected before cookie and untrusted cookie replaced',async()=>{
 const bad=await request(app).post('/api/analitic/initialize').send({page:{path:'https://evil.example'}});assert.equal(bad.status,400);assert.equal(bad.headers['set-cookie'],undefined);
 const unsigned=await request(app).post('/api/analitic/initialize').set('Cookie','anonymousId=forged').send({page:{path:'/'}});assert.equal(unsigned.status,200);assert.ok(unsigned.headers['set-cookie']);
});
test('HTTPS cookies are secure and host-only even for alternate hosts',()=>{
 const secure=visitorCookieOptions({secure:true});assert.equal(secure.secure,true);assert.equal(secure.sameSite,'none');assert.equal(secure.domain,undefined);assert.equal(visitorCookieOptions({secure:false}).secure,false);
});
