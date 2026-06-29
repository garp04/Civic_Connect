const mongoose = require('mongoose');

// Auto-expiring collection schemas ensure temporary user details are deleted automatically if registration is abandoned
const otpTempSchema = new mongoose.Schema({
    name: { 
        type: String, 
        required: true 
    },
    username: { 
        type: String, 
        required: true 
    },
    phone: { 
        type: String, 
        required: true 
    },
    email: { 
        type: String, 
        required: true 
    },
    password: { 
        type: String, 
        required: true 
    },
    role: { 
        type: String, 
        default: 'citizen' 
    },
    otp: { 
        type: String, 
        required: true 
    },
    createdAt: { 
        type: Date, 
        default: Date.now, 
        expires: 600 // Auto-deletes from MongoDB 10 minutes after generation
    }
});

module.exports = mongoose.model('OtpTemp', otpTempSchema);