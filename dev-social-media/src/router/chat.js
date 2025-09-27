const express = require("express");
const router = express.Router();
const { userAuth } = require("../middleware/auth.js");
const Message = require("../model/chat.model.js");
const User = require("../model/user.model.js");

/**
 * @route   POST /messages
 * @desc    Send a new message
 * @access  Private
 */
router.post("/messages", userAuth, async (req, res) => {
    try {
        const { receiver, message, messageType } = req.body;
        const sender = req.user._id;

        if (!receiver || !message) {
            return res.status(400).json({ error: "Receiver and message are required." });
        }

        const receiverUser = await User.findById(receiver);
        if (!receiverUser) {
            return res.status(404).json({ error: "Receiver not found." });
        }

        const newMessage = new Message({
            sender,
            receiver,
            message,
            messageType: messageType || 'text',
        });

        await newMessage.save();
        
        const populatedMessage = await Message.findById(newMessage._id)
            .populate("sender", "name profilePicture")
            .populate("receiver", "name profilePicture");

        res.status(201).json({
            msg: "Message sent successfully.",
            data: populatedMessage,
        });

    } catch (error) {
        console.error("Error sending message:", error);
        res.status(500).json({ error: "Server error while sending message." });
    }
});

/**
 * @route   GET /messages/:otherUserId
 * @desc    Get messages for a conversation with a specific user
 * @access  Private
 */
router.get("/messages/:otherUserId", userAuth, async (req, res) => {
    try {
        const loggedInUserId = req.user._id;
        const { otherUserId } = req.params;

        const messages = await Message.find({
            $or: [
                { sender: loggedInUserId, receiver: otherUserId },
                { sender: otherUserId, receiver: loggedInUserId },
            ],
        })
        .populate("sender", "name profilePicture")
        .populate("receiver", "name profilePicture")
        .sort({ createdAt: "asc" });

        res.status(200).json({
            msg: "Messages fetched successfully.",
            data: messages,
        });

    } catch (error) {
        console.error("Error fetching messages:", error);
        res.status(500).json({ error: "Server error while fetching messages." });
    }
});

/**
 * @route   GET /conversations
 * @desc    Get all conversation partners for the logged-in user
 * @access  Private
 */
router.get("/conversations", userAuth, async (req, res) => {
    try {
        const userId = req.user._id;

        const messages = await Message.find({ $or: [{ sender: userId }, { receiver: userId }] })
            .sort({ createdAt: -1 });

        const conversationPartners = {};
        messages.forEach(message => {
            const partnerId = message.sender.equals(userId) ? message.receiver.toString() : message.sender.toString();
            if (!conversationPartners[partnerId]) {
                conversationPartners[partnerId] = {
                    lastMessage: message,
                };
            }
        });
        
        const partnerIds = Object.keys(conversationPartners);
        const partners = await User.find({ _id: { $in: partnerIds } }).select("name profilePicture email");

        const conversations = partners.map(partner => ({
            ...partner.toObject(),
            lastMessage: conversationPartners[partner._id.toString()].lastMessage,
        }));

        conversations.sort((a, b) => new Date(b.lastMessage.createdAt) - new Date(a.lastMessage.createdAt));

        res.status(200).json({
            msg: "Conversations fetched successfully.",
            data: conversations,
        });

    } catch (error) {
        console.error("Error fetching conversations:", error);
        res.status(500).json({ error: "Server error while fetching conversations." });
    }
});

/**
 * @route   PUT /read/:otherUserId
 * @desc    Mark messages from a user as read
 * @access  Private
 */
router.put("/read/:otherUserId", userAuth, async (req, res) => {
    try {
        const loggedInUserId = req.user._id;
        const { otherUserId } = req.params;
        await Message.updateMany(
            { sender: otherUserId, receiver: loggedInUserId, isRead: false },
            { $set: { isRead: true, readAt: new Date() } }
        );
        res.status(200).json({ msg: "Messages marked as read." });
    } catch (error) {
        console.error("Error marking messages as read:", error);
        res.status(500).json({ error: "Server error." });
    }
});

/**
 * @route   GET /unread-count
 * @desc    Get count of unread messages
 * @access  Private
 */
router.get("/unread-count", userAuth, async (req, res) => {
    try {
        const userId = req.user._id;
        const count = await Message.countDocuments({ receiver: userId, isRead: false });
        res.status(200).json({ count });
    } catch (error) {
        console.error("Error fetching unread count:", error);
        res.status(500).json({ error: "Server error." });
    }
});

module.exports = router;