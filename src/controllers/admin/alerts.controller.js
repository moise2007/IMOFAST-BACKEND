const {db,admin}=require('../../config/firebase');
const {alertView,alertStats}=require('../../utils/admin/alerts');
const validId=id=>typeof id==='string' && /^[A-Za-z0-9_-]{1,100}$/.test(id);
exports.list=async(req,res)=>{
 const days=Number(req.query.days || 30);
 if(![7,30,90].includes(days))return res.status(400).json({success:false,msg:'Période invalide'});
 try{
  const [alerts,owners]=await Promise.all([db.collection('alerte').get(),db.collection('locataire').select('idPublic','nom','prenom','email','status').get()]);
  const byId=new Map(owners.docs.map(d=>[d.data().idPublic,d.data()]));
  const rows=alerts.docs.map(d=>alertView(d.data(),d.data().role==='locataire'?byId.get(d.data().auteurId):null,d.id)).sort((a,b)=>(b.createdAt || '').localeCompare(a.createdAt || ''));
  res.json({success:true,alerts:rows,...alertStats(rows,days)});
 }catch{res.status(500).json({success:false,msg:'Impossible de charger les alertes'});}
};
exports.mutate=async(req,res)=>{
 const action=req.method==='DELETE'?'delete':req.body?.action;
 if(!validId(req.params.id)||!['pause','activate','delete'].includes(action))return res.status(400).json({success:false,msg:'Action invalide'});
 try{
  const changed=await db.runTransaction(async tx=>{
   const ref=db.collection('alerte').doc(req.params.id),snap=await tx.get(ref);
   if(!snap.exists)return false;
   const now=admin.firestore.Timestamp.now();
   if(action==='delete')tx.delete(ref);else tx.update(ref,{actif:action==='activate',updatedAt:now});
   tx.set(db.collection('adminAudit').doc(),{action:`alert:${action}`,alertId:req.params.id,adminId:req.user.id || req.user.idPublic || null,createdAt:now});return true;
  });
  if(!changed)return res.status(404).json({success:false,msg:'Alerte introuvable'});
  res.json({success:true});
 }catch{res.status(500).json({success:false,msg:'Impossible de modifier cette alerte'});}
};
