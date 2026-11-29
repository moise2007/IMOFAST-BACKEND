const {db,admin}=require('../../config/firebase');
const {reviewSchema,moderationSchema,reportView,reportStats,sameTarget}=require('../../utils/admin/reports');
const valid=id=>typeof id==='string' && /^[A-Za-z0-9_-]{1,150}$/.test(id);
const actor=req=>req.user.id || req.user.idPublic || null;
async function targetFor(report,reader={get:q=>q.get()}){
 const collections={annonce:['annonce'],commentaire:['commentaire'],profil:['locataire','bailleur'],utilisateur:['locataire','bailleur'],bien:['bien']}[report.typeCible] || [];
 const found=[];
 for(const name of collections){const snap=await reader.get(db.collection(name).where('idPublic','==',report.idCible).limit(2));snap.docs.forEach(doc=>found.push({doc,collection:name}));}
 return found.length===1?found[0]:null;
}
function targetView(target){if(!target)return null;const d=target.doc.data();return {id:d.idPublic,type:target.collection,title:d.titre || d.nomAgence || [d.prenom,d.nom].filter(Boolean).join(' ') || d.type || 'Contenu signalé',message:target.collection==='commentaire'?d.message || '':target.collection==='annonce'?d.description || '':'',status:d.status || '',role:target.collection,adminSuspended:d.adminSuspended===true};}
exports.list=async(req,res)=>{try{const snap=await db.collection('signalement').get();const reports=snap.docs.map(d=>reportView(d.data(),d.id)).sort((a,b)=>(b.createdAt || '').localeCompare(a.createdAt || ''));res.json({success:true,reports,totals:reportStats(reports)});}catch{res.status(500).json({success:false,msg:'Impossible de charger les signalements'});}};
exports.detail=async(req,res)=>{
 if(!valid(req.params.id))return res.status(400).json({success:false,msg:'Identifiant invalide'});
 try{const doc=await db.collection('signalement').doc(req.params.id).get();if(!doc.exists)return res.status(404).json({success:false,msg:'Signalement introuvable'});const [review,target]=await Promise.all([db.collection('reportReviews').doc(doc.id).get(),targetFor(doc.data())]);res.json({success:true,report:reportView(doc.data(),doc.id),review:{note:review.data()?.note || '',version:review.data()?.version || 0},target:targetView(target)});}catch{res.status(500).json({success:false,msg:'Impossible de charger le dossier'});}
};
exports.review=async(req,res)=>{
 const parsed=reviewSchema.safeParse(req.body);if(!valid(req.params.id)||!parsed.success)return res.status(400).json({success:false,msg:'Statut ou note invalide (4 000 caractères maximum)'});
 try{const result=await db.runTransaction(async tx=>{
  const ref=db.collection('signalement').doc(req.params.id),privateRef=db.collection('reportReviews').doc(req.params.id);
  const [doc,review]=await Promise.all([tx.get(ref),tx.get(privateRef)]);if(!doc.exists)return 404;
  if(!sameTarget(doc.data(),parsed.data)||(review.data()?.version || 0)!==parsed.data.version)return 409;
  const now=admin.firestore.Timestamp.now();tx.update(ref,{statut:parsed.data.statut,updatedAt:now});
  tx.set(privateRef,{note:parsed.data.note,version:parsed.data.version+1,updatedAt:now,adminId:actor(req)});
  tx.set(db.collection('adminAudit').doc(),{action:'reviewReport',reportId:doc.id,from:doc.data().statut || 'en_attente',to:parsed.data.statut,adminId:actor(req),createdAt:now});return 200;
 });if(result!==200)return res.status(result).json({success:false,msg:result===409?'Le dossier a changé. Rechargez-le avant de sauvegarder.':'Signalement introuvable'});res.json({success:true});}catch{res.status(500).json({success:false,msg:'Enregistrement impossible'});}
};
exports.moderate=async(req,res)=>{
 const parsed=moderationSchema.safeParse(req.body);if(!valid(req.params.id)||!parsed.success)return res.status(400).json({success:false,msg:'Action invalide'});
 try{const result=await db.runTransaction(async tx=>{
  const report=await tx.get(db.collection('signalement').doc(req.params.id));if(!report.exists)return {code:404};
  const data=report.data();if(!sameTarget(data,parsed.data))return {code:409};
  if(!['en_attente','en_cours'].includes(data.statut || 'en_attente'))return {code:409};
  const target=await targetFor(data,tx);if(!target)return {code:404};
  const d=target.doc.data(),now=admin.firestore.Timestamp.now();
  let property=null,listing=null;
  if(target.collection==='annonce'){const snap=await tx.get(db.collection('bien').where('idPublic','==',d.bienId || '').limit(1));property=snap.docs[0]?.data() || {};}
  if(target.collection==='commentaire' && d.typeCible==='annonce'){const snap=await tx.get(db.collection('annonce').where('idPublic','==',d.cibleId).limit(1));listing=snap.docs[0];}
  if(parsed.data.action==='suspend' && target.collection==='annonce'){
   const patch={status:'suspendus',estPubliee:false,adminSuspended:true,publicationNotificationPending:false,updatedAt:now};tx.update(target.doc.ref,patch);require('../../repositories/annonce-keywords.repository').writeIndex(tx,{...d,...patch},property);
  }else if(parsed.data.action==='suspend' && ['locataire','bailleur'].includes(target.collection)){
   if(d.status!=='actif')return {code:409};
   tx.update(target.doc.ref,{status:'suspendus',finSuspension:null,dateSuspension:now,updatedAt:now});
  }else if(parsed.data.action==='deleteComment' && target.collection==='commentaire'){
   tx.delete(target.doc.ref);if(listing)tx.update(listing.ref,{'statistiques.commentaires':Math.max(0,(Number(listing.data().statistiques?.commentaires)||0)-1)});
  }else return {code:400};
  tx.set(db.collection('adminAudit').doc(),{action:parsed.data.action,reportId:report.id,targetType:target.collection,targetId:d.idPublic,adminId:actor(req),createdAt:now});
  return {code:200,listingId:target.collection==='annonce'?d.idPublic:null};
 });if(result.code!==200)return res.status(result.code).json({success:false,msg:result.code===409?'Dossier fermé ou cible modifiée. Rechargez le dossier.':result.code===404?'Le contenu signalé est indisponible.':'Action incompatible avec cette cible'});
 if(result.listingId)require('../../services/ApiService/selection-annonce.service').removeFromSelections(result.listingId);
 res.json({success:true});}catch{res.status(500).json({success:false,msg:'Action de modération impossible'});}
};
