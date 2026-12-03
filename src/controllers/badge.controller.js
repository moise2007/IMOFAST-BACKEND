const { db, admin } = require('../config/firebase');
exports.request = async (req, res) => {
  const ref = db.collection('bailleur').doc(req.user.id || req.user.userId);
  const result = await db.runTransaction(async tx => {
    const doc = await tx.get(ref);
    if (!doc.exists) return null;
    const verification = doc.data().verification || {};
    if (verification.isVerified || verification.isCertified || verification.badgeEnAttente) return verification;
    const patch = { badgeEnAttente: true, badgeRequestedAt: admin.firestore.Timestamp.now(), badgeDecision: null };
    tx.update(ref, Object.fromEntries(Object.entries(patch).map(([key, value]) => ['verification.' + key, value])));
    return { ...verification, ...patch };
  });
  if (!result) return res.status(404).json({ success: false });
  res.json({ success: true, verification: result });
};
