const express = require('express');
const router = express.Router();
const Chat = require('../models/Chat');
const auth = require('../middleware/auth');

router.post('/create', auth, async (req, res) => {
  try {
    const chat = new Chat({
      participants: [req.user.id, req.body.participantId]
    });
    await chat.save();
    res.status(201).json({ success: true, data: chat });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

router.get('/list', auth, async (req, res) => {
  try {
    const chats = await Chat.find({ participants: req.user.id })
      .populate('participants', 'name profilePicture')
      .populate('messages.sender', 'name profilePicture');
    res.json({ success: true, data: chats });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;