const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Ride = require('../models/Ride');
const Vehicle = require('../models/Vehicle');
const Payment = require('../models/Payment');
const Notification = require('../models/Notification');
const { auth, adminOnly } = require('../middleware/auth');
const { notify } = require('../utils/notify');

// All admin routes require auth + admin role
router.use(auth, adminOnly);

// GET /api/admin/dashboard - Full stats
router.get('/dashboard', async (req, res) => {
  try {
    const [
      totalUsers, totalRides, totalVehicles, totalPayments,
      pendingVerifications, pendingVehicles,
      activeRides, completedRides, cancelledRides,
      recentUsers, recentRides
    ] = await Promise.all([
      User.countDocuments({ role: { $ne: 'admin' } }),
      Ride.countDocuments(),
      Vehicle.countDocuments(),
      Payment.aggregate([{ $match: { status: 'paid' } }, { $group: { _id: null, total: { $sum: '$amount' } } }]),
      User.countDocuments({ verificationStatus: 'pending', govIdType: { $nin: ['', null] }, role: { $ne: 'admin' } }),
      Vehicle.countDocuments({ verificationStatus: 'pending' }),
      Ride.countDocuments({ status: 'in_progress' }),
      Ride.countDocuments({ status: 'completed' }),
      Ride.countDocuments({ status: 'cancelled' }),
      User.find({ role: { $ne: 'admin' } }).select('-password').sort({ createdAt: -1 }).limit(5),
      Ride.find().populate('postedBy', 'name phone').sort({ createdAt: -1 }).limit(5),
    ]);

    // Monthly rides trend (last 6 months)
    const sixMonthsAgo = new Date(); sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    const monthlyTrend = await Ride.aggregate([
      { $match: { createdAt: { $gte: sixMonthsAgo } } },
      { $group: { _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } }, count: { $sum: 1 } } },
      { $sort: { '_id.year': 1, '_id.month': 1 } }
    ]);

    const revenueTrend = await Payment.aggregate([
      { $match: { status: 'paid', createdAt: { $gte: sixMonthsAgo } } },
      { $group: { _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } }, total: { $sum: '$amount' } } },
      { $sort: { '_id.year': 1, '_id.month': 1 } }
    ]);
    const roleSplit = await User.aggregate([
      { $match: { role: { $ne: 'admin' } } },
      { $group: { _id: '$role', count: { $sum: 1 } } }
    ]);
    const postedRides = await Ride.countDocuments({ status: { $in: ['posted', 'matched'] } });

    res.json({
      revenueTrend, roleSplit,
      stats: {
        postedRides,
        totalUsers, totalRides, totalVehicles,
        totalRevenue: totalPayments[0]?.total || 0,
        pendingVerifications, pendingVehicles,
        activeRides, completedRides, cancelledRides,
        matchRate: totalRides > 0 ? ((completedRides / totalRides) * 100).toFixed(1) : 0
      },
      recentUsers, recentRides, monthlyTrend
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/admin/users - All users with filters
router.get('/users', async (req, res) => {
  try {
    const { search, role, verificationStatus, page = 1, limit = 20, sortBy = 'createdAt', order = 'desc' } = req.query;
    const filter = { role: { $ne: 'admin' } };
    if (search) {
      const rx = new RegExp(String(search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: rx }, { email: rx }, { phone: rx }, { city: rx }];
    }
    if (role) filter.role = role;
    if (verificationStatus) filter.verificationStatus = verificationStatus;
    if (verificationStatus === 'pending') filter.govIdType = { $nin: ['', null] };

    const sort = {}; sort[sortBy] = order === 'desc' ? -1 : 1;
    const users = await User.find(filter).select('-password')
      .sort(sort).skip((page-1)*limit).limit(+limit);
    const total = await User.countDocuments(filter);
    res.json({ users, total, page: +page, pages: Math.ceil(total/limit) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/admin/users/:id - Single user full detail
router.get('/users/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-password');
    if (!user) return res.status(404).json({ message: 'User not found' });
    const vehicles = await Vehicle.find({ owner: user._id });
    const rides = await Ride.find({ postedBy: user._id }).sort({ createdAt: -1 }).limit(20);
    const payments = await Payment.find({ $or: [{ payer: user._id }, { receiver: user._id }] })
      .populate('ride', 'origin destination').sort({ createdAt: -1 }).limit(20);
    res.json({ user, vehicles, rides, payments });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// PUT /api/admin/users/:id/verify - Verify or reject user
router.put('/users/:id/verify', async (req, res) => {
  try {
    const { verificationStatus, note } = req.body;
    if (!['approved', 'rejected', 'pending'].includes(verificationStatus)) return res.status(400).json({ message: 'Invalid status' });
    const user = await User.findByIdAndUpdate(req.params.id, {
      verificationStatus,
      isVerified: verificationStatus === 'approved'
    }, { new: true }).select('-password');
    if (!user) return res.status(404).json({ message: 'User not found' });
    await notify(req.app.get('io'), user._id, {
      type: 'verification',
      title: verificationStatus === 'approved' ? 'You are verified ✅' : verificationStatus === 'rejected' ? 'Verification rejected' : 'Verification under review',
      body: verificationStatus === 'rejected' ? (note || 'Please re-submit clear documents.') : 'Your profile now shows a verified badge.',
      link: '/profile',
    });
    res.json({ user, message: `User ${verificationStatus}` });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// PUT /api/admin/users/:id/toggle - Activate / deactivate user
router.put('/users/:id/toggle', async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (user.role === 'admin') return res.status(400).json({ message: 'Admins cannot be deactivated here' });
    user.isActive = !user.isActive;
    await user.save();
    res.json({ user, message: `User ${user.isActive ? 'activated' : 'deactivated'}` });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/admin/vehicles - All vehicles
router.get('/vehicles', async (req, res) => {
  try {
    const { verificationStatus, page = 1, limit = 20 } = req.query;
    const filter = {};
    if (verificationStatus) filter.verificationStatus = verificationStatus;
    const vehicles = await Vehicle.find(filter)
      .populate('owner', 'name phone email city verificationStatus')
      .sort({ createdAt: -1 }).skip((page-1)*limit).limit(+limit);
    const total = await Vehicle.countDocuments(filter);
    res.json({ vehicles, total, page: +page, pages: Math.ceil(total/limit) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// PUT /api/admin/vehicles/:id/verify
router.put('/vehicles/:id/verify', async (req, res) => {
  try {
    const { verificationStatus, verificationNote } = req.body;
    const vehicle = await Vehicle.findByIdAndUpdate(req.params.id, {
      verificationStatus,
      isVerified: verificationStatus === 'approved',
      verificationNote: verificationNote || ''
    }, { new: true });
    if (!vehicle) return res.status(404).json({ message: 'Vehicle not found' });
    await notify(req.app.get('io'), vehicle.owner, {
      type: 'verification',
      title: `${vehicle.brand} ${vehicle.model} ${verificationStatus === 'approved' ? 'approved ✅' : verificationStatus}`,
      body: verificationNote || (verificationStatus === 'approved' ? 'You can now offer rides with this vehicle.' : ''),
      link: '/vehicles',
    });
    res.json({ vehicle });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/admin/rides - All rides
router.get('/rides', async (req, res) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const filter = {};
    if (status) filter.status = status;
    const rides = await Ride.find(filter)
      .populate('postedBy', 'name phone avatar')
      .populate('vehicle')
      .sort({ createdAt: -1 }).skip((page-1)*limit).limit(+limit);
    const total = await Ride.countDocuments(filter);
    res.json({ rides, total, page: +page, pages: Math.ceil(total/limit) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/admin/payments - All payments
router.get('/payments', async (req, res) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const filter = {}; if (status) filter.status = status;
    const payments = await Payment.find(filter)
      .populate('payer', 'name phone').populate('receiver', 'name phone')
      .populate('ride', 'origin destination farePerPerson')
      .sort({ createdAt: -1 }).skip((page-1)*limit).limit(+limit);
    const total = await Payment.countDocuments(filter);
    const sums = await Payment.aggregate([{ $group: { _id: '$status', total: { $sum: '$amount' }, n: { $sum: 1 } } }]);
    res.json({ payments, total, sums, page: +page, pages: Math.ceil(total/limit) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/admin/rides/:id/cancel - admin force-cancel
router.post('/rides/:id/cancel', async (req, res) => {
  try {
    const ride = await Ride.findOneAndUpdate(
      { _id: req.params.id, status: { $in: ['posted', 'matched', 'in_progress'] } },
      { status: 'cancelled', cancelReason: req.body.reason || 'Cancelled by admin', cancelledBy: req.user._id },
      { new: true }
    );
    if (!ride) return res.status(404).json({ message: 'Ride not found or already closed' });
    await Payment.updateMany({ ride: ride._id, status: 'created' }, { status: 'failed', notes: 'Ride cancelled by admin' });
    const io = req.app.get('io');
    const people = [ride.postedBy, ...ride.matches.map(m => m.user)];
    await Promise.all(people.map(u => notify(io, u, { type: 'ride_cancelled', title: 'Ride cancelled by SplitFare', body: ride.cancelReason, link: `/rides/${ride._id}` })));
    res.json({ ride });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/admin/broadcast - send an announcement to all (or a role of) users
router.post('/broadcast', async (req, res) => {
  try {
    const { title, body, role } = req.body;
    if (!title) return res.status(400).json({ message: 'Title required' });
    const filter = { isActive: true, role: { $ne: 'admin' } };
    if (['rider', 'driver', 'both'].includes(role)) filter.role = role;
    const users = await User.find(filter).select('_id');
    const docs = users.map(u => ({ user: u._id, type: 'system', title, body: body || '', link: '' }));
    const created = await Notification.insertMany(docs);
    const io = req.app.get('io');
    created.forEach(n => io.to(`user:${n.user}`).emit('notification', n));
    res.json({ message: `Sent to ${created.length} users` });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
