const { dateOf } = require('./analytics');
const { cityKey } = require('./listings');
function alertView(data, owner, id) {
  const fields = ['type','nature','natureAnnonce','ville','quartier','prix','prixMin','prixMax','frequence','duree','caution','nombreChambre','nombreDouche'];
  const criteria = Object.fromEntries(fields.map(key=>[key,data[key] ?? null]));
  return { idPublic:id, auteurId:data.auteurId || null, role:data.role || null, ...criteria, ville: typeof data.ville==='string' && data.ville.trim() ? data.ville.trim() : 'Ville non renseignée', equipements:Array.isArray(data.equipements)?data.equipements:[], securite:Array.isArray(data.securite)?data.securite:[], actif:data.actif!==false, views: Math.max(0, Number(data.nombreBailleursVus) || 0), createdAt:dateOf(data.createdAt)?.toISOString() || null, updatedAt:dateOf(data.updatedAt)?.toISOString() || null, owner:owner ? {nom:owner.nom || '',prenom:owner.prenom || '',email:owner.email || '',status:owner.status || ''} : null };
}
function alertStats(alerts, days, now=new Date()) {
  const start=new Date(now);start.setUTCHours(0,0,0,0);start.setUTCDate(start.getUTCDate()-days+1);
  const series=Array.from({length:days},(_,i)=>({date:new Date(+start+i*86400000).toISOString().slice(0,10),created:0}));
  const byDay=new Map(series.map(row=>[row.date,row]));
  const cities=new Map();
  for(const a of alerts){
    const date=dateOf(a.createdAt);if(date && date<=now){const day=byDay.get(date.toISOString().slice(0,10));if(day)day.created++;}
    const key=cityKey(a.ville);if(!cities.has(key))cities.set(key,{key,ville:a.ville,total:0,active:0,views:0});
    const row=cities.get(key);row.total++;if(a.actif)row.active++;row.views+=a.views;
  }
  return {series,cities:[...cities.values()].sort((a,b)=>b.total-a.total),totals:{total:alerts.length,active:alerts.filter(a=>a.actif).length,paused:alerts.filter(a=>!a.actif).length,created:series.reduce((sum,d)=>sum+d.created,0),views:alerts.reduce((sum,a)=>sum+a.views,0)}};
}
module.exports={alertView,alertStats};
