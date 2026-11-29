const { db } = require('../../config/firebase');
const { z } = require('zod');
const { aggregate, attribution } = require('../../utils/admin/campaigns');
exports.list = async (req, res) => {
  const days = Number(req.query.days || 30);
  if (![7,30,90].includes(days)) return res.status(400).json({success:false,msg:'Période invalide'});
  try {
    const start = new Date(); start.setUTCHours(0,0,0,0); start.setUTCDate(start.getUTCDate()-days+1);
    const [events,costs] = await Promise.all([db.collection('campaignEvents').where('at','>=',start.toISOString()).get(),db.collection('campaignCosts').where('date','>=',start.toISOString().slice(0,10)).get()]);
    const expenses = costs.docs.map(d=>({id:d.id,...d.data()}));
    res.json({success:true,...aggregate(events.docs.map(d=>d.data()),expenses,days), expenses, currency:'XAF'});
  } catch { res.status(500).json({success:false,msg:'Impossible de charger les campagnes'}); }
};
const schema = z.object({campaign:z.string().trim().min(1).max(120),source:z.string().trim().min(1).max(120),medium:z.string().trim().min(1).max(120),amount:z.number().positive().max(1e10),date:z.iso.date()}).strict();
exports.addCost = async (req,res) => {
  const parsed = schema.safeParse(req.body);
  if (!parsed.success || parsed.data.date > new Date().toISOString().slice(0,10)) return res.status(400).json({success:false,msg:'Indiquez une date passée ou actuelle et un montant positif en XAF'});
  try { await db.collection('campaignCosts').add({...attribution(parsed.data),amount:parsed.data.amount,date:parsed.data.date,createdBy:req.user.id || req.user.idPublic || null});res.status(201).json({success:true}); }
  catch { res.status(500).json({success:false,msg:'Enregistrement impossible'}); }
};
exports.deleteCost = async (req,res) => {
  if (!/^[A-Za-z0-9_-]{1,150}$/.test(req.params.id)) return res.status(400).json({success:false});
  try { await db.collection('campaignCosts').doc(req.params.id).delete();res.json({success:true}); }
  catch {res.status(500).json({success:false,msg:'Suppression impossible'});}
};
