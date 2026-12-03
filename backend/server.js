require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const rideRoutes = require('./routes/rides');
const matchRoutes = require('./routes/matches');
const paymentRoutes = require('./routes/payments');
const adminRoutes = require('./routes/admin');
const vehicleRoutes = require('./routes/vehicles');
const notificationRoutes = require('./routes/notifications');
const jwt = require('jsonwebtoken');
const Ride = require('./models/Ride');

const app = express();
const httpServer = http.createServer(app);
// FRONTEND_URL may be a comma-separated list (e.g. Vercel + localhost)
const allowedOrigins = (process.env.FRONTEND_URL || '*').split(',').map(s => s.trim()).filter(Boolean);
const corsOrigin = allowedOrigins.includes('*') ? '*' : allowedOrigins;
const io = new Server(httpServer, {
  cors: { origin: corsOrigin, methods: ['GET','POST'] }
});

// ── Middleware ──
app.use(cors({ origin: corsOrigin, credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ── MongoDB ──
const mongoOptions = {
  connectTimeoutMS: 10000,
  serverSelectionTimeoutMS: 10000,
  socketTimeoutMS: 45000,
  maxPoolSize: 10,
  family: 4,
};

const connectMongo = async () => {
  let primaryUri = process.env.MONGODB_URI;
  if (primaryUri) {
    primaryUri = primaryUri.replace(/\/splitfare/i, '/Splitfare');
  }
  const fallbackUri = process.env.MONGODB_FALLBACK_URI || 'mongodb://127.0.0.1:27017/Splitfare';
  // MongoDB refuses two DB names that differ only in case ("splitfare" vs "Splitfare").
  // After connecting, reuse whichever spelling already exists on that server.
  const matchExistingDbCase = async (uri) => {
    try {
      const want = mongoose.connection.name
      const { databases } = await mongoose.connection.db.admin().listDatabases({ nameOnly: true })
      const existing = databases.map(d => d.name).find(n => n !== want && n.toLowerCase() === want.toLowerCase())
      if (!existing) return
      await mongoose.disconnect()
      await mongoose.connect(uri, { ...mongoOptions, dbName: existing })
      console.log(`ℹ️  Using existing database "${existing}"`)
    } catch { /* listDatabases may be restricted (e.g. Atlas roles) — keep the current DB */ }
  }

  const tryConnect = async (uri, label) => {
    try {
      await mongoose.connect(uri, mongoOptions);
      await matchExistingDbCase(uri);
      console.log(`✅ MongoDB connected (${label}: ${mongoose.connection.name})`);
      return true;
    } catch (err) {
      console.error(`❌ MongoDB ${label} connection error:`, err.message);
      return false;
    }
  };

  let connected = false;
  if (primaryUri) {
    connected = await tryConnect(primaryUri, 'primary');
  }
  if (!connected && fallbackUri !== primaryUri) {
    connected = await tryConnect(fallbackUri, 'fallback');
  }
  if (!connected) {
    console.error('⚠️ MongoDB connection failed. API will still run, but database routes may be unavailable.');
  }
};

connectMongo();

mongoose.connection.on('connected', () => console.log('✅ MongoDB connected'));
mongoose.connection.on('disconnected', () => console.log('⚠️ MongoDB disconnected'));
mongoose.connection.on('error', (err) => console.error('❌ MongoDB error:', err.message));

// ── Database status middleware ──
app.use((req, res, next) => {
  if (req.path === '/api/health' || mongoose.connection.readyState === 1) return next();
  return res.status(503).json({ message: 'Database not connected. Please try again later.' });
});

// ── Socket.IO for live matching, chat & tracking ──
// Every socket is authenticated with the same JWT as the REST API, so a client
// can only ever join its own user room and rides it is part of.
const activeRiders = new Map(); // userId → { socketId, location, rideId }

io.use((socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('unauthorized'));
    const { userId } = jwt.verify(token, process.env.JWT_SECRET);
    socket.userId = String(userId);
    next();
  } catch {
    next(new Error('unauthorized'));
  }
});

const isRideMember = async (rideId, userId) => {
  try {
    const ride = await Ride.findById(rideId).select('postedBy matches');
    if (!ride) return false;
    if (String(ride.postedBy) === userId) return true;
    return ride.matches.some(m => String(m.user) === userId && ['accepted', 'completed'].includes(m.status));
  } catch { return false; }
};

io.on('connection', (socket) => {
  const userId = socket.userId;
  socket.join(`user:${userId}`);
  activeRiders.set(userId, { socketId: socket.id, connectedAt: new Date() });

  // Kept for backward compatibility with older clients — identity comes from the token.
  socket.on('register', () => {});

  socket.on('join_ride_room', async ({ rideId } = {}) => {
    if (rideId && await isRideMember(rideId, userId)) socket.join(`ride:${rideId}`);
  });

  socket.on('leave_ride_room', ({ rideId } = {}) => {
    if (rideId) socket.leave(`ride:${rideId}`);
  });

  socket.on('update_location', ({ lat, lng, rideId } = {}) => {
    if (typeof lat !== 'number' || typeof lng !== 'number') return;
    const entry = activeRiders.get(userId) || { socketId: socket.id };
    entry.location = { lat, lng, at: Date.now() };
    entry.rideId = rideId;
    activeRiders.set(userId, entry);
    if (rideId && socket.rooms.has(`ride:${rideId}`)) {
      socket.to(`ride:${rideId}`).emit('location_update', { userId, lat, lng, at: Date.now() });
    }
  });

  socket.on('typing', ({ rideId } = {}) => {
    if (rideId && socket.rooms.has(`ride:${rideId}`)) socket.to(`ride:${rideId}`).emit('typing', { rideId, userId });
  });

  socket.on('disconnect', () => {
    const entry = activeRiders.get(userId);
    if (entry?.socketId === socket.id) activeRiders.delete(userId);
  });
});

// Expose io to routes
app.set('io', io);
app.set('activeRiders', activeRiders);

// ── Routes ──
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/rides', rideRoutes);
app.use('/api/matches', matchRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/vehicles', vehicleRoutes);
app.use('/api/notifications', notificationRoutes);

app.get('/api/health', (_, res) => res.json({
  status: 'ok',
  db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
  online: activeRiders.size,
  time: new Date(),
}));

// Unknown API routes → JSON 404 (instead of the SPA HTML)
app.use('/api', (req, res) => res.status(404).json({ message: 'Not found' }));

// ── Serve frontend in production ──
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, '../frontend/dist')));
  app.get('*', (_, res) => res.sendFile(path.join(__dirname, '../frontend/dist/index.html')));
}

const PORT = process.env.PORT || 5000;
httpServer.listen(PORT, () => console.log(`🚀 SplitFare API running on port ${PORT}`));

module.exports = { app, io };
