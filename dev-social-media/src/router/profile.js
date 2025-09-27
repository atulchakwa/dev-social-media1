const express = require("express");
const profileRouter = express.Router();
const validator = require("validator");
const { userAuth } = require("../middleware/auth");
const User = require("../model/user.model");
const ConnectionRequest = require("../model/connectionRequest");

profileRouter.get("/profile/view", userAuth, async (req, res) => {
    try {
        const user = req.user;
        console.log("Profile view requested for:", user.email);
        
        // Fetch user's connections
        const connections = await ConnectionRequest.find({
            $or: [
                { fromUserId: user._id, status: "accepted" },
                { toUserId: user._id, status: "accepted" }
            ]
        }).populate("fromUserId", ["name", "email", "bio", "location", "age", "skills", "interests", "profilePicture"])
          .populate("toUserId", ["name", "email", "bio", "location", "age", "skills", "interests", "profilePicture"]);
        
        // Process connections to get the other user's data
        const processedConnections = connections.map(connection => {
            // Return the other user (not the current user)
            if (connection.fromUserId._id.toString() === user._id.toString()) {
                return connection.toUserId;
            } else {
                return connection.fromUserId;
            }
        });
        
        // Add connections to user object
        const userWithConnections = {
            ...user.toObject(),
            connections: processedConnections
        };
        
        res.json(userWithConnections);
    } catch (err) {
        console.error("Profile view error:", err);
        res.status(500).json({ error: "Error fetching profile" });
    }
});

profileRouter.patch("/profile/edit", userAuth, async (req, res) => {
    try {
        const { name, bio, location, age, skills, interests } = req.body;
        const userId = req.user._id;
        
        console.log("Profile update request for user:", userId);
        console.log("Update data:", { name, bio, location, age, skills, interests });
        
        // Validate skills if provided
        if (skills && Array.isArray(skills)) {
            for (const skill of skills) {
                if (!skill.name || typeof skill.name !== 'string') {
                    return res.status(400).json({ 
                        error: "Each skill must have a name" 
                    });
                }
                if (skill.level && !['Beginner', 'Intermediate', 'Advanced', 'Expert'].includes(skill.level)) {
                    return res.status(400).json({ 
                        error: "Skill level must be Beginner, Intermediate, Advanced, or Expert" 
                    });
                }
            }
        }
        
        // Validate interests if provided
        if (interests && Array.isArray(interests)) {
            for (const interest of interests) {
                if (typeof interest !== 'string' || interest.length > 50) {
                    return res.status(400).json({ 
                        error: "Each interest must be a string with max 50 characters" 
                    });
                }
            }
        }
        
        // Build update object
        const updateData = {};
        if (name !== undefined) updateData.name = name;
        if (bio !== undefined) updateData.bio = bio;
        if (location !== undefined) updateData.location = location;
        if (age !== undefined) updateData.age = age;
        if (skills !== undefined) updateData.skills = skills;
        if (interests !== undefined) updateData.interests = interests;
        
        console.log("Update data to save:", updateData);
        
        // Update user in database
        const updatedUser = await User.findByIdAndUpdate(
            userId,
            updateData,
            { new: true, runValidators: true }
        );
        
        if (!updatedUser) {
            return res.status(404).json({ error: "User not found" });
        }
        
        console.log("Profile updated successfully for user:", userId);
        
        // Return user data directly
        res.json(updatedUser);
        
    } catch (error) {
        console.error("Profile update error:", error);
        res.status(500).json({ 
            error: "Error updating profile",
            details: error.message 
        });
    }
});

module.exports = profileRouter;