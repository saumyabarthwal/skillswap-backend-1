const express = require('express');
const router = express.Router();
const Message = require('../models/Message');
const Booking = require('../models/Booking');
const Session = require('../models/Session');
const checkToken = require('../middleware/auth');

// Get chat history for a session room
router.get('/:roomId', checkToken, async function(req, res) {
  try {
    var roomId = req.params.roomId;

    // Verify user is mentor or approved learner
    var session = await Session.findById(roomId);
    if (!session) return res.status(404).json({ message: 'Session not found' });

    var isMentor = session.mentorId === req.user.id;
    var booking = await Booking.findOne({ sessionId: roomId, learnerId: req.user.id, status: 'approved' });

    if (!isMentor && !booking) {
      return res.status(403).json({ message: 'Access denied' });
    }

    var messages = await Message.find({ roomId: roomId }).sort({ createdAt: 1 }).limit(100);
    res.json(messages);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
