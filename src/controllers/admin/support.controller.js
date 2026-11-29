const {db}=require('../../config/firebase');
const {SUPPORT_ID,participant}=require('../../services/support/conversations');
const messages=require('../../services/ApiService/message.service');
const {dateOf}=require('../../utils/admin/analytics');
const {z}=require('zod');
const valid=id=>/^support_[a-f0-9]{64}$/.test(id || '');
exports.list=async(req,res)=>{try{const snap=await db.collection('conversation').where('type','==','support').get();const conversations=await Promise.all(snap.docs.map(async d=>{const c=d.data();const users=await db.collection(c.ownerRole).where('idPublic','==',c.ownerId).select('nom','prenom','nomAgence','status','typeProfil').limit(1).get();const user=users.docs[0]?.data();return {id:c.idPublic,name:user?.nomAgence || [user?.prenom,user?.nom].filter(Boolean).join(' ') || 'Compte indisponible',role:user?.typeProfil==='agence'?'agence':c.ownerRole,ownerId:c.ownerId,status:user?.status || '',unread:c.nonLus?.[SUPPORT_ID] || 0,lastMessage:c.dernierMessage?.contenu || '',updatedAt:dateOf(c.updatedAt)?.toISOString() || null};}));conversations.sort((a,b)=>(b.updatedAt || '').localeCompare(a.updatedAt || ''));res.json({success:true,conversations});}catch{res.status(500).json({success:false,msg:'Impossible de charger les conversations'});}};
async function getSupport(id){if(!valid(id))return null;const doc=await db.collection('conversation').doc(id).get();return doc.exists && doc.data().type==='support'?doc:null;}
exports.read=async(req,res)=>{try{const doc=await getSupport(req.params.id);if(!doc)return res.status(404).json({success:false,msg:'Conversation introuvable'});const cursor=req.query.lastId;if(cursor && (typeof cursor!=='string'||cursor.length>150))return res.status(400).json({success:false});const result=await messages.getMessages({conversationId:doc.id,auteurId:SUPPORT_ID,lastId:cursor});
 if(!cursor)await db.runTransaction(async tx=>{const current=await tx.get(doc.ref);if(current.exists && String(dateOf(current.data().updatedAt))===String(dateOf(doc.data().updatedAt)))tx.update(doc.ref,{[`nonLus.${SUPPORT_ID}`]:0});});
 if(result.readMessageIds?.length)req.app.get('io')?.to(doc.data().ownerId).emit('messagesRead',{conversationId:doc.id,readBy:SUPPORT_ID,readAt:Date.now()});
 res.json({success:true,messages:result.messages,hasMore:result.hasMore});}catch{res.status(500).json({success:false,msg:'Impossible de charger les messages'});}};
const input=z.object({contenu:z.string().trim().min(1).max(4000),messageId:z.string().uuid()}).strict();
exports.send=async(req,res)=>{const parsed=input.safeParse(req.body);if(!parsed.success)return res.status(400).json({success:false,msg:'Message invalide (4 000 caractères maximum)'});try{const doc=await getSupport(req.params.id);if(!doc)return res.status(404).json({success:false,msg:'Conversation introuvable'});const c=doc.data();const messageId=require('node:crypto').createHash('sha256').update(`${doc.id}:${parsed.data.messageId}`).digest('hex');const message=await messages.sendMessage({conversationId:doc.id,auteurId:SUPPORT_ID,auteur:{...participant,role:'admin'},messageId,data:{type:'texte',contenu:parsed.data.contenu}});const fresh=(await doc.ref.get()).data();req.app.get('io')?.to(c.ownerId).emit('newMessage',{message,conversation:{...fresh,autreParticipant:participant}});res.json({success:true,message});}catch{res.status(500).json({success:false,msg:'Impossible d’envoyer le message. Votre texte est conservé.'});}};
exports.removeMessage=async(req,res)=>{
 const id=req.params.messageId;
 if(!valid(req.params.id)||!/^[-a-zA-Z0-9_]{1,150}$/.test(id))return res.status(404).json({success:false});
 try{
  const ownerId=await db.runTransaction(async tx=>{
   const ref=db.collection('conversation').doc(req.params.id);
   const [doc,found]=await Promise.all([tx.get(ref),tx.get(db.collection('message').where('idPublic','==',id).limit(1))]);
   const message=found.docs[0];
   if(!doc.exists||doc.data().type!=='support'||!message||message.data().conversationId!==doc.id||message.data().auteurId!==SUPPORT_ID)return null;
   tx.update(message.ref,{supprime:true,contenu:''});
   if(doc.data().dernierMessage?.idAuteur===SUPPORT_ID && +dateOf(doc.data().dernierMessage.createdAt)===+dateOf(message.data().createdAt))tx.update(ref,{'dernierMessage.contenu':'Message supprimé'});
   return doc.data().ownerId;
  });
  if(!ownerId)return res.status(404).json({success:false});
  req.app.get('io')?.to(ownerId).emit('successDeleteMessage',{success:true,messageId:id});
  res.json({success:true});
 }catch{res.status(500).json({success:false,msg:'Suppression impossible'});}
};
