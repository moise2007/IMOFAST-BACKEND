const test = require('node:test');
const assert = require('node:assert/strict');
const participant = { idPublic: 'imofast_service_client', nom: 'Service client' };
const supportConversation = { idPublic: 'support_test', type: 'support', locataireId: participant.idPublic, updatedAt: 1, delete: { owner: true } };
const conversations = [supportConversation, ...Array.from({ length: 6 }, (_, i) => ({ idPublic: `c${i}`, locataireId: `u${i}`, updatedAt: 100 + i }))];
const queried = [];
function mock(path, exports) { const id = require.resolve(path); require.cache[id] = { id, filename: id, loaded: true, exports }; }
mock('../src/services/support/conversations', { participant });
mock('../src/utils/completudeProfil/completudeProfil.bailleur.utils', { calculerCompletudeBailleur: () => ({ pourcentage: 100, manquants: [] }) });
mock('../src/repositories/ownerHome.repository', {
  forOwner: async () => ({ annonces: [], biens: [], demandes: [], conversations }),
  favorites: async () => [],
  person: async id => { queried.push(id); return { idPublic: id, nom: 'Locataire' }; },
});
const { load } = require('../src/services/ApiService/ownerHome.service');
test('owner home keeps support first and resolves its virtual identity without a tenant lookup', async () => {
  const overview = await load({ idPublic: 'owner' });
  assert.equal(overview.conversations.length, 5);
  assert.equal(overview.conversations[0].idPublic, 'support_test');
  assert.deepEqual(overview.conversations[0].autreUser, participant);
  assert.equal(queried.includes(participant.idPublic), false);
  assert.equal(overview.conversations[1].idPublic, 'c5');
});
