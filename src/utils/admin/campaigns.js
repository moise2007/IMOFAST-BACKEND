const clean = value => typeof value === 'string' ? value.trim().slice(0, 120) : '';
function attribution(input = {}) {
  const campaign = clean(input.campaign), source = clean(input.source).toLowerCase(), medium = clean(input.medium).toLowerCase();
  return { campaign: campaign || '(sans campagne)', source: source || (campaign ? '(source inconnue)' : 'direct'), medium: medium || '(non défini)', content: clean(input.content), term: clean(input.term) };
}
const keyOf = a => JSON.stringify([a.campaign, a.source, a.medium]);
function aggregate(events, costs, days, now = new Date()) {
  const start = new Date(now); start.setUTCHours(0, 0, 0, 0); start.setUTCDate(start.getUTCDate() - days + 1);
  const series = Array.from({length: days}, (_, i) => ({date: new Date(+start + i * 86400000).toISOString().slice(0,10), pages: 0, inscriptions: 0}));
  const rows = new Map();
  const get = a => { const key = keyOf(a); if (!rows.has(key)) rows.set(key, {...a, key, pages: 0, inscriptions: 0, locataire: 0, bailleur: 0, agence: 0, annonces: 0, alertes: 0, contacts: 0, spend: 0, visitors: new Set(), sessions: new Set(), converts: new Set(), devices: {}, countries: {}, content: {}}); return rows.get(key); };
  for (const e of events) {
    if (new Date(e.at) < start || new Date(e.at) > now) continue;
    const row = get(attribution(e.attribution));
    const day = series.find(d => d.date === e.at.slice(0,10));
    if (e.type === 'page') {
      row.pages++; row.visitors.add(e.visitor); row.sessions.add(e.session);
      if (day) day.pages++;
      for (const [field, value] of [['devices', e.device], ['countries', e.country], ['content', e.attribution?.content]]) { const label = value || 'Non renseigné'; row[field][label] = (row[field][label] || 0) + 1; }
    } else if (['inscriptions','annonces','alertes','contacts'].includes(e.type)) {
      row[e.type]++;
      if (e.type === 'inscriptions') { if (['locataire','bailleur','agence'].includes(e.profile)) row[e.profile]++; row.converts.add(e.visitor); if (day) day.inscriptions++; }
    }
  }
  for (const c of costs) { if (c.date >= start.toISOString().slice(0,10) && c.date <= now.toISOString().slice(0,10)) get(attribution(c)).spend += c.amount; }
  return {series, rows: [...rows.values()].map(r => ({...r, visitors: r.visitors.size, sessions: r.sessions.size, converts: undefined, conversion: r.visitors.size ? [...r.converts].filter(v => r.visitors.has(v)).length / r.visitors.size * 100 : null, costPerRegistration: r.inscriptions ? r.spend / r.inscriptions : null})).sort((a,b) => b.pages-a.pages)};
}
module.exports = { attribution, keyOf, aggregate };
