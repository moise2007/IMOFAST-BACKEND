const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const { database, Timestamp } = require('./helpers/backendHarness.cjs');
const { suspensionDetails } = require('../src/utils/accountStatus');
const { isExpired } = require('../src/utils/publication');
const response = () => ({ statusCode: 200, status(code) { this.statusCode = code; return this; }, json(value) { this.body = value; return this; } });

test('suspension distinguishes indefinite, future and expired periods', () => {
  const now = Date.parse('2026-11-30T12:00:00Z');
  assert.equal(suspensionDetails({ status: 'actif' }, now), null);
  assert.equal(suspensionDetails({ status: 'suspendus' }, now).suspension.endsAt, null);
  assert.equal(suspensionDetails({ status: 'suspendus', finSuspension: { seconds: now / 1000 + 60 } }, now).suspension.endsAt, '2026-11-30T12:01:00.000Z');
  assert.equal(suspensionDetails({ status: 'suspendus', finSuspension: new Date(now) }, now), null);
});

test('an authenticated suspended account receives a clear 403 instead of an invalid-session response', async () => {
  process.env.JWT_SECRET = 'release-tests-local-secret';
  const h = database({ 'locataire/u': { idPublic: 'tenant', status: 'suspendus', verification: { emailVerifie: true } }, 'session/s': { userId: 'u', role: 'locataire', expireAt: new Date(Date.now() + 60000) } });
  const service = h.load('services/ApiService/session.service.js');
  const accessToken = jwt.sign({ idsession: 's' }, process.env.JWT_SECRET);
  await assert.rejects(service.resolveSession({ accessToken }), error => error.statusCode === 403 && error.extra.code === 'ACCOUNT_SUSPENDED');
  h.records.get('locataire/u').finSuspension = Timestamp.fromMillis(Date.now() - 1000);
  assert.equal((await service.resolveSession({ accessToken })).user.status, 'actif');
});

test('badge requests are persisted once and certification is decided by the administrator', async () => {
  const h = database({ 'bailleur/u': { nom: 'Test', idPublic: 'owner', status: 'actif', typeProfil: 'bailleur', verification: { emailVerifie: true } } });
  const controller = h.load('controllers/badge.controller.js');
  const first = response(); await controller.request({ user: { id: 'u' } }, first);
  assert.equal(first.body.verification.badgeEnAttente, true);
  const stamp = h.records.get('bailleur/u').verification.badgeRequestedAt;
  await controller.request({ user: { id: 'u' } }, response());
  assert.equal(h.records.get('bailleur/u').verification.badgeRequestedAt, stamp);
  const admin = h.load('controllers/admin/users.controller.js');
  const result = response(); await admin.action({ params: { group: 'bailleur', id: 'u' }, body: { action: 'certify' }, user: { id: 'admin' } }, result);
  assert.equal(result.body.success, true);
  const verification = h.records.get('bailleur/u').verification;
  assert.equal(verification.isCertified, true); assert.equal(verification.isVerified, true); assert.equal(verification.badgeEnAttente, false);
});

test('listing expiry accepts API timestamps and blocks the exact expiry boundary', () => {
  const now = Date.now();
  assert.equal(isExpired({ dateExpiration: new Date(now).toISOString() }, now), true);
  assert.equal(isExpired({ dateExpiration: { _seconds: now / 1000 + 60 } }, now), false);
  assert.equal(isExpired({ status: 'expirer' }, now), true);
});

test('editing property rooms and media preserves unedited nested fields', async () => {
  const h = database({ 'bien/b': { idPublic: 'property', bailleurId: 'owner', chambres: { nombre: 2, superficie: 15 }, images: ['https://example.com/old.jpg'] } });
  const repo = h.load('repositories/bien.repository.js', { 'repositories/annonce-keywords.repository.js': { reindexProperty: async () => {} } });
  await repo.updateByPublicId({ idPublic: 'property', bailleurId: 'owner', documentId: 'b', currentBien: h.records.get('bien/b'), data: { chambres: { nombre: 3 }, images: ['https://example.com/new.jpg'] } });
  assert.equal(h.records.get('bien/b').chambres.superficie, 15);
  assert.equal(h.records.get('bien/b').chambres.nombre, 3);
  assert.deepEqual(h.records.get('bien/b').images, ['https://example.com/new.jpg']);
});
