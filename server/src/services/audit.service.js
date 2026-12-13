const AuditLog = require('../models/AuditLog');

async function logAction({ actor = null, action, entityType, entityId, meta = {} }) {
  return AuditLog.create({ actor, action, entityType, entityId, meta });
}

module.exports = logAction;
