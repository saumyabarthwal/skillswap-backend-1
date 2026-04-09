const mongoose = require('mongoose');

const submissionSchema = new mongoose.Schema({
  assignmentId: { type: String, required: true },
  sessionId: { type: String, required: true },
  learnerId: { type: String, required: true },
  learnerName: { type: String, required: true, trim: true },
  fileUrl:      { type: String, required: true },
  fileName:     { type: String, default: '' },   // original filename for display
  publicId:     { type: String, default: '' }
}, { timestamps: true });

module.exports = mongoose.model('Submission', submissionSchema);
