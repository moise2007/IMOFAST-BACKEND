const { dateOf } = require('./analytics');
const { normalizeStatus } = require('../publication');
const cityKey = value => String(value || 'Ville non renseignée').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ');
function listingView(a, bien = {}, now = new Date()) {
  let status = normalizeStatus(a.status);
  if (status === 'publier' && a.dateExpiration && +new Date(a.dateExpiration) <= +now) status = 'expirer';
  if (a.adminSuspended) status = 'suspendus';
  const options = (Array.isArray(a.loyer) ? a.loyer : a.loyer ? [a.loyer] : []).map(p=>({prix:p.prix, duree:p.duree || null, caution:p.caution || 0, fraisVisite:p.fraisVisite || 0, min:p.min || 1}));
  const images = (Array.isArray(bien.images) ? bien.images : []).map(img=>typeof img === 'string' ? img : img?.url || img?.src).filter(url=>typeof url === 'string' && /^https?:\/\//.test(url));
  return { idPublic:a.idPublic, titre:a.titre || 'Annonce sans titre', description:a.description || '', bienId:a.bienId || null, bailleurId:a.bailleurId || null, ville:bien.localisation?.ville?.trim() || 'Ville non renseignée', quartier:bien.localisation?.quartier || bien.localisation?.quatier || '', status, adminSuspended: a.adminSuspended === true, certified:a.verifie === true, nature:a.nature || '', type:bien.typeBien || bien.type || '', superficie:bien.superficie ?? null, images, loyer:options, devise:a.devise || 'XAF', createdAt:dateOf(a.createdAt)?.toISOString() || null, dateExpiration:a.dateExpiration || null, views:Number(a.vues?.profonde ?? a.statistiques?.vues) || 0, favorites:Number(a.statistiques?.favoris) || 0, applications:Number(a.statistiques?.candidatures) || 0 };
}
function cityStats(listings) {
  const groups = new Map();
  for (const a of listings) {
    const key = cityKey(a.ville);
    if (!groups.has(key)) groups.set(key,{key,ville:a.ville,total:0,published:0,suspended:0,certified:0,views:0});
    const row=groups.get(key);row.total++;row.published+=a.status==='publier'?1:0;row.suspended+=a.status==='suspendus'?1:0;row.certified+=a.certified?1:0;row.views+=a.views;
  }
  return [...groups.values()].sort((a,b)=>b.total-a.total || a.ville.localeCompare(b.ville));
}
module.exports = {listingView,cityStats,cityKey};
