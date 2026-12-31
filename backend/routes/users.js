const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const User = require('../models/User');
const Ride = require('../models/Ride');
const Payment = require('../models/Payment');
const { auth } = require('../middleware/auth');

// GET /api/users/me/insights - personal analytics for the dashboard
router.get('/me/insights', auth, async (req, res) => {
  try {
    const me = new mongoose.Types.ObjectId(req.user._id);
    const since = new Date(); since.setMonth(since.getMonth() - 5); since.setDate(1); since.setHours(0, 0, 0, 0);

    const [spent, earned, ridesByMonth, pendingToPay, pendingToReceive, upcomingCount] = await Promise.all([
      Payment.aggregate([
        { $match: { payer: me, status: 'paid', createdAt: { $gte: since } } },
        { $group: { _id: { y: { $year: '$createdAt' }, m: { $month: '$createdAt' } }, total: { $sum: '$amount' } } },
      ]),
      Payment.aggregate([
        { $match: { receiver: me, status: 'paid', createdAt: { $gte: since } } },
        { $group: { _id: { y: { $year: '$createdAt' }, m: { $month: '$createdAt' } }, total: { $sum: '$amount' } } },
      ]),
      Ride.aggregate([
        { $match: { status: 'completed', departureTime: { $gte: since }, $or: [{ postedBy: me }, { 'matches.user': me }] } },
        { $group: { _id: { y: { $year: '$departureTime' }, m: { $month: '$departureTime' } }, count: { $sum: 1 } } },
      ]),
      Payment.aggregate([{ $match: { payer: me, status: { $in: ['created', 'pending_confirmation'] } } }, { $group: { _id: null, total: { $sum: '$amount' }, n: { $sum: 1 } } }]),
      Payment.aggregate([{ $match: { receiver: me, status: { $in: ['created', 'pending_confirmation'] } } }, { $group: { _id: null, total: { $sum: '$amount' }, n: { $sum: 1 } } }]),
      Ride.countDocuments({ status: { $in: ['posted', 'matched'] }, departureTime: { $gte: new Date() }, $or: [{ postedBy: me }, { matches: { $elemMatch: { user: me, status: 'accepted' } } }] }),
    ]);

    // Build a continuous 6-month series
    const months = [];
    for (let i = 0; i < 6; i++) {
      const d = new Date(since); d.setMonth(since.getMonth() + i);
      const key = (a) => a._id.y === d.getFullYear() && a._id.m === d.getMonth() + 1;
      months.push({
        label: d.toLocaleString('en-IN', { month: 'short' }),
        spent: spent.find(key)?.total || 0,
        earned: earned.find(key)?.total || 0,
        rides: ridesByMonth.find(key)?.count || 0,
      });
    }
    res.json({
      months,
      pendingToPay: pendingToPay[0] || { total: 0, n: 0 },
      pendingToReceive: pendingToReceive[0] || { total: 0, n: 0 },
      upcomingCount,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/users/:id - Public profile + recent reviews
router.get('/:id', auth, async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('name avatar bio rating ratingCount totalRides co2Saved city role verificationStatus createdAt gender');
    if (!user) return res.status(404).json({ message: 'User not found' });
    const rides = await Ride.find({ 'ratings.to': user._id }).select('ratings').sort({ updatedAt: -1 }).limit(20)
      .populate('ratings.from', 'name avatar');
    const reviews = rides.flatMap(r => r.ratings.filter(x => String(x.to) === String(user._id)))
      .slice(0, 10)
      .map(r => ({ score: r.score, comment: r.comment, from: r.from }));
    // Open rides power the "Availability" panel; women-only rides stay hidden from others
    const filter = { postedBy: user._id, status: { $in: ['posted', 'matched'] }, departureTime: { $gte: new Date() } };
    if (req.user.gender !== 'female') filter['preferences.femaleOnly'] = { $ne: true };
    const [upcoming, shared] = await Promise.all([
      Ride.find(filter).select('departureTime status origin.city destination.city').sort({ departureTime: 1 }).limit(20),
      Ride.aggregate([{ $match: { postedBy: user._id, status: 'completed' } }, { $group: { _id: null, km: { $sum: '$estimatedDistance' } } }]),
    ]);
    res.json({ user, reviews, upcoming, distanceShared: Math.round(shared[0]?.km || 0) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
