require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors'); 
const jwt = require('jsonwebtoken');
const multer = require('multer'); 
const path = require('path');
const fs = require('fs');

const authRoutes = require('./routes/authRoutes');
const issueRoutes = require('./routes/issueRoutes');

const PORT = process.env.PORT || 5000;
const HOST = '127.0.0.1'; 
const JWT_SECRET = process.env.JWT_SECRET || 'your_super_secure_jwt_secret_key_123'; 
const ROOT_DIR = path.resolve(__dirname, '..'); 

const uploadPath = path.join(ROOT_DIR, 'uploads');
if (!fs.existsSync(uploadPath)) {
    fs.mkdirSync(uploadPath, { recursive: true }); 
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => { 
        cb(null, uploadPath); 
    },
    filename: (req, file, cb) => { 
        cb(null, Date.now() + '-' + file.originalname); 
    }
});
const upload = multer({ storage: storage });

const app = express();

app.use(cors({ 
    origin: '*', 
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    allowedHeaders: 'Content-Type,Authorization',
    optionsSuccessStatus: 204 
}));

app.options('*', cors());

app.use(express.json());
app.use(express.urlencoded({ extended: true })); 

app.use('/uploads', express.static(uploadPath));
app.use('/images', express.static(path.join(ROOT_DIR, 'frontend', 'images')));

const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; 
    if (!token) return res.status(401).json({ message: 'Access Token Required' }); 
    
    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) return res.status(403).json({ message: 'Invalid or Expired Token' }); 
        req.user = user;
        next();
    });
};

const isAdmin = (req, res, next) => {
    if (!req.user || req.user.role !== 'admin') {
        return res.status(403).json({ message: 'Access denied: Admin role required.' });
    }
    next();
};

app.use('/api', authRoutes);
app.use('/api/issues', issueRoutes(authenticateToken, isAdmin, upload)); 

app.get('/', (req, res) => {
    res.send('Civic Issues Backend is Running!');
});

mongoose.connect(process.env.MONGO_URI)
    .then(() => {
        console.log('MongoDB connected successfully!');
        app.listen(PORT, HOST, () => {
            console.log(`Server running on http://${HOST}:${PORT}`); 
        });
    })
    .catch(err => {
        console.error('MongoDB connection error:', err);
    });