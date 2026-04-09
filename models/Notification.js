const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  userId: {
    type: String,
    required: true
  },
  message: {
    type: String,
    required: true,
    trim: true
  },
  type: {
    type: String,
    default: 'info',
    enum: ['info', 'reschedule', 'update', 'completed', 'meeting', 'assignment', 'approval']
  },
  read: {
    type: Boolean,
    default: false
  },
  sessionId: {
    type: String,
    default: ''
  }
}, { timestamps: true });

module.exports = mongoose.model('Notification', notificationSchema);
