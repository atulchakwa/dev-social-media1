const express = require("express");
const requestRouter = express.Router();
const { userAuth } = require("../middleware/auth.js");
const ConnectionRequest = require("../model/connectionRequest.js");
const User = require("../model/user.model.js");

// Send request
requestRouter.post("/request/send/:status/:toUserId", userAuth, async (req, res) => {
  try {
    const fromUserId = req.user._id;
    const toUserId = req.params.toUserId;
    const status = req.params.status;

    const allowedStatus = ["ignored", "interested"];
    if (!allowedStatus.includes(status)) {
      return res.status(400).json({ msg: "Invalid Status type " + status });
    }

    if (fromUserId.equals(toUserId)) {
      return res.status(400).json({ msg: "You cannot send a request to yourself" });
    }

    const toUser = await User.findById(toUserId);
    if (!toUser) {
      return res.status(404).json({ msg: "User not found" });
    }

    const existingConnectionRequest = await ConnectionRequest.findOne({
      $or: [
        { fromUserId, toUserId },
        { fromUserId: toUserId, toUserId: fromUserId }
      ]
    });

    if (existingConnectionRequest) {
      return res.status(400).json({ msg: "Connection request already exists" });
    }

    const connectionRequest = new ConnectionRequest({
      fromUserId,
      toUserId,
      status
    });

    const data = await connectionRequest.save();

    res.json({ msg: `${req.user.name} is ${status} in ${toUser.name}`, data });
  } catch (err) {
    res.status(500).send("Error " + err.message);
  }
});

// Review request
requestRouter.post("/request/review/:status/:requestId", userAuth, async (req, res) => {
  try {
    const loggedInUser = req.user;
    const allowedStatus = ["accepted", "rejected"];
    const { status, requestId } = req.params;

    if (!allowedStatus.includes(status)) {
      return res.status(400).send({ msg: "Invalid status type" });
    }

    const connectionRequest = await ConnectionRequest.findOne({
      _id: requestId,
      toUserId: loggedInUser._id,
      status: "interested"
    });

    if (!connectionRequest) {
      return res.status(404).send({ msg: "Connection request not found" });
    }

    connectionRequest.status = status;
    const data = await connectionRequest.save();

    // 🔑 If accepted, update both users' connections
    if (status === "accepted") {
      await User.findByIdAndUpdate(connectionRequest.fromUserId, {
        $addToSet: { connections: connectionRequest.toUserId }
      });
      await User.findByIdAndUpdate(connectionRequest.toUserId, {
        $addToSet: { connections: connectionRequest.fromUserId }
      });
    }

    res.json({ msg: "Connection request " + status, data });
  } catch (error) {
    res.status(500).send("Error " + error.message);
  }
});

module.exports = requestRouter;
