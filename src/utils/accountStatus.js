const AppError = require('../errors/AppError');

function suspensionDetails(user, now = Date.now()) {
  if (!['suspendus', 'suspendu', 'suspended'].includes(user?.status)) return null;
  const value = user.finSuspension;
  const millis = value?.toMillis?.() ?? ((value?.seconds ?? value?._seconds) != null
    ? (value.seconds ?? value._seconds) * 1000 : value ? +new Date(value) : NaN);
  if (Number.isFinite(millis) && millis <= now) return null;
  return { code: 'ACCOUNT_SUSPENDED', suspendu: true,
    suspension: { endsAt: Number.isFinite(millis) ? new Date(millis).toISOString() : null } };
}

function assertAccountAvailable(user) {
  const details = suspensionDetails(user);
  if (details) throw new AppError('errors:backend.accountSuspended', 403, details);
  if (['archive', 'blacklister'].includes(user?.status))
    throw new AppError('errors:backend.accountUnavailable', 403);
}

module.exports = { suspensionDetails, assertAccountAvailable };
