const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const AppError = require('../utils/AppError');
const { UPLOADS_ROOT } = require('../utils/fileCleanup');

const DOCUMENTS_DIR = path.join(UPLOADS_ROOT, 'documents');
const MAX_DOC_SIZE = 5 * 1024 * 1024; // 5 MB

const ALLOWED_DOC_EXTENSIONS = new Set(['.txt', '.md', '.csv', '.json', '.pdf']);
const ALLOWED_DOC_MIMES = new Set([
  'text/plain',
  'text/markdown',
  'text/x-markdown',
  'text/csv',
  'application/csv',
  'application/json',
  'application/pdf',
  'application/octet-stream', // some browsers send octet-stream for .md
]);

fs.mkdirSync(DOCUMENTS_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    fs.mkdirSync(DOCUMENTS_DIR, { recursive: true });
    cb(null, DOCUMENTS_DIR);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const unique = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
    cb(null, unique);
  },
});

function docFilter(req, file, cb) {
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (!ALLOWED_DOC_EXTENSIONS.has(ext) || !ALLOWED_DOC_MIMES.has(file.mimetype)) {
    return cb(
      new AppError(
        'Unsupported document format. Allowed formats: TXT, MD, CSV, JSON, PDF.',
        400
      )
    );
  }
  return cb(null, true);
}

const uploadDocument = multer({
  storage,
  limits: {
    fileSize: MAX_DOC_SIZE,
    files: 1,
  },
  fileFilter: docFilter,
});

module.exports = {
  uploadDocument,
  DOCUMENTS_DIR,
  MAX_DOC_SIZE,
  ALLOWED_DOC_EXTENSIONS,
};
