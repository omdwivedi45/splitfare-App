const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const Vehicle = require('../models/Vehicle');
const { auth } = require('../middleware/auth');

const signToken = (userId) =>
  jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '30d' });

// Only these roles may be self-assigned. 'admin' can never be chosen at signup.
const SELF_ROLES = ['rider', 'driver', 'both'];
const MAX_IMAGE_CHARS = 2_500_000; // ~1.8 MB data URL

const firstError = (errors) => errors.array()[0]?.msg || 'Invalid input';

// POST /api/auth/register
router.post('/register', [
  body('name').trim().notEmpty().withMessage('Name required'),
  body('email').isEmail().withMessage('Valid email required'),
  body('phone').matches(/^[6-9]\d{9}$/).withMessage('Valid 10-digit Indian phone required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('gender').isIn(['male', 'female', 'other']).withMessage('Gender required'),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ message: firstError(errors), errors: errors.array() });

  try {
    const { name, email, phone, password, gender, role, city, ageGroup } = req.body;
    const exists = await User.findOne({ $or: [{ email: email.toLowerCase() }, { phone }] });
    if (exists) return res.status(400).json({ message: 'Email or phone already registered' });

    const user = await User.create({
      name, email, phone, password, gender, city: city || '', ageGroup: ageGroup || '',
      role: SELF_ROLES.includes(role) ? role : 'rider',
    });
    res.status(201).json({ token: signToken(user._id), user: user.toPublicJSON() });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/auth/login
router.post('/login', [
  body('emailOrPhone').notEmpty().withMessage('Email or phone required'),
  body('password').notEmpty().withMessage('Password required'),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ message: firstError(errors), errors: errors.array() });

  try {
    const { emailOrPhone, password } = req.body;
    const id = String(emailOrPhone).trim();
    const user = await User.findOne({ $or: [{ email: id.toLowerCase() }, { phone: id }] });
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    if (!user.isActive) return res.status(403).json({ message: 'This account has been deactivated. Contact support.' });
    user.lastSeen = new Date();
    await user.save();
    res.json({ token: signToken(user._id), user: user.toPublicJSON() });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/auth/me
router.get('/me', auth, async (req, res) => {
  res.json({ user: req.user.toPublicJSON() });
});

// PUT /api/auth/update-profile
router.put('/update-profile', auth, async (req, res) => {
  try {
    const allowed = ['name', 'phone', 'address', 'city', 'state', 'emergencyContact', 'avatar', 'fcmToken', 'upiId', 'bio', 'savedPlaces', 'commute'];
    const updates = {};
    allowed.forEach(key => { if (req.body[key] !== undefined) updates[key] = req.body[key]; });

    if (updates.avatar && updates.avatar.length > MAX_IMAGE_CHARS) {
      return res.status(400).json({ message: 'Image too large' });
    }
    if (updates.phone && updates.phone !== req.user.phone) {
      if (!/^[6-9]\d{9}$/.test(updates.phone)) return res.status(400).json({ message: 'Invalid phone number' });
      const taken = await User.exists({ phone: updates.phone, _id: { $ne: req.user._id } });
      if (taken) return res.status(400).json({ message: 'Phone already in use' });
    }
    if (updates.upiId && !/^[\w.\-]{2,256}@[a-zA-Z]{2,64}$/.test(updates.upiId.trim())) {
      return res.status(400).json({ message: 'Invalid UPI ID (example: name@okaxis)' });
    }
    if (Array.isArray(updates.savedPlaces)) updates.savedPlaces = updates.savedPlaces.slice(0, 8);

    const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true, runValidators: true });
    res.json({ user: user.toPublicJSON() });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// PUT /api/auth/submit-verification
router.put('/submit-verification', auth, async (req, res) => {
  try {
    const { govIdType, govIdNumber, govIdImage, selfieImage } = req.body;
    if (!['aadhar', 'pan', 'dl'].includes(govIdType)) return res.status(400).json({ message: 'Choose an ID type' });
    if (!govIdNumber || !govIdImage) return res.status(400).json({ message: 'ID number and ID image are required' });
    if (govIdImage.length > MAX_IMAGE_CHARS || (selfieImage || '').length > MAX_IMAGE_CHARS) {
      return res.status(400).json({ message: 'Image too large' });
    }
    const user = await User.findByIdAndUpdate(req.user._id, {
      govIdType, govIdNumber, govIdImage, selfieImage: selfieImage || '',
      verificationStatus: 'pending', isVerified: false,
    }, { new: true });
    res.json({ user: user.toPublicJSON(), message: 'Verification submitted. Admin will review within 24 hours.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/auth/change-password
router.post('/change-password', auth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!newPassword || newPassword.length < 6) return res.status(400).json({ message: 'New password must be at least 6 characters' });
    const user = await User.findById(req.user._id);
    if (!(await user.comparePassword(currentPassword || ''))) return res.status(400).json({ message: 'Current password incorrect' });
    user.password = newPassword;
    await user.save();
    res.json({ message: 'Password updated successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/auth/seed-live — creates demo accounts.
// Protected: requires SEED_KEY env var and a matching ?key= (or x-seed-key header).
// Only touches the demo accounts and their vehicles — never other users' data.
router.all('/seed-live', async (req, res) => {
  const key = req.query.key || req.headers['x-seed-key'];
  if (!process.env.SEED_KEY || key !== process.env.SEED_KEY) {
    return res.status(403).json({ message: 'Seeding is disabled. Set SEED_KEY on the server and pass ?key=...' });
  }
  try {
    const demoEmails = ['admin@splitfare.in', 'driver@splitfare.in', 'rider@splitfare.in'];
    const old = await User.find({ email: { $in: demoEmails } }).select('_id');
    await Vehicle.deleteMany({ owner: { $in: old.map(u => u._id) } });
    await User.deleteMany({ email: { $in: demoEmails } });

    const base = { city: 'Bhopal', state: 'Madhya Pradesh', isVerified: true, verificationStatus: 'approved' };
    await User.create({ ...base, name: 'SplitFare Admin', email: 'admin@splitfare.in', phone: '9000000001', password: 'admin123', gender: 'male', role: 'admin' });
    const driver = await User.create({ ...base, name: 'Rahul Verma', email: 'driver@splitfare.in', phone: '9000000002', password: 'test123', gender: 'male', role: 'driver', upiId: 'rahulverma@okaxis', totalRides: 91, rating: 4.9, ratingCount: 87, totalSavings: 8400, co2Saved: 48.2 });
    await Vehicle.create({ owner: driver._id, type: 'car', brand: 'Honda', model: 'City', year: 2022, color: 'White', plateNumber: 'MP04AB1234', capacity: 5, availableSeats: 4, fuelType: 'petrol', acAvailable: true, isVerified: true, verificationStatus: 'approved', totalRides: 91 });
    await User.create({ ...base, name: 'Priya Singh', email: 'rider@splitfare.in', phone: '9000000003', password: 'test123', gender: 'female', role: 'rider', totalRides: 38, rating: 4.8, ratingCount: 34, totalSavings: 4200, co2Saved: 22.1 });

    res.json({ message: 'Demo accounts seeded successfully.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
