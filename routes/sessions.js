const express = require('express');
const router = express.Router();
const Session = require('../models/Session');
const Booking = require('../models/Booking');
const Notification = require('../models/Notification');
const checkToken = require('../middleware/auth');

function sameId(a, b) {
  if (!a || !b) return false;
  return a.toString() === b.toString();
}

// Serialize session so mentorId / _id are always plain strings
function serialize(session) {
  var obj = session.toObject ? session.toObject() : Object.assign({}, session);
  obj._id = obj._id ? obj._id.toString() : obj._id;
  obj.mentorId = obj.mentorId ? obj.mentorId.toString() : obj.mentorId;
  return obj;
}

// ── GET /sessions/user/hosted ─────────────────────────────────────────────────
router.get('/user/hosted', checkToken, async function(req, res) {
  try {
    var sessions = await Session.find({ mentorId: req.user.id }).sort({ createdAt: -1 });
    res.json(sessions.map(serialize));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ── GET /sessions/user/joined ─────────────────────────────────────────────────
router.get('/user/joined', checkToken, async function(req, res) {
  try {
    var approvedBookings = await Booking.find({ learnerId: req.user.id, status: 'approved' });
    var sessionIds = approvedBookings.map(function(b) { return b.sessionId; });
    var sessions = await Session.find({ _id: { $in: sessionIds } }).sort({ createdAt: -1 });
    res.json(sessions.map(serialize));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ── GET /sessions ─────────────────────────────────────────────────────────────
router.get('/', async function(req, res) {
  try {
    var filter = {};
    if (req.query.category) filter.category = req.query.category;
    if (req.query.search) filter.title = { $regex: req.query.search, $options: 'i' };
    var sessions = await Session.find(filter).sort({ createdAt: -1 });
    res.json(sessions.map(serialize));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ── GET /sessions/:id ─────────────────────────────────────────────────────────
router.get('/:id', async function(req, res) {
  try {
    var session = await Session.findById(req.params.id);
    if (!session) return res.status(404).json({ message: 'Session not found' });
    res.json(serialize(session));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ── POST /sessions ────────────────────────────────────────────────────────────
router.post('/', checkToken, async function(req, res) {
  try {
    var newSession = new Session({
      title: req.body.title,
      description: req.body.description,
      category: req.body.category,
      mentorId: req.user.id,
      mentorName: req.user.name,
      date: req.body.date,
      maxParticipants: req.body.maxParticipants || 10,
      participants: [],
      status: 'open',
      isCompleted: false
    });
    await newSession.save();
    res.status(201).json(serialize(newSession));
  } catch (err) {
    console.error(err);
    if (err.name === 'ValidationError') {
      return res.status(400).json({ message: Object.values(err.errors)[0].message });
    }
    res.status(500).json({ message: 'Server error' });
  }
});

// ── PUT /sessions/:id/edit ────────────────────────────────────────────────────
// Rescheduling resets isCompleted → false and status → 'open'
router.put('/:id/edit', checkToken, async function(req, res) {
  try {
    var session = await Session.findById(req.params.id);
    if (!session) return res.status(404).json({ message: 'Session not found' });
    if (!sameId(session.mentorId, req.user.id)) {
      return res.status(403).json({ message: 'Only the session mentor can edit this session' });
    }

    var oldDate = session.date;
    if (req.body.title) session.title = req.body.title;
    if (req.body.description) session.description = req.body.description;
    if (req.body.category) session.category = req.body.category;
    if (req.body.maxParticipants) session.maxParticipants = req.body.maxParticipants;

    var dateChanged = req.body.date && req.body.date !== oldDate;
    if (req.body.date) session.date = req.body.date;

    // ✅ Rescheduling resets completion state
    if (dateChanged) {
      session.isCompleted = false;
      session.status = 'open';
    }

    await session.save();

    var approvedBookings = await Booking.find({ sessionId: req.params.id, status: 'approved' });
    for (var i = 0; i < approvedBookings.length; i++) {
      var msg = dateChanged
        ? 'Session "' + session.title + '" has been rescheduled to ' + new Date(session.date).toLocaleString() + '. The session is now active again.'
        : 'Session "' + session.title + '" details have been updated by the mentor.';
      await Notification.create({
        userId: approvedBookings[i].learnerId,
        message: msg,
        type: dateChanged ? 'reschedule' : 'update',
        sessionId: req.params.id
      });
    }

    res.json({ message: 'Session updated', session: serialize(session) });
  } catch (err) {
    console.error(err);
    if (err.name === 'ValidationError') {
      return res.status(400).json({ message: Object.values(err.errors)[0].message });
    }
    res.status(500).json({ message: 'Server error' });
  }
});

// ── PUT /sessions/:id/toggle-complete ─────────────────────────────────────────
// Toggles isCompleted on/off. Also syncs the legacy `status` field.
router.put('/:id/toggle-complete', checkToken, async function(req, res) {
  try {
    var session = await Session.findById(req.params.id);
    if (!session) return res.status(404).json({ message: 'Session not found' });
    if (!sameId(session.mentorId, req.user.id)) {
      return res.status(403).json({ message: 'Only the session mentor can change completion status' });
    }

    // Toggle
    session.isCompleted = !session.isCompleted;
    session.status = session.isCompleted ? 'completed' : 'open';
    await session.save();

    // Notify approved learners
    var approvedBookings = await Booking.find({ sessionId: req.params.id, status: 'approved' });
    for (var i = 0; i < approvedBookings.length; i++) {
      var notifMsg = session.isCompleted
        ? 'Session "' + session.title + '" has been marked as completed. You can now leave a review!'
        : 'Session "' + session.title + '" has been re-opened by the mentor. The session is active again.';
      await Notification.create({
        userId: approvedBookings[i].learnerId,
        message: notifMsg,
        type: session.isCompleted ? 'completed' : 'update',
        sessionId: req.params.id
      });
    }

    res.json({
      message: session.isCompleted ? 'Session marked as completed' : 'Session marked as not completed',
      session: serialize(session)
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ── DELETE /sessions/:id ──────────────────────────────────────────────────────
router.delete('/:id', checkToken, async function(req, res) {
  try {
    var session = await Session.findById(req.params.id);
    if (!session) return res.status(404).json({ message: 'Session not found' });
    if (!sameId(session.mentorId, req.user.id)) {
      return res.status(403).json({ message: 'Only the session mentor can delete this session' });
    }
    await session.deleteOne();
    res.json({ message: 'Session deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ── PUT /sessions/:id/meeting-link ────────────────────────────────────────────
// ❌ Blocked if session is completed
router.put('/:id/meeting-link', checkToken, async function(req, res) {
  try {
    var session = await Session.findById(req.params.id);
    if (!session) return res.status(404).json({ message: 'Session not found' });
    if (!sameId(session.mentorId, req.user.id)) {
      return res.status(403).json({ message: 'Only the session mentor can set the meeting link' });
    }

    // ✅ Block meeting creation after completion
    if (session.isCompleted) {
      return res.status(400).json({
        message: 'Session already completed. Cannot create a meeting unless the session is rescheduled or marked as not completed.'
      });
    }

    var link = (req.body.meetingLink || '').trim();
    session.meetingLink = link;
    await session.save();

    if (link) {
      var approvedBookings = await Booking.find({ sessionId: req.params.id, status: 'approved' });
      for (var i = 0; i < approvedBookings.length; i++) {
        await Notification.create({
          userId: approvedBookings[i].learnerId,
          message: 'A meeting link has been added to session "' + session.title + '". You can now join the meeting!',
          type: 'meeting',
          sessionId: req.params.id
        });
      }
    }

    res.json({ message: 'Meeting link saved', session: serialize(session) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
