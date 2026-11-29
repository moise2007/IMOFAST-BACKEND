const test=require('node:test');
const assert=require('node:assert/strict');
const {listingView,cityStats}=require('../src/utils/admin/listings');
test('city statistics group spelling variants and keep unknown cities',()=>{
 const rows=[listingView({idPublic:'1',status:'publier',verifie:true},{localisation:{ville:' Douala '}}),listingView({idPublic:'2',status:'suspendus'},{localisation:{ville:'DOUALA'}}),listingView({idPublic:'3',status:'brouillon'})];
 const stats=cityStats(rows);assert.equal(stats.length,2);assert.equal(stats[0].total,2);assert.equal(stats[0].published,1);assert.equal(stats[0].suspended,1);assert.equal(stats[0].certified,1);
});
test('expired and administratively suspended listings are not counted as published',()=>{
 const now=new Date('2026-11-29');
 assert.equal(listingView({status:'publier',dateExpiration:'2026-01-01'},{},now).status,'expirer');
 assert.equal(listingView({status:'publier',adminSuspended:true},{},now).status,'suspendus');
});
test('details expose allowed fields and safe media URLs only',()=>{
 const view=listingView({idPublic:'1',secret:'private',verifie:true,loyer:{prix:50000},createdAt:{seconds:1700000000}},{images:['javascript:bad','https://example.org/a.jpg'],localisation:{ville:'Yaoundé',quatier:'Bastos'}});
 assert.equal(view.secret,undefined);assert.equal(view.quartier,'Bastos');assert.equal(view.loyer[0].prix,50000);assert.equal(view.certified,true);assert.equal(view.images.length,1);assert.ok(view.createdAt);
});
