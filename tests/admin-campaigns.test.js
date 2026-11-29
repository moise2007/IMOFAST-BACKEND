const test = require('node:test');
const assert = require('node:assert/strict');
const {attribution,aggregate} = require('../src/utils/admin/campaigns');
const now = new Date('2026-11-29T18:00:00Z');
const a = {campaign:'Douala',source:'facebook',medium:'cpc'};
test('normalizes and limits untrusted UTM fields',()=>{assert.equal(attribution().source,'direct');assert.equal(attribution({source:' FACEBOOK '}).source,'facebook');assert.equal(attribution({campaign:'x'.repeat(200)}).campaign.length,120);assert.equal(attribution({source:{bad:true}}).source,'direct');});
test('deduplicates visitors/sessions while counting pages and conversions separately',()=>{
 const event={at:'2026-11-29T12:00:00Z',attribution:a,visitor:'v1',session:'s1',type:'page'};
 const result=aggregate([event,event,{...event,type:'inscriptions',profile:'agence'},{...event,type:'contacts'}],[{...a,date:'2026-11-29',amount:500}],7,now);
 const row=result.rows[0];assert.equal(row.pages,2);assert.equal(row.visitors,1);assert.equal(row.sessions,1);assert.equal(row.inscriptions,1);assert.equal(row.agence,1);assert.equal(row.conversion,100);assert.equal(row.costPerRegistration,500);assert.equal(row.contacts,1);assert.equal(result.series.length,7);
});
test('does not fabricate rates for costs or conversions without period visitors',()=>{
 const result=aggregate([{type:'inscriptions',visitor:'old',attribution:a,at:'2026-11-29T10:00:00Z'}],[{...a,date:'2026-11-01',amount:999}],7,now);
 assert.equal(result.rows[0].conversion,null);assert.equal(result.rows[0].spend,0);
 const costs=aggregate([],[{...a,date:'2026-11-29',amount:500}],7,now);assert.equal(costs.rows[0].costPerRegistration,null);
});
test('separates campaign sources and excludes events outside range',()=>{
 const e={type:'page',visitor:'a',session:'s',attribution:a,at:'2026-11-29T10:00:00Z'};
 const r=aggregate([e,{...e,attribution:{...a,source:'google'}},{...e,at:'2026-01-01T10:00:00Z'}],[],7,now);assert.equal(r.rows.length,2);assert.equal(r.rows.reduce((n,r)=>n+r.pages,0),2);
});
