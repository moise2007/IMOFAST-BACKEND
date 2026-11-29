const test=require('node:test');
const assert=require('node:assert/strict');
const {alertView,alertStats}=require('../src/utils/admin/alerts');
test('legacy alerts stay active and missing owners do not break details',()=>{
 const a=alertView({ville:' Douala ',auteurId:'gone',prix:75000,secret:'hidden'},null,'alert');
 assert.equal(a.actif,true);assert.equal(a.owner,null);assert.equal(a.ville,'Douala');assert.equal(a.prix,75000);assert.equal(a.secret,undefined);assert.deepEqual(a.equipements,[]);
});
test('owner projection excludes sensitive fields and preserves zero criteria',()=>{
 const a=alertView({nombreChambre:0,actif:false},{nom:'Martin',email:'test@example.org',password:'secret',cni:'private'},'alert');
 assert.equal(a.actif,false);assert.equal(a.nombreChambre,0);assert.equal(a.owner.password,undefined);assert.equal(a.owner.cni,undefined);
});
test('city stock is independent of creation window; curve zero fills and excludes future dates',()=>{
 const now=new Date('2026-11-29T12:00:00Z');
 const alerts=[alertView({ville:'Douala',createdAt:'2026-11-29',nombreBailleursVus:3},null,'a'),alertView({ville:'DOUALA',createdAt:'2025-01-01',actif:false,nombreBailleursVus:2},null,'b'),alertView({ville:'Yaoundé',createdAt:'2026-12-01'},null,'c')];
 const stats=alertStats(alerts,7,now);assert.equal(stats.series.length,7);assert.equal(stats.totals.created,1);assert.equal(stats.totals.total,3);assert.equal(stats.totals.active,2);assert.equal(stats.totals.paused,1);assert.equal(stats.totals.views,5);assert.equal(stats.cities[0].total,2);assert.equal(stats.cities[0].active,1);
});
