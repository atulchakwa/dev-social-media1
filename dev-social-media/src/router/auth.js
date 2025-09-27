const express = require("express")
const User = require("../model/user.model.js");
const bcrypt = require("bcrypt")
const { isValidateSignUpData } = require("../utils/validator.js");

const authRouter = express.Router();

authRouter.post("/signup", async (req, res) => {
    try {
        console.log('Signup request received:', req.body);
        
        // Validate input data
        isValidateSignUpData(req);
        
        const { firstName, lastName, email, password } = req.body;
        
        // Check if user already exists
        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(400).json({ error: "User with this email already exists" });
        }
        
        // Create a new user instance
        const newUser = new User({
            name: `${firstName} ${lastName}`, // Combine first and last name
            email,
            password
        });

        // Save the user to the database
        const savedUser = await newUser.save();

        // Generate JWT
        const token = savedUser.getJWT();
        
        // Set cookie for session
        res.cookie("token", token, {
            expires: new Date(Date.now() + 86400000), // 1 day
            httpOnly: true,
            sameSite: 'lax',
            secure: process.env.NODE_ENV === 'production',
        });
        
        // Remove password from response
        const userResponse = savedUser.toObject();
        delete userResponse.password;
        
        res.status(201).json({ 
            msg: "User successfully registered", 
            data: userResponse 
        });
        
    } catch (error) {
        console.error("❌ Error in user registration:", error);
        
        // Handle specific MongoDB errors
        if (error.code === 11000) {
            return res.status(400).json({ error: "Email already exists" });
        }
        
        if (error.name === 'ValidationError') {
            const errors = Object.values(error.errors).map(err => err.message);
            return res.status(400).json({ error: errors.join(', ') });
        }
        
        res.status(400).json({ error: error.message });
    }
});

authRouter.post("/login", async (req, res) => {
    try {
        console.log('Login request received:', req.body);
        
        const { email, password } = req.body;
        
        if (!email || !password) {
            return res.status(400).json({ error: "Email and password are required" });
        }
        
        const user = await User.findOne({ email });
        if (!user) {
            return res.status(404).json({ error: "User not found" });
        }

        const isPasswordValid = await user.validatePassword(password);
        if (!isPasswordValid) {
            return res.status(401).json({ error: "Invalid password" });
        }

        const token = await user.getJWT();
        res.cookie("token", token, {
            expires: new Date(Date.now() + 8 * 3600000),
            httpOnly: true,
            sameSite: 'lax',
            secure: process.env.NODE_ENV === 'production'
        });
        
        // Remove password from response
        const userResponse = user.toObject();
        delete userResponse.password;
        
        res.json({ msg: "Login successful", data: userResponse });
    } catch (err) {
        console.error("❌ Error in user login:", err);
        res.status(500).json({ error: err.message });
    }
});

authRouter.post("/logout", async (req, res) => {
    try {
        res.cookie("token", null, {
            expires: new Date(Date.now()),
            httpOnly: true,
        });
        res.json({ msg: "Logout successful" });
    } catch (error) {
        console.error("❌ Error in logout:", error);
        res.status(500).json({ error: "Logout failed" });
    }
});

module.exports = authRouter;