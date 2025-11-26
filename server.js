require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const mongoose = require('mongoose');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });
app.set('io', io);

// ✅ إعداد CORS بشكل يسمح لكل الـ origins (بشكل مؤقت)
app.use(cors({
  origin: '*', // هذا المهم 👈 لا تحطه داخل []
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

app.use(helmet());
app.use(morgan('dev'));
app.use(express.json({ limit: '2mb' }));
app.use('/uploads', express.static('uploads'));

// ✅ تأكد من الاتصال بـ MongoDB
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('✅ MongoDB connected'))
  .catch((err) => console.error('❌ MongoDB connection error:', err.message));

// ✅ اختبار صحة السيرفر
app.get('/api/health', (_, res) => res.json({ ok: true }));

// ✅ المسارات (Routes)
app.use('/api/auth', require('./routes/auth'));
app.use('/api/orders', require('./routes/orders'));

// ✅ Socket.IO setup
io.on('connection', socket => {
  console.log('🟢 socket connected:', socket.id);
  socket.on('join', (userId) => socket.join(`user:${userId}`));
});

// ✅ تشغيل السيرفر
const PORT = process.env.PORT || 4000;
server.listen(PORT, () => console.log(`🚀 API running on http://localhost:${PORT}`));


