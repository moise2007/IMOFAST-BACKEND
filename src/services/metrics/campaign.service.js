const { db } = require('../../config/firebase');
const { attribution } = require('../../utils/admin/campaigns');
const { randomUUID, createHash } = require('node:crypto');
exports.recordPage = async (req, location) => {
  const visitor = req.anonymousId;
  const now = new Date(), at = now.toISOString();
  const input = attribution(req.body?.acquisition);
  const ref = db.collection('campaignVisitors').doc(visitor);
  await db.runTransaction(async tx => {
    const snapshot = await tx.get(ref), previous = snapshot.data() || {};
    const changed = input.source !== 'direct' && JSON.stringify(input) !== JSON.stringify(previous.attribution);
    const expired = !previous.attributedAt || +now - Date.parse(previous.attributedAt) > 30 * 86400000;
    const selected = (input.source !== 'direct' || expired) ? input : previous.attribution;
    const session = !previous.lastAt || +now-Date.parse(previous.lastAt) > 30*60000 || changed ? randomUUID() : previous.session;
    tx.set(ref, { attribution: selected, attributedAt: input.source !== 'direct' || expired ? at : previous.attributedAt, lastAt: at, session });
    tx.set(db.collection('campaignEvents').doc(), { type: 'page', visitor, session, at, attribution: selected, device: typeof req.body?.device?.type === 'string' ? req.body.device.type.slice(0,40) : null, country: location?.country || null });
  });
};
exports.recordConversion = async (req, type, entity, user = req.user) => {
  const visitor = req.signedCookies?.anonymousId;
  const id = entity?.idPublic || entity?.id;
  if (!visitor || !id || user?.role === 'admin') return;
  try {
    const snapshot = await db.collection('campaignVisitors').doc(visitor).get();
    const saved = snapshot.data();
    if (!saved) return;
    const at = new Date().toISOString();
    const selected = Date.now() - Date.parse(saved.attributedAt) <= 30*86400000 ? saved.attribution : attribution();
    const eventId = createHash('sha256').update(`${type}:${user?.role || req.role}:${id}`).digest('hex');
    await db.collection('campaignEvents').doc(eventId).create({ type, visitor, at, attribution: selected, profile: user?.typeProfil === 'agence' ? 'agence' : user?.role || req.role || 'inconnu' });
  } catch (error) { if (error.code !== 6) console.error('Campaign conversion:', error.message); }
};
