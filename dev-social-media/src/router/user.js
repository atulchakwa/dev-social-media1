const express = require("express");
const userRouter = express.Router();
const { userAuth } = require("../middleware/auth.js");
const User = require("../model/user.model.js");
const ConnectionRequest = require("../model/connectionRequest.js");

/**
 * GET /api/user/connection
 * Fetch all accepted connections for logged-in user
 */
userRouter.get("/user/connection", userAuth, async (req, res) => {
  try {
    const loggedInUser = req.user;

    const requests = await ConnectionRequest.find({
      $or: [
        { fromUserId: loggedInUser._id, status: "accepted" },
        { toUserId: loggedInUser._id, status: "accepted" }
      ]
    })
      .populate("fromUserId", ["name", "profilePicture"])
      .populate("toUserId", ["name", "profilePicture"]);

    const connections = [];
    const seen = new Set();

    requests.forEach((reqDoc) => {
      if (!reqDoc.fromUserId || !reqDoc.toUserId) return;

      const isSender =
        reqDoc.fromUserId._id.toString() === loggedInUser._id.toString();
      const otherUser = isSender ? reqDoc.toUserId : reqDoc.fromUserId;

      if (otherUser && !seen.has(otherUser._id.toString())) {
        seen.add(otherUser._id.toString());
        connections.push(otherUser);
      }
    });

    return res.status(200).json({
      success: true,
      message: "Connections fetched successfully",
      data: connections
    });
  } catch (error) {
    console.error("Error in /user/connection:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch connections",
      error: error.message
    });
  }
});

/**
 * GET /api/user/:id
 * Get user by ID
 */
userRouter.get("/user/:id", userAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findById(id).select("name profilePicture bio skills age location");
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }

    return res.status(200).json({
      success: true,
      message: "User fetched successfully",
      data: user
    });
  } catch (error) {
    console.error("Error in /user/:id:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch user",
      error: error.message
    });
  }
});

/**
 * GET /api/user/request/received
 * Fetch all pending connection requests for logged-in user
 */
userRouter.get("/user/request/received", userAuth, async (req, res) => {
  try {
    const loggedInUser = req.user;

    const requests = await ConnectionRequest.find({
      toUserId: loggedInUser._id,
      status: "interested"
    }).populate("fromUserId", [
      "name",
      "skills",
      "bio",
      "profilePicture",
      "age",
      "location"
    ]);

    return res.status(200).json({
      success: true,
      message: "Received requests fetched successfully",
      data: requests
    });
  } catch (error) {
    console.error("Error in /user/request/received:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch received requests",
      error: error.message
    });
  }
});

/**
 * GET /api/feed?page=1&limit=20
 * Suggest users for feed excluding logged-in user & their connections
 */
userRouter.get("/feed", userAuth, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;
    const loggedInUser = req.user;

    const requests = await ConnectionRequest.find({
      $or: [{ fromUserId: loggedInUser._id }, { toUserId: loggedInUser._id }]
    }).select("fromUserId toUserId");

    const hiddenUsers = new Set([loggedInUser._id.toString()]);
    requests.forEach((r) => {
      hiddenUsers.add(r.fromUserId.toString());
      hiddenUsers.add(r.toUserId.toString());
    });

    const users = await User.find({
      _id: { $nin: Array.from(hiddenUsers) }
    })
      .select("name profilePicture bio skills age location")
      .skip(skip)
      .limit(limit);

    return res.status(200).json({
      success: true,
      message: "Feed fetched successfully",
      data: users
    });
  } catch (error) {
    console.error("Error in /feed:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch feed",
      error: error.message
    });
  }
});

module.exports = userRouter;
