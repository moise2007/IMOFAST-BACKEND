const { db, admin } = require('../../config/firebase');
const repository = require('../../repositories/annonce.repository');
const { listingView, cityStats } = require('../../utils/admin/listings');
const validId = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,100}$/.test(value);
exports.list = async (req,res) => {
  try {
    const [annonces,biens] = await Promise.all([db.collection('annonce').get(),db.collection('bien').select('idPublic','localisation','images','type','typeBien','superficie').get()]);
    const properties = new Map(biens.docs.map(d=>[d.data().idPublic,d.data()]));
    const listings = annonces.docs.map(d=>listingView(d.data(),properties.get(d.data().bienId) || {})).sort((a,b)=>(b.createdAt || '').localeCompare(a.createdAt || ''));
    res.json({success:true,listings,cities:cityStats(listings)});
  } catch {res.status(500).json({success:false,msg:'Impossible de charger les annonces'});}
};
exports.action = async (req,res) => {
  const {id} = req.params, action = req.body?.action;
  if (!validId(id) || !['suspend','certify','uncertify'].includes(action)) return res.status(400).json({success:false,msg:'Action invalide'});
  try {
    const patch = action==='suspend' ? {status:'suspendus',estPubliee:false,adminSuspended:true,publicationNotificationPending:false} : {verifie:action==='certify'};
    const updated=await repository.update(id,patch,{adminOverride:true,audit:{action,adminId:req.user.id || req.user.idPublic || null}});
    if(!updated)return res.status(404).json({success:false,msg:'Annonce introuvable'});
    require('../../services/ApiService/selection-annonce.service').removeFromSelections(id);
    res.json({success:true});
  }catch{res.status(500).json({success:false,msg:'Impossible de modifier l’annonce'});}
};
exports.remove = async (req,res) => {
  const {id}=req.params;
  if(!validId(id))return res.status(400).json({success:false,msg:'Identifiant invalide'});
  try {
    // Delete publication and search index atomically, then clean dependencies in bounded batches.
    await repository.remove(id);
    require('../../services/ApiService/selection-annonce.service').removeFromSelections(id);
    await db.collection('adminAudit').add({action:'deleteListing',listingId:id,adminId:req.user.id || req.user.idPublic || null,createdAt:admin.firestore.Timestamp.now()});
    res.json({success:true});
  }catch{res.status(500).json({success:false,msg:'Suppression incomplète. Actualisez puis réessayez.'});}
};
