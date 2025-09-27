
const jwt = require("jsonwebtoken");
const User = require("../model/user.model")

const userAuth = async (req, res, next) => {
    try {
        const { token } = req.cookies;
        if (!token) {
            return res.status(401).json({ error: "Token not found" });
        }
        
        const decodeObj = jwt.verify(token, "DEV@qwertyuiop");
        const { _id } = decodeObj;
        
        // Always fetch fresh user data from database
        const user = await User.findById(_id).select('-password');
        if (!user) {
            return res.status(401).json({ error: "User not found" });
        }
        
        req.user = user;
        next();
    } catch (err) {
        console.error("Auth middleware error:", err);
        res.status(401).json({ error: err.message });
    }
}

module.exports = { userAuth }
