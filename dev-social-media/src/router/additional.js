const express = require('express');
const router = express.Router();
const { userAuth } = require("../middleware/auth");
const User = require("../model/user.model");
const ConnectionRequest = require("../model/connectionRequest");

// Get user statistics
router.get("/user/stats", userAuth, async (req, res) => {
    try {
        const loggedInUser = req.user;
        
        // Count connections
        const connections = await ConnectionRequest.countDocuments({
            $or: [
                {fromUserId: loggedInUser._id, status: "accepted"},
                {toUserId: loggedInUser._id, status: "accepted"}
            ]
        });

        // Count pending requests
        const pendingRequests = await ConnectionRequest.countDocuments({
            toUserId: loggedInUser._id,
            status: "interested"
        });

        // Count sent requests
        const sentRequests = await ConnectionRequest.countDocuments({
            fromUserId: loggedInUser._id,
            status: "interested"
        });

        res.json({
            connections,
            pendingRequests,
            sentRequests
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Search users
router.get("/user/search", userAuth, async (req, res) => {
    try {
        const { q, skills, limit = 10 } = req.query;
        const loggedInUser = req.user;
        
        let query = { _id: { $ne: loggedInUser._id } };
        
        if (q) {
            query.$or = [
                { name: { $regex: q, $options: 'i' } }, // Corrected: from firstName/lastName to name
                { about: { $regex: q, $options: 'i' } }
            ];
        }
        
        if (skills) {
            const skillArray = skills.split(',');
            query['skills.name'] = { $in: skillArray }; // Corrected: Query for nested skill name
        }
        
        const users = await User.find(query)
            .select("name photoURL about skills age gender") // Corrected: from firstName lastName to name
            .limit(parseInt(limit));
            
        res.json(users);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get user by ID
router.get("/user/:userId", userAuth, async (req, res) => {
    try {
        const { userId } = req.params;
        const user = await User.findById(userId)
            .select("name photoURL about skills age gender email"); // Corrected: from firstName lastName to name
            
        if (!user) {
            return res.status(404).json({ error: "User not found" });
        }
        
        res.json(user);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Delete connection
router.delete("/user/connection/:connectionId", userAuth, async (req, res) => {
    try {
        const { connectionId } = req.params;
        const loggedInUser = req.user;
        
        const connection = await ConnectionRequest.findOne({
            _id: connectionId,
            $or: [
                { fromUserId: loggedInUser._id },
                { toUserId: loggedInUser._id }
            ],
            status: "accepted"
        });
        
        if (!connection) {
            return res.status(404).json({ error: "Connection not found" });
        }
        
        await ConnectionRequest.findByIdAndDelete(connectionId);
        res.json({ message: "Connection removed successfully" });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get connection status between two users
router.get("/user/connection-status/:userId", userAuth, async (req, res) => {
    try {
        const { userId } = req.params;
        const loggedInUser = req.user;
        
        const connection = await ConnectionRequest.findOne({
            $or: [
                { fromUserId: loggedInUser._id, toUserId: userId },
                { fromUserId: userId, toUserId: loggedInUser._id }
            ]
        });
        
        if (!connection) {
            return res.json({ status: "none" });
        }
        
        res.json({ 
            status: connection.status,
            connectionId: connection._id,
            isFromUser: connection.fromUserId.toString() === loggedInUser._id.toString()
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;