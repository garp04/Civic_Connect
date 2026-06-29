const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const OtpTemp = require('../models/OtpTemp');
const nodemailer = require('nodemailer');

const JWT_SECRET = process.env.JWT_SECRET || 'your_super_secure_jwt_secret_key_123';

// Helper function to dynamically initialize and validate the Nodemailer transporter on-demand.
// This prevents the server from crashing or throwing raw PLAIN auth errors if environment variables are missing.
const getTransporter = () => {
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
        throw new Error('Nodemailer Error: EMAIL_USER and EMAIL_PASS must be configured in your .env file.');
    }
    return nodemailer.createTransport({
        service: 'gmail',
        auth: {
            user: process.env.EMAIL_USER,
            pass: process.env.EMAIL_PASS
        }
    });
};

router.post('/register/request-otp', async (req, res) => {
    try {
        const { name, username, phone, email, password, role } = req.body;

        if (!name || !username || !phone || !email || !password) {
            return res.status(400).json({ message: 'All inputs are required to begin verification.' });
        }

        const existingUser = await User.findOne({ $or: [{ username }, { email }] });
        if (existingUser) {
            return res.status(400).json({ message: 'Username or Email is already registered.' });
        }

        // Test transporter configuration before committing any data to the database
        let transporter;
        try {
            transporter = getTransporter();
        } catch (configError) {
            console.error(configError.message);
            return res.status(500).json({ 
                message: 'Server email credentials are unconfigured. Please define EMAIL_USER and EMAIL_PASS in your .env file.' 
            });
        }

        const otp = Math.floor(100000 + Math.random() * 900000).toString();

        await OtpTemp.deleteMany({ email });

        const tempUser = new OtpTemp({
            name,
            username,
            phone,
            email,
            password, 
            role: role || 'citizen',
            otp
        });
        await tempUser.save();

        const mailOptions = {
            from: process.env.EMAIL_USER,
            to: email,
            subject: 'Civic Account Security Verification Code',
            html: `
                <div style="font-family: Arial, sans-serif; line-height: 1.6; max-width: 500px; margin: auto; padding: 25px; border: 1px solid #ddd; border-radius: 8px;">
                    <h2 style="color: #0077cc; text-align: center; border-bottom: 2px solid #0077cc; padding-bottom: 10px; margin-top: 0;">Validate Your Profile</h2>
                    <p>Hello ${name},</p>
                    <p>Thank you for signing up for the Civic Issues platform. To complete your registration and secure your profile, please enter the following verification code:</p>
                    
                    <div style="font-size: 26px; font-weight: bold; text-align: center; color: #005691; background: #e0f7fa; padding: 15px; border-radius: 4px; letter-spacing: 2px; margin: 20px 0; border: 1px dashed #0077cc;">
                        ${otp}
                    </div>
                    
                    <p style="font-size: 0.85em; color: #666; text-align: center;">This code is valid for exactly 10 minutes. If you did not initiate this request, please safely ignore this message.</p>
                </div>
            `
        };

        transporter.sendMail(mailOptions, (err, info) => {
            if (err) {
                console.error("Nodemailer OTP transmission failure:", err.message);
                return res.status(500).json({ 
                    message: 'Failed to dispatch verification email. Please verify that your Gmail app password is correct.' 
                });
            }
            res.status(200).json({ message: 'Verification OTP sent to your registered email address!' });
        });

    } catch (error) {
        res.status(500).json({ message: 'Internal Server Error: ' + error.message });
    }
});

router.post('/register/verify-otp', async (req, res) => {
    try {
        const { username, email, otp } = req.body;

        if (!email || !otp) {
            return res.status(400).json({ message: 'Email address and verification code are required.' });
        }

        const tempRecord = await OtpTemp.findOne({ email, otp: otp.trim() });
        if (!tempRecord) {
            return res.status(400).json({ message: 'Invalid or expired verification code. Please request a new OTP.' });
        }

        const newUser = new User({
            name: tempRecord.name,
            username: tempRecord.username,
            phone: tempRecord.phone,
            email: tempRecord.email,
            password: tempRecord.password, 
            role: tempRecord.role
        });
        await newUser.save();

        await OtpTemp.deleteMany({ email });

        res.status(201).json({ message: 'Account verified and registered successfully!' });

    } catch (error) {
        res.status(500).json({ message: 'Authentication verification failure: ' + error.message });
    }
});

router.post('/login', async (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({ message: 'Username and password are required.' });
        }

        const user = await User.findOne({ username });
        if (!user) {
            return res.status(400).json({ message: 'Invalid credentials. User not found.' });
        }

        const isMatch = await user.comparePassword(password);
        if (!isMatch) {
            return res.status(400).json({ message: 'Invalid credentials. Password incorrect.' });
        }

        const token = jwt.sign(
            { id: user._id, role: user.role, username: user.username },
            JWT_SECRET,
            { expiresIn: '24h' }
        );

        res.json({
            message: 'Login successful!',
            token,
            role: user.role,
            username: user.username
        });

    } catch (error) {
        res.status(500).json({ message: 'Internal system connection breakdown: ' + error.message });
    }
});

router.get('/me', async (req, res) => {
    try {
        const authHeader = req.headers['authorization'];
        const token = authHeader && authHeader.split(' ')[1];
        if (!token) {
            return res.status(401).json({ message: 'Access Token Required' });
        }

        const decoded = jwt.verify(token, JWT_SECRET);
        const user = await User.findById(decoded.id).select('-password');
        if (!user) {
            return res.status(404).json({ message: 'User profile not found.' });
        }

        res.json(user);
    } catch (error) {
        res.status(401).json({ message: 'Invalid or Expired Token' });
    }
});

module.exports = router;