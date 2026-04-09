const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const Session = require('../models/Session');
const Booking = require('../models/Booking');
const checkToken = require('../middleware/auth');
const { uploadAssignment, uploadSubmission } = require('../config/upload');

function sameId(a, b) {
  if (!a || !b) return false;
  return a.toString() === b.toString();
}

// ── POST /assignments/upload ──────────────────────────────────────────────────
// Mentor uploads an assignment file (PDF / DOC / DOCX / PPT / PPTX)
// Body (multipart/form-data): sessionId, title, deadline, file
router.post('/upload', checkToken, uploadAssignment.single('file'), async function(req, res) {
  try {
    var sessionId = req.body.sessionId;
    if (!sessionId) {
      if (req.file) fs.unlinkSync(path.join(__dirname, '..', 'uploads', req.file.filename));
      return res.status(400).json({ message: 'sessionId is required' });
    }

    var session = await Session.findById(sessionId);
    if (!session) {
      if (req.file) fs.unlinkSync(path.join(__dirname, '..', 'uploads', req.file.filename));
      return res.status(404).json({ message: 'Session not found' });
    }

    if (!sameId(session.mentorId, req.user.id)) {
      if (req.file) fs.unlinkSync(path.join(__dirname, '..', 'uploads', req.file.filename));
      return res.status(403).json({ message: 'Only the session mentor can upload assignments' });
    }

    if (!req.body.title || !req.body.title.trim()) {
      if (req.file) fs.unlinkSync(path.join(__dirname, '..', 'uploads', req.file.filename));
      return res.status(400).json({ message: 'Assignment title is required' });
    }

    if (!req.body.deadline) {
      if (req.file) fs.unlinkSync(path.join(__dirname, '..', 'uploads', req.file.filename));
      return res.status(400).json({ message: 'Deadline is required' });
    }

    if (!req.file) {
      return res.status(400).json({ message: 'Assignment file is required (PDF, DOC, DOCX, PPT, PPTX)' });
    }

    var fileUrl = '/uploads/' + req.file.filename;
    var fileExt = path.extname(req.file.originalname).toLowerCase();

    var assignment = await Assignment.create({
      sessionId: sessionId,
      mentorId: req.user.id,
      title: req.body.title.trim(),
      description: (req.body.description || '').trim(),
      deadline: new Date(req.body.deadline),
      fileUrl: fileUrl,
      fileName: req.file.originalname,
      fileType: fileExt
    });

    res.status(201).json(assignment);
  } catch (err) {
    console.error('Assignment upload error:', err.message);
    if (req.file) {
      var fp = path.join(__dirname, '..', 'uploads', req.file.filename);
      if (fs.existsSync(fp)) fs.unlinkSync(fp);
    }
    res.status(500).json({ message: err.message || 'Upload failed' });
  }
});

// ── GET /assignments/:sessionId ───────────────────────────────────────────────
// Returns all assignments for a session (mentor or approved learner)
router.get('/:sessionId', checkToken, async function(req, res) {
  try {
    var sessionId = req.params.sessionId;
    var session = await Session.findById(sessionId);
    if (!session) return res.status(404).json({ message: 'Session not found' });

    var isMentor = sameId(session.mentorId, req.user.id);
    var booking = await Booking.findOne({ sessionId: sessionId, learnerId: req.user.id, status: 'approved' });

    if (!isMentor && !booking) {
      return res.status(403).json({ message: 'Only the session mentor or enrolled learners can view assignments' });
    }

    var assignments = await Assignment.find({ sessionId: sessionId }).sort({ deadline: 1 });
    var result = [];

    for (var i = 0; i < assignments.length; i++) {
      var a = assignments[i].toObject();
      if (!isMentor) {
        var sub = await Submission.findOne({ assignmentId: a._id.toString(), learnerId: req.user.id });
        a.submitted = !!sub;
        a.submissionUrl = sub ? sub.fileUrl : null;
        a.submissionFileName = sub ? sub.fileName : null;
      } else {
        a.submissionCount = await Submission.countDocuments({ assignmentId: a._id.toString() });
      }
      result.push(a);
    }

    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ── DELETE /assignments/:id ───────────────────────────────────────────────────
// Mentor deletes an assignment (also removes the file from disk)
router.delete('/:id', checkToken, async function(req, res) {
  try {
    var assignment = await Assignment.findById(req.params.id);
    if (!assignment) return res.status(404).json({ message: 'Assignment not found' });
    if (!sameId(assignment.mentorId, req.user.id)) {
      return res.status(403).json({ message: 'Only the session mentor can delete assignments' });
    }

    // Remove uploaded assignment file from disk
    if (assignment.fileUrl) {
      var filename = path.basename(assignment.fileUrl);
      var fp = path.join(__dirname, '..', 'uploads', filename);
      if (fs.existsSync(fp)) fs.unlinkSync(fp);
    }

    await assignment.deleteOne();
    res.json({ message: 'Assignment deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ── POST /assignments/:id/submit ──────────────────────────────────────────────
// Approved learner submits their work file
router.post('/:id/submit', checkToken, uploadSubmission.single('file'), async function(req, res) {
  try {
    var assignment = await Assignment.findById(req.params.id);
    if (!assignment) return res.status(404).json({ message: 'Assignment not found' });

    // Mentors cannot submit
    var session = await Session.findById(assignment.sessionId);
    if (session && sameId(session.mentorId, req.user.id)) {
      if (req.file) fs.unlinkSync(path.join(__dirname, '..', 'uploads', req.file.filename));
      return res.status(403).json({ message: 'Mentors cannot submit assignments' });
    }

    var booking = await Booking.findOne({ sessionId: assignment.sessionId, learnerId: req.user.id, status: 'approved' });
    if (!booking) {
      if (req.file) fs.unlinkSync(path.join(__dirname, '..', 'uploads', req.file.filename));
      return res.status(403).json({ message: 'Only enrolled learners can submit assignments' });
    }

    var existing = await Submission.findOne({ assignmentId: req.params.id, learnerId: req.user.id });
    if (existing) {
      if (req.file) fs.unlinkSync(path.join(__dirname, '..', 'uploads', req.file.filename));
      return res.status(400).json({ message: 'You have already submitted this assignment' });
    }

    if (!req.file) return res.status(400).json({ message: 'No file uploaded' });

    var submission = await Submission.create({
      assignmentId: req.params.id,
      sessionId: assignment.sessionId,
      learnerId: req.user.id,
      learnerName: req.user.name,
      fileUrl: '/uploads/' + req.file.filename,
      fileName: req.file.originalname,
      publicId: req.file.filename
    });

    res.status(201).json(submission);
  } catch (err) {
    console.error('Submission error:', err.message);
    if (req.file) {
      var fp = path.join(__dirname, '..', 'uploads', req.file.filename);
      if (fs.existsSync(fp)) fs.unlinkSync(fp);
    }
    res.status(500).json({ message: err.message || 'Submission failed' });
  }
});

// ── GET /assignments/:id/submissions ─────────────────────────────────────────
// Mentor views all learner submissions for an assignment
router.get('/:id/submissions', checkToken, async function(req, res) {
  try {
    var assignment = await Assignment.findById(req.params.id);
    if (!assignment) return res.status(404).json({ message: 'Assignment not found' });
    if (!sameId(assignment.mentorId, req.user.id)) {
      return res.status(403).json({ message: 'Only the session mentor can view submissions' });
    }
    var submissions = await Submission.find({ assignmentId: req.params.id }).sort({ createdAt: -1 });
    res.json(submissions);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
