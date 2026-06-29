const mongoose = require('mongoose');

const issueSchema = new mongoose.Schema({
    trackingId: {
        type: String,
        required: true,
        unique: true
    },
    issueType: {
        type: String,
        required: true
    },
    description: {
        type: String,
        required: true
    },
    location: {
        type: String,
        required: true
    },
    image: {
        type: String,
        default: ''
    },
    status: {
        type: String,
        default: 'Pending',
        enum: ['Pending', 'In Progress', 'Resolved', 'Invalid']
    },
    name: {
        type: String,
        required: true
    },
    reportedAt: {
        type: Date,
        default: Date.now
    },
    // CRITICAL FIX: This field maps the issue directly to the user who filed it!
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    }
});

module.exports = mongoose.model('Issue', issueSchema);
