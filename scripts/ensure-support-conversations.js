require('dotenv').config({quiet:true});
const {db,admin}=require('../src/config/firebase');
const {ensureSupport,supportId}=require('../src/services/support/conversations');
async function main(){
 const apply=process.argv.includes('--apply');const result={mode:apply?'apply':'dry-run',accounts:0,existing:0,created:0,missing:0,skipped:0};
 for(const role of ['locataire','bailleur']){
  let cursor;
  do{
   let query=db.collection(role).orderBy(admin.firestore.FieldPath.documentId()).limit(100);
   if(cursor)query=query.startAfter(cursor);
   const page=await query.get();
   for(const doc of page.docs){const user=doc.data();result.accounts++;if(!user.idPublic){result.skipped++;continue;}
    const existing=await db.collection('conversation').doc(supportId(role,user.idPublic)).get();
    if(existing.exists)result.existing++;else result.missing++;
    if(apply){await ensureSupport(role,user.idPublic,doc.ref);if(!existing.exists)result.created++;}
   }
   cursor=page.docs.length===100?page.docs.at(-1):null;
  }while(cursor);
 }
 console.log(JSON.stringify(result));
}
main().catch(error=>{console.error('Support migration failed:',error.code || error.name,error.message);process.exitCode=1;});
