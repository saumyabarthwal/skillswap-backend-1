const express = require('express');
const router = express.Router();
const Booking = require('../models/Booking');
const Session = require('../models/Session');
const Notification = require('../models/Notification');
const checkToken = require('../middleware/auth');

function sameId(a, b) {
  if (!a || !b) return false;
  return a.toString() === b.toString();
}

// POST /bookings/request — learner requests to join a session
router.post('/request', checkToken, async function(req, res) {
  try {
    var sessionId = req.body.sessionId;
    if (!sessionId) return res.status(400).json({ message: 'sessionId is required' });

    var session = await Session.findById(sessionId);
    if (!session) return res.status(404).json({ message: 'Session not found' });

    if (sameId(session.mentorId, req.user.id)) {
      return res.status(400).json({ message: 'You cannot book your own session' });
    }

    if (session.status !== 'open') {
      return res.status(400).json({ message: 'This session is not open for booking' });
    }

    if (session.participants.length >= session.maxParticipants) {
      return res.status(400).json({ message: 'This session is full' });
    }

    var existing = await Booking.findOne({ sessionId: sessionId, learnerId: req.user.id });
    if (existing) {
      return res.status(400).json({ message: 'You have already requested this session' });
    }

    var booking = new Booking({
      sessionId: sessionId,
      sessionTitle: session.title,
      mentorId: session.mentorId,
      mentorName: session.mentorName,
      learnerId: req.user.id,
      learnerName: req.user.name,
      status: 'pending'
    });

    await booking.save();
    res.status(201).json({ message: 'Booking request sent to mentor', booking: booking });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /bookings/my-requests — learner's own booking requests
router.get('/my-requests', checkToken, async function(req, res) {
  try {
    var bookings = await Booking.find({ learnerId: req.user.id }).sort({ createdAt: -1 });
    res.json(bookings);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /bookings/mentor-requests — pending requests for mentor's sessions
router.get('/mentor-requests', checkToken, async function(req, res) {
  try {
    var bookings = await Booking.find({ mentorId: req.user.id, status: 'pending' }).sort({ createdAt: -1 });
    res.json(bookings);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// PUT /bookings/:id/approve — approve a booking request
router.put('/:id/approve', checkToken, async function(req, res) {
  try {
    var booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    if (!sameId(booking.mentorId, req.user.id)) return res.status(403).json({ message: 'Only the session mentor can approve bookings' });

    booking.status = 'approved';
    await booking.save();

    // Add learner to session participants
    var session = await Session.findById(booking.sessionId);
    if (session && !session.participants.includes(booking.learnerId)) {
      session.participants.push(booking.learnerId);
      await session.save();
    }

    // Notify learner of approval
    await Notification.create({
      userId: booking.learnerId,
      message: 'Your request to join "' + booking.sessionTitle + '" has been approved! You can now access the session.',
      type: 'approval',
      sessionId: booking.sessionId
    });

    res.json({ message: 'Booking approved', booking: booking });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// PUT /bookings/:id/reject — reject a booking request
router.put('/:id/reject', checkToken, async function(req, res) {
  try {
    var booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    if (!sameId(booking.mentorId, req.user.id)) return res.status(403).json({ message: 'Only the session mentor can reject bookings' });

    booking.status = 'rejected';
    await booking.save();

    res.json({ message: 'Booking rejected', booking: booking });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
