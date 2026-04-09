const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Ensure uploads directory exists
var uploadsDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

// ── Generic disk storage factory ─────────────────────────────────────────────
function makeStorage(prefix) {
  return multer.diskStorage({
    destination: function(req, file, cb) { cb(null, uploadsDir); },
    filename: function(req, file, cb) {
      var ext = path.extname(file.originalname);
      cb(null, prefix + '_' + Date.now() + ext);
    }
  });
}

// ── Resource upload  (PDF, PPT, PPTX, MP4, MOV, AVI) — 50 MB ────────────────
var uploadResource = multer({
  storage: makeStorage('resource'),
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: function(req, file, cb) {
    var allowed = ['.pdf', '.ppt', '.pptx', '.mp4', '.mov', '.avi'];
    var ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) return cb(null, true);
    cb(new Error('Allowed types: PDF, PPT, PPTX, MP4, MOV, AVI'));
  }
});

// ── Assignment upload  (PDF, DOC, DOCX, PPT, PPTX) — 20 MB ──────────────────
var uploadAssignment = multer({
  storage: makeStorage('assignment'),
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: function(req, file, cb) {
    var allowed = ['.pdf', '.doc', '.docx', '.ppt', '.pptx'];
    var ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) return cb(null, true);
    cb(new Error('Allowed types: PDF, DOC, DOCX, PPT, PPTX'));
  }
});

// ── Submission upload  (PDF, DOC, DOCX, TXT, ZIP) — 20 MB ───────────────────
var uploadSubmission = multer({
  storage: makeStorage('submission'),
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: function(req, file, cb) {
    var allowed = ['.pdf', '.doc', '.docx', '.txt', '.zip'];
    var ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) return cb(null, true);
    cb(new Error('Allowed types: PDF, DOC, DOCX, TXT, ZIP'));
  }
});

module.exports = { uploadResource, uploadAssignment, uploadSubmission };
