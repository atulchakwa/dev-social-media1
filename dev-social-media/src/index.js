// server.js
const express = require('express');
require('dotenv').config();
const app = express();
const http = require('http');
const { Server } = require('socket.io');
const connectDB = require("./config/database.js");
const cookieParser = require("cookie-parser");
const cors = require("cors");

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: [
      'http://localhost:3001',
      'http://127.0.0.1:3001',
      'http://localhost:4173',
      'http://127.0.0.1:4173'
    ],
    credentials: true
  }
});

// Enable CORS for frontend
app.use(cors({
  origin: [
    'http://localhost:3001',
    'http://127.0.0.1:3001',
    'http://localhost:4173',
    'http://127.0.0.1:4173'
  ],
  credentials: true
}));

app.use(express.json());
app.use(cookieParser());

// Routers
const authRouter = require('./router/auth.js');
const profileRouter = require("./router/profile.js");
const userRouter = require("./router/user.js");
const requestRouter = require("./router/request.js");
const chatRouter = require("./router/chat.js");

// ✅ Mount all routers with /api prefix
app.use("/api", authRouter);
app.use("/api", profileRouter);
app.use("/api", userRouter);
app.use("/api", requestRouter);
app.use("/api", chatRouter);

const PORT = process.env.PORT || 5000;

// Socket.io connection handling
io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  socket.on('join-chat', (chatId) => {
    socket.join(chatId);
    console.log(`User ${socket.id} joined chat ${chatId}`);
  });

  socket.on('send-message', (data) => {
    const { chatId, message, senderId } = data;
    io.to(chatId).emit('receive-message', {
      sender: senderId,
      content: message,
      timestamp: new Date()
    });
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
  });
});

const startServer = async () => {
  try {
    await connectDB();
    server.listen(PORT, () => {
      console.log(`✅ Backend running on port ${PORT}`);
    });
  } catch (error) {
    console.error("❌ Failed to start server:", error);
    process.exit(1);
  }
};

startServer();
