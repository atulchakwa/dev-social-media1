const mongoose = require('mongoose');

const connectDB = async () => {
    try {
        const mongoURI = process.env.MONGODB_URI || "mongodb://localhost:27017/dev-social-media";
        console.log('Connecting to MongoDB:', mongoURI);
        
        await mongoose.connect(mongoURI);
        
        console.log('✅ MongoDB connected successfully');
        
        const db = mongoose.connection;
        db.on('error', console.error.bind(console, 'MongoDB connection error:'));
        db.once('open', () => {
            console.log('✅ MongoDB connection established');
        });
        
    } catch (error) {
        console.error('❌ MongoDB connection failed:', error.message);
        throw error;
    }
}

module.exports = connectDB;