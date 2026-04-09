const mongoose = require('mongoose');

const resourceSchema = new mongoose.Schema({
  sessionId: { type: String, required: true },
  mentorId: { type: String, required: true },
  type: { type: String, required: true }, // 'note' or 'video'
  title: { type: String, required: true, trim: true },
  url: { type: String, required: true },
  publicId: { type: String, default: '' },
  fileType: { type: String, default: '' } // pdf, pptx, mp4, link
}, { timestamps: true });

module.exports = mongoose.model('Resource', resourceSchema);
