const mongoose = require('mongoose');

const assignmentSchema = new mongoose.Schema({
  sessionId:   { type: String, required: true },
  mentorId:    { type: String, required: true },
  title:       { type: String, required: true, trim: true, maxlength: 100 },
  description: { type: String, default: '', trim: true, maxlength: 1000 },
  deadline:    { type: Date, required: true },
  fileUrl:     { type: String, default: '' },   // uploaded assignment file
  fileName:    { type: String, default: '' },   // original file name for display
  fileType:    { type: String, default: '' }    // .pdf / .doc / .ppt etc.
}, { timestamps: true });

module.exports = mongoose.model('Assignment', assignmentSchema);
