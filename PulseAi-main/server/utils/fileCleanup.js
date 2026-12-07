const fs = require('fs');
const path = require('path');

const UPLOADS_ROOT = path.resolve(__dirname, '..', 'uploads');

function resolveSafeUploadPath(storedPath) {
  if (!storedPath || typeof storedPath !== 'string') return null;
  const resolved = path.resolve(UPLOADS_ROOT, storedPath);
  if (!resolved.startsWith(UPLOADS_ROOT + path.sep) && resolved !== UPLOADS_ROOT) {
    return null;
  }
  return resolved;
}

async function safeDeleteFile(storedPath) {
  const safePath = resolveSafeUploadPath(storedPath);
  if (!safePath) return false;
  try {
    await fs.promises.unlink(safePath);
    return true;
  } catch (err) {
    if (err.code === 'ENOENT') return false;
    throw err;
  }
}

module.exports = {
  UPLOADS_ROOT,
  resolveSafeUploadPath,
  safeDeleteFile,
};
