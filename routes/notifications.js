const express = require('express');
const router = express.Router();
const Notification = require('../models/Notification');
const checkToken = require('../middleware/auth');

// Get all notifications for logged-in user
router.get('/', checkToken, async function(req, res) {
  try {
    var notifications = await Notification.find({ userId: req.user.id }).sort({ createdAt: -1 }).limit(20);
    res.json(notifications);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Mark all as read
router.put('/read-all', checkToken, async function(req, res) {
  try {
    await Notification.updateMany({ userId: req.user.id, read: false }, { read: true });
    res.json({ message: 'All marked as read' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
