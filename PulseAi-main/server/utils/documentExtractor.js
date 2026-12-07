const fs = require('fs');
const path = require('path');
const pdfParse = require('pdf-parse');

async function extractTextFromDocument(filePath, originalName) {
  const ext = path.extname(originalName || filePath).toLowerCase();

  if (ext === '.pdf') {
    const buffer = await fs.promises.readFile(filePath);
    const data = await pdfParse(buffer);
    return (data.text || '').replace(/\s+\n/g, '\n').trim();
  }

  if (['.txt', '.md', '.csv', '.json'].includes(ext)) {
    const content = await fs.promises.readFile(filePath, 'utf8');
    if (ext === '.json') {
      try {
        const parsed = JSON.parse(content);
        return JSON.stringify(parsed, null, 2);
      } catch {
        return content.trim();
      }
    }
    return content.trim();
  }

  return '';
}

module.exports = {
  extractTextFromDocument,
};
