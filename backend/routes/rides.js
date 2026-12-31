const express = require('express');
const router = express.Router();
const Ride = require('../models/Ride');
const User = require('../models/User');
const Vehicle = require('../models/Vehicle');
const Payment = require('../models/Payment');
const Message = require('../models/Message');
const { auth } = require('../middleware/auth');
const { notify, notifyMany } = require('../utils/notify');
const { getDistance, calculateFare, ROAD_FACTOR } = require('../utils/geo');

const POSTER_FIELDS = 'name phone avatar rating ratingCount totalRides city verificationStatus gender createdAt';
const MATCH_FIELDS = 'name phone avatar rating ratingCount totalRides verificationStatus gender';

const idEq = (a, b) => a && b && String(a._id || a) === String(b._id || b);
const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const makeOtp = () => String(Math.floor(1000 + Math.random() * 9000));
const route = (r) => `${r.origin?.city || 'Origin'} → ${r.destination?.city || 'Destination'}`;

const acceptedMatches = (ride) => ride.matches.filter(m => m.status === 'accepted' || m.status === 'completed');
const isAccepted = (ride, userId) => acceptedMatches(ride).some(m => idEq(m.user, userId));
const isParticipant = (ride, userId) => idEq(ride.postedBy, userId) || isAccepted(ride, userId);
// The poster can always manage. On a rider-posted request, the accepted driver can also run the trip.
const canManage = (ride, userId) => idEq(ride.postedBy, userId) || (ride.role === 'rider' && isAccepted(ride, userId));

// Who pays whom for a given match: riders pay the driver.
const payerReceiver = (ride, matchUserId) => ride.role === 'driver'
  ? { payer: matchUserId, receiver: ride.postedBy._id || ride.postedBy }
  : { payer: ride.postedBy._id || ride.postedBy, receiver: matchUserId };

// Strip data the viewer shouldn't see (phone numbers of strangers, other people's OTPs).
function sanitize(ride, viewerId) {
  const obj = ride.toObject ? ride.toObject() : ride;
  const participant = isParticipant(ride, viewerId);
  if (!participant && obj.postedBy && typeof obj.postedBy === 'object') delete obj.postedBy.phone;
  obj.matches = (obj.matches || []).map(m => {
    const mine = idEq(m.user, viewerId);
    const holdsOtp = ride.role === 'driver' ? mine : idEq(ride.postedBy, viewerId);
    const out = { ...m };
    if (!holdsOtp) delete out.otp;
    if (!participant && !mine && out.user && typeof out.user === 'object') delete out.user.phone;
    return out;
  });
  obj.viewer = {
    isOwner: idEq(ride.postedBy, viewerId),
    isParticipant: participant,
    canManage: canManage(ride, viewerId),
    myMatch: obj.matches.find(m => idEq(m.user, viewerId)) || null,
    hasRated: (obj.ratings || []).filter(r => idEq(r.from, viewerId)).map(r => String(r.to)),
  };
  return obj;
}

const loadRide = (id) => Ride.findById(id)
  .populate('postedBy', POSTER_FIELDS)
  .populate('vehicle')
  .populate('matches.user', MATCH_FIELDS);

// ─────────────────────────── Create ───────────────────────────

// POST /api/rides - Post a ride
router.post('/', auth, async (req, res) => {
  try {
    const { role, origin, destination, departureTime, vehicle: vehicleId, seatsAvailable, preferences, notes, roadDistance } = req.body;
    if (!['driver', 'rider'].includes(role)) return res.status(400).json({ message: 'Invalid role' });
    for (const p of [origin, destination]) {
      if (!p || typeof p.lat !== 'number' || typeof p.lng !== 'number' || !p.address) {
        return res.status(400).json({ message: 'Origin and destination are required' });
      }
      if (!p.city) p.city = p.address.split(',')[0].trim();
    }
    const dep = new Date(departureTime);
    if (isNaN(dep) || dep < new Date(Date.now() - 10 * 60 * 1000)) {
      return res.status(400).json({ message: 'Departure time must be in the future' });
    }

    let vehicleData = null;
    if (role === 'driver') {
      vehicleData = await Vehicle.findOne({ _id: vehicleId, owner: req.user._id, isActive: true });
      if (!vehicleData) return res.status(400).json({ message: 'Select one of your vehicles' });
    }

    const straight = getDistance(origin.lat, origin.lng, destination.lat, destination.lng);
    // Prefer the real road distance from the client's routing call when it's plausible.
    const road = Number(roadDistance);
    const distance = road && road >= straight * 0.9 && road <= straight * 4 + 5 ? road : straight * ROAD_FACTOR;

    const maxSeats = vehicleData?.availableSeats || 4;
    const seats = role === 'rider' ? 1 : Math.min(Math.max(1, +seatsAvailable || 1), maxSeats);
    const { totalFare, farePerPerson } = calculateFare(distance, vehicleData?.type || 'car', seats + 1);

    const ride = await Ride.create({
      postedBy: req.user._id,
      role,
      origin,
      destination,
      departureTime: dep,
      vehicle: role === 'driver' ? vehicleId : undefined,
      seatsAvailable: seats,
      estimatedDistance: parseFloat(distance.toFixed(1)),
      estimatedArrival: new Date(dep.getTime() + (distance / 30) * 3600 * 1000), // ~30 km/h city average
      totalFare,
      farePerPerson,
      splitCount: seats + 1,
      preferences: preferences || {},
      notes: (notes || '').slice(0, 300),
    });

    const full = await loadRide(ride._id);
    res.status(201).json({ ride: sanitize(full, req.user._id) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/rides/estimate - fare preview using the same formula as the server
router.get('/estimate', auth, (req, res) => {
  const km = Math.max(0, parseFloat(req.query.km) || 0);
  const seats = Math.max(1, parseInt(req.query.seats) || 1);
  res.json({ km, ...calculateFare(km, req.query.type || 'car', seats + 1) });
});

// ─────────────────────────── Discover ───────────────────────────

// GET /api/rides/find - Smart route matching
router.get('/find', auth, async (req, res) => {
  try {
    const { originLat, originLng, destLat, destLng, role = 'rider', departureTime, maxDistance = 5, windowHours = 3 } = req.query;
    const oLat = parseFloat(originLat), oLng = parseFloat(originLng);
    const dLat = parseFloat(destLat), dLng = parseFloat(destLng);
    if ([oLat, oLng, dLat, dLng].some(isNaN)) return res.status(400).json({ message: 'Origin and destination are required' });

    const depTime = departureTime ? new Date(departureTime) : new Date();
    const win = Math.min(24, Math.max(1, +windowHours)) * 3600 * 1000;
    const radius = Math.min(25, Math.max(1, +maxDistance));

    const oppositeRole = role === 'rider' ? 'driver' : 'rider';
    const candidates = await Ride.find({
      role: oppositeRole,
      status: 'posted',
      postedBy: { $ne: req.user._id },
      'matches.user': { $ne: req.user._id },
      departureTime: { $gte: new Date(Math.max(Date.now() - 15 * 60000, depTime - win)), $lte: new Date(+depTime + win) },
    }).populate('postedBy', POSTER_FIELDS).populate('vehicle');

    const scored = candidates
      .filter(r => r.seatsAvailable > r.seatsBooked)
      .filter(r => !r.preferences?.femaleOnly || req.user.gender === 'female')
      .map(ride => {
        const originDist = getDistance(oLat, oLng, ride.origin.lat, ride.origin.lng);
        const destDist = getDistance(dLat, dLng, ride.destination.lat, ride.destination.lng);
        const timeDiffMin = Math.abs(ride.departureTime - depTime) / 60000;
        const routeScore = Math.max(0, 100 - (originDist + destDist) * 8);
        const timeScore = Math.max(0, 100 - timeDiffMin / 2);
        const trustScore = ((ride.postedBy?.rating || 4) / 5) * 100;
        const routeMatch = Math.round(routeScore * 0.65 + timeScore * 0.2 + trustScore * 0.15);
        return { ride: sanitize(ride, req.user._id), originDist, destDist, timeDiffMin: Math.round(timeDiffMin), routeMatch };
      })
      .filter(({ originDist, destDist }) => originDist <= radius && destDist <= radius)
      .sort((a, b) => b.routeMatch - a.routeMatch)
      .slice(0, 20);

    res.json({ matches: scored });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/rides/browse - Upcoming open rides feed (no coordinates needed)
router.get('/browse', auth, async (req, res) => {
  try {
    const { q, role, date, page = 1, limit = 12 } = req.query;
    const filter = {
      status: 'posted',
      postedBy: { $ne: req.user._id },
      departureTime: { $gte: new Date(Date.now() - 15 * 60000) },
      $expr: { $lt: ['$seatsBooked', '$seatsAvailable'] },
    };
    if (role === 'driver' || role === 'rider') filter.role = role;
    if (q) {
      const rx = new RegExp(escapeRegex(q.trim()), 'i');
      filter.$or = [{ 'origin.address': rx }, { 'destination.address': rx }, { 'origin.city': rx }, { 'destination.city': rx }];
    }
    if (date) {
      const d = new Date(date); const next = new Date(d); next.setDate(d.getDate() + 1);
      filter.departureTime = { $gte: new Date(Math.max(d, Date.now() - 15 * 60000)), $lt: next };
    }
    if (req.user.gender !== 'female') filter['preferences.femaleOnly'] = { $ne: true };

    const [rides, total] = await Promise.all([
      Ride.find(filter).populate('postedBy', POSTER_FIELDS).populate('vehicle')
        .sort({ departureTime: 1 }).skip((page - 1) * limit).limit(+limit),
      Ride.countDocuments(filter),
    ]);
    res.json({ rides: rides.map(r => sanitize(r, req.user._id)), total, page: +page, pages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/rides/my - Rides I posted
router.get('/my', auth, async (req, res) => {
  try {
    const { status, page = 1, limit = 10 } = req.query;
    const filter = { postedBy: req.user._id };
    if (status) filter.status = status;
    const [rides, total] = await Promise.all([
      Ride.find(filter).populate('postedBy', POSTER_FIELDS).populate('vehicle').populate('matches.user', MATCH_FIELDS)
        .sort({ departureTime: -1 }).skip((page - 1) * limit).limit(+limit),
      Ride.countDocuments(filter),
    ]);
    res.json({ rides: rides.map(r => sanitize(r, req.user._id)), total, page: +page, pages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/rides/joined - Rides I requested / joined
router.get('/joined', auth, async (req, res) => {
  try {
    const { status, page = 1, limit = 10 } = req.query;
    const filter = { 'matches.user': req.user._id };
    if (status) filter.status = status;
    const [rides, total] = await Promise.all([
      Ride.find(filter).populate('postedBy', POSTER_FIELDS).populate('vehicle').populate('matches.user', MATCH_FIELDS)
        .sort({ departureTime: -1 }).skip((page - 1) * limit).limit(+limit),
      Ride.countDocuments(filter),
    ]);
    res.json({ rides: rides.map(r => sanitize(r, req.user._id)), total, page: +page, pages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/rides/upcoming - next active trip for the dashboard (posted or joined)
router.get('/upcoming', auth, async (req, res) => {
  try {
    const rides = await Ride.find({
      status: { $in: ['posted', 'matched', 'in_progress'] },
      departureTime: { $gte: new Date(Date.now() - 6 * 3600 * 1000) },
      $or: [{ postedBy: req.user._id }, { matches: { $elemMatch: { user: req.user._id, status: 'accepted' } } }],
    }).populate('postedBy', POSTER_FIELDS).populate('vehicle').populate('matches.user', MATCH_FIELDS)
      .sort({ departureTime: 1 }).limit(5);
    res.json({ rides: rides.map(r => sanitize(r, req.user._id)) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/rides/:id
router.get('/:id', auth, async (req, res) => {
  try {
    const ride = await loadRide(req.params.id);
    if (!ride) return res.status(404).json({ message: 'Ride not found' });
    res.json({ ride: sanitize(ride, req.user._id) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ─────────────────────────── Matching lifecycle ───────────────────────────

// POST /api/rides/:id/request - Request to join a ride
router.post('/:id/request', auth, async (req, res) => {
  try {
    const ride = await Ride.findById(req.params.id);
    if (!ride) return res.status(404).json({ message: 'Ride not found' });
    if (idEq(ride.postedBy, req.user._id)) return res.status(400).json({ message: 'Cannot request your own ride' });
    if (ride.status !== 'posted') return res.status(400).json({ message: 'Ride is no longer open' });
    if (ride.seatsAvailable <= ride.seatsBooked) return res.status(400).json({ message: 'No seats available' });
    if (ride.preferences?.femaleOnly && req.user.gender !== 'female') return res.status(403).json({ message: 'This ride is for women only' });
    if (ride.role === 'rider' && !['driver', 'both'].includes(req.user.role)) {
      return res.status(400).json({ message: 'Only drivers can offer a lift on a ride request' });
    }

    const existing = ride.matches.find(m => idEq(m.user, req.user._id));
    if (existing && ['pending', 'accepted'].includes(existing.status)) return res.status(400).json({ message: 'Already requested' });
    if (existing && existing.status === 'rejected') return res.status(400).json({ message: 'The poster declined your earlier request' });
    // A rider may book several seats at once; a lift offered to a rider is always one
    const seats = ride.role === 'driver' ? Math.max(1, parseInt(req.body.seats) || 1) : 1;
    if (seats > ride.seatsAvailable - ride.seatsBooked) return res.status(400).json({ message: 'Not enough seats left' });
    if (existing) { existing.status = 'pending'; existing.seats = seats; existing.joinedAt = new Date(); }
    else ride.matches.push({ user: req.user._id, status: 'pending', seats, joinedAt: new Date() });
    await ride.save();

    await notify(req.app.get('io'), ride.postedBy, {
      type: 'ride_request',
      title: `${req.user.name} wants ${seats > 1 ? `${seats} seats` : 'to join'}`,
      body: `${route(ride)} · ⭐ ${req.user.rating?.toFixed(1) || '5.0'}`,
      link: `/rides/${ride._id}`,
    });
    res.json({ message: 'Request sent' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/rides/:id/accept/:userId
router.post('/:id/accept/:userId', auth, async (req, res) => {
  try {
    const ride = await Ride.findOne({ _id: req.params.id, postedBy: req.user._id });
    if (!ride) return res.status(404).json({ message: 'Ride not found' });
    if (!['posted', 'matched'].includes(ride.status)) return res.status(400).json({ message: 'Ride is not accepting riders' });

    const match = ride.matches.find(m => idEq(m.user, req.params.userId));
    if (!match) return res.status(404).json({ message: 'Request not found' });
    if (match.status === 'accepted') return res.status(400).json({ message: 'Already accepted' });
    const need = match.seats || 1;
    if (ride.seatsBooked + need > ride.seatsAvailable) return res.status(400).json({ message: 'Not enough seats left' });

    match.status = 'accepted';
    match.otp = makeOtp();
    ride.seatsBooked += need;
    if (ride.seatsBooked >= ride.seatsAvailable) {
      ride.status = 'matched';
      // Auto-decline the rest once full
      ride.matches.forEach(m => { if (m.status === 'pending') m.status = 'rejected'; });
    }
    await ride.save();

    // Create the payment record up-front so the rider can pay any time.
    const { payer, receiver } = payerReceiver(ride, match.user);
    await Payment.findOneAndUpdate(
      { ride: ride._id, payer },
      { $setOnInsert: { ride: ride._id, payer, receiver, amount: ride.farePerPerson * need, status: 'created' } },
      { upsert: true, new: true }
    );

    const io = req.app.get('io');
    await notify(io, match.user, {
      type: 'match_accepted',
      title: 'Request accepted! 🎉',
      body: `${req.user.name} accepted you for ${route(ride)}. Your boarding OTP is in the ride page.`,
      link: `/rides/${ride._id}`,
    });
    io.to(`ride:${ride._id}`).emit('ride_updated', { rideId: ride._id });

    const full = await loadRide(ride._id);
    res.json({ ride: sanitize(full, req.user._id) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/rides/:id/reject/:userId
router.post('/:id/reject/:userId', auth, async (req, res) => {
  try {
    const ride = await Ride.findOne({ _id: req.params.id, postedBy: req.user._id });
    if (!ride) return res.status(404).json({ message: 'Ride not found' });
    const match = ride.matches.find(m => idEq(m.user, req.params.userId));
    if (!match || match.status !== 'pending') return res.status(400).json({ message: 'No pending request from this user' });
    match.status = 'rejected';
    await ride.save();
    await notify(req.app.get('io'), match.user, {
      type: 'match_rejected',
      title: 'Request declined',
      body: `Your request for ${route(ride)} was declined. Try another ride!`,
      link: '/find',
    });
    const full = await loadRide(ride._id);
    res.json({ ride: sanitize(full, req.user._id) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/rides/:id/leave - Requester withdraws (pending or accepted, before start)
router.post('/:id/leave', auth, async (req, res) => {
  try {
    const ride = await Ride.findById(req.params.id);
    if (!ride) return res.status(404).json({ message: 'Ride not found' });
    const idx = ride.matches.findIndex(m => idEq(m.user, req.user._id) && ['pending', 'accepted'].includes(m.status));
    if (idx === -1) return res.status(400).json({ message: 'You are not on this ride' });
    if (!['posted', 'matched'].includes(ride.status)) return res.status(400).json({ message: 'Ride already started' });

    const wasAccepted = ride.matches[idx].status === 'accepted';
    const seats = ride.matches[idx].seats || 1;
    ride.matches.splice(idx, 1);
    if (wasAccepted) {
      ride.seatsBooked = Math.max(0, ride.seatsBooked - seats);
      if (ride.status === 'matched') ride.status = 'posted';
      const { payer } = payerReceiver(ride, req.user._id);
      await Payment.deleteOne({ ride: ride._id, payer, status: 'created' });
    }
    await ride.save();
    if (wasAccepted) {
      await notify(req.app.get('io'), ride.postedBy, {
        type: 'rider_left', title: `${req.user.name} left your ride`, body: `A seat opened up on ${route(ride)}.`, link: `/rides/${ride._id}`,
      });
    }
    res.json({ message: 'You left the ride' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/rides/:id/board/:userId - Driver verifies a rider's 4-digit OTP at pickup
router.post('/:id/board/:userId', auth, async (req, res) => {
  try {
    const ride = await Ride.findById(req.params.id);
    if (!ride) return res.status(404).json({ message: 'Ride not found' });
    // Driver side: poster of a driver ride, or the accepted driver of a rider request.
    const driverSide = ride.role === 'driver' ? idEq(ride.postedBy, req.user._id) : idEq(req.params.userId, req.user._id) && isAccepted(ride, req.user._id);
    if (!driverSide) return res.status(403).json({ message: 'Only the driver can verify boarding' });

    const match = ride.matches.find(m => idEq(m.user, req.params.userId) && m.status === 'accepted');
    if (!match) return res.status(404).json({ message: 'Rider not found on this ride' });
    if (String(req.body.otp || '').trim() !== match.otp) return res.status(400).json({ message: 'Incorrect OTP' });
    match.boarded = true;
    match.boardedAt = new Date();
    await ride.save();
    req.app.get('io').to(`ride:${ride._id}`).emit('ride_updated', { rideId: ride._id });
    res.json({ message: 'Boarding verified ✅' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/rides/:id/start
router.post('/:id/start', auth, async (req, res) => {
  try {
    const ride = await Ride.findById(req.params.id);
    if (!ride) return res.status(404).json({ message: 'Ride not found' });
    if (!canManage(ride, req.user._id)) return res.status(403).json({ message: 'Not allowed' });
    if (!['posted', 'matched'].includes(ride.status)) return res.status(400).json({ message: 'Ride cannot be started now' });
    if (acceptedMatches(ride).length === 0) return res.status(400).json({ message: 'Accept at least one co-rider first' });

    ride.status = 'in_progress';
    ride.actualStartTime = new Date();
    ride.matches.forEach(m => { if (m.status === 'pending') m.status = 'rejected'; });
    await ride.save();

    const io = req.app.get('io');
    const others = [ride.postedBy, ...acceptedMatches(ride).map(m => m.user)].filter(u => !idEq(u, req.user._id));
    await notifyMany(io, others, { type: 'ride_started', title: 'Your ride has started 🚗', body: route(ride), link: `/rides/${ride._id}` });
    io.to(`ride:${ride._id}`).emit('ride_updated', { rideId: ride._id });

    const full = await loadRide(ride._id);
    res.json({ ride: sanitize(full, req.user._id) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/rides/:id/complete
router.post('/:id/complete', auth, async (req, res) => {
  try {
    const ride = await Ride.findById(req.params.id);
    if (!ride) return res.status(404).json({ message: 'Ride not found' });
    if (!canManage(ride, req.user._id)) return res.status(403).json({ message: 'Not allowed' });
    if (ride.status !== 'in_progress') return res.status(400).json({ message: 'Only an in-progress ride can be completed' });

    const riders = acceptedMatches(ride);
    ride.status = 'completed';
    ride.actualEndTime = new Date();
    riders.forEach(m => { m.status = 'completed'; });
    await ride.save();

    // CO₂: each shared seat saves roughly one solo car trip (~0.12 kg/km).
    const co2 = +(ride.estimatedDistance * 0.12).toFixed(2);
    const everyone = [ride.postedBy, ...riders.map(m => m.user)];
    await User.updateMany({ _id: { $in: everyone } }, { $inc: { totalRides: 1, co2Saved: co2 } });
    if (ride.vehicle) {
      await Vehicle.findByIdAndUpdate(ride.vehicle, { $inc: { totalRides: 1, totalEarnings: ride.farePerPerson * riders.reduce((n, m) => n + (m.seats || 1), 0) } });
    }

    const io = req.app.get('io');
    const unpaid = await Payment.find({ ride: ride._id, status: 'created' });
    await Promise.all(unpaid.map(p => notify(io, p.payer, {
      type: 'payment_due', title: `Pay ₹${p.amount} for your ride`, body: `${route(ride)} is complete. Settle via UPI in one tap.`, link: `/rides/${ride._id}`,
    })));
    const others = everyone.filter(u => !idEq(u, req.user._id));
    await notifyMany(io, others, { type: 'ride_completed', title: 'Ride completed 🎉', body: `Don't forget to rate your co-travellers.`, link: `/rides/${ride._id}` });
    io.to(`ride:${ride._id}`).emit('ride_updated', { rideId: ride._id });

    const full = await loadRide(ride._id);
    res.json({ ride: sanitize(full, req.user._id) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/rides/:id/cancel
router.post('/:id/cancel', auth, async (req, res) => {
  try {
    const ride = await Ride.findOneAndUpdate(
      { _id: req.params.id, postedBy: req.user._id, status: { $in: ['posted', 'matched'] } },
      { status: 'cancelled', cancelReason: req.body.reason || '', cancelledBy: req.user._id },
      { new: true }
    );
    if (!ride) return res.status(404).json({ message: 'Ride not found or cannot be cancelled' });
    await Payment.updateMany({ ride: ride._id, status: 'created' }, { status: 'failed', notes: 'Ride cancelled' });

    const affected = ride.matches.filter(m => ['pending', 'accepted'].includes(m.status)).map(m => m.user);
    await notifyMany(req.app.get('io'), affected, {
      type: 'ride_cancelled', title: 'Ride cancelled', body: `${route(ride)} was cancelled${req.body.reason ? `: ${req.body.reason}` : ''}.`, link: '/find',
    });
    req.app.get('io').to(`ride:${ride._id}`).emit('ride_updated', { rideId: ride._id });
    res.json({ ride });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/rides/:id/rate
router.post('/:id/rate', auth, async (req, res) => {
  try {
    const { toUserId, comment } = req.body;
    const score = Math.round(Number(req.body.score));
    if (!(score >= 1 && score <= 5)) return res.status(400).json({ message: 'Score must be 1–5' });

    const ride = await Ride.findById(req.params.id);
    if (!ride) return res.status(404).json({ message: 'Ride not found' });
    if (ride.status !== 'completed') return res.status(400).json({ message: 'You can rate after the ride is completed' });
    if (idEq(toUserId, req.user._id)) return res.status(400).json({ message: 'You cannot rate yourself' });
    if (!isParticipant(ride, req.user._id) || !isParticipant(ride, toUserId)) return res.status(403).json({ message: 'Only co-travellers can rate each other' });
    if (ride.ratings.some(r => idEq(r.from, req.user._id) && idEq(r.to, toUserId))) return res.status(400).json({ message: 'Already rated' });

    ride.ratings.push({ from: req.user._id, to: toUserId, score, comment: (comment || '').slice(0, 300) });
    await ride.save();

    const user = await User.findById(toUserId);
    const newRating = ((user.rating * user.ratingCount) + score) / (user.ratingCount + 1);
    user.rating = parseFloat(newRating.toFixed(2));
    user.ratingCount += 1;
    await user.save();

    await notify(req.app.get('io'), toUserId, { type: 'rating', title: `You got ${'⭐'.repeat(score)}`, body: comment ? `“${comment.slice(0, 80)}”` : `From ${req.user.name}`, link: `/rides/${ride._id}` });
    res.json({ message: 'Rating submitted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ─────────────────────────── Chat & safety ───────────────────────────

// GET /api/rides/:id/messages
router.get('/:id/messages', auth, async (req, res) => {
  try {
    const ride = await Ride.findById(req.params.id).select('postedBy matches');
    if (!ride) return res.status(404).json({ message: 'Ride not found' });
    if (!isParticipant(ride, req.user._id)) return res.status(403).json({ message: 'Chat opens once you are on this ride' });
    const messages = await Message.find({ ride: ride._id }).populate('sender', 'name avatar').sort({ createdAt: 1 }).limit(300);
    res.json({ messages });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/rides/:id/messages
router.post('/:id/messages', auth, async (req, res) => {
  try {
    const text = String(req.body.text || '').trim().slice(0, 1000);
    if (!text) return res.status(400).json({ message: 'Message is empty' });
    const ride = await Ride.findById(req.params.id).select('postedBy matches origin destination');
    if (!ride) return res.status(404).json({ message: 'Ride not found' });
    if (!isParticipant(ride, req.user._id)) return res.status(403).json({ message: 'Chat opens once you are on this ride' });

    const msg = await (await Message.create({ ride: ride._id, sender: req.user._id, text })).populate('sender', 'name avatar');
    const io = req.app.get('io');
    const members = [ride.postedBy, ...acceptedMatches(ride).map(m => m.user)];
    [...new Set(members.map(String))].forEach(uid => io.to(`user:${uid}`).emit('chat_message', { rideId: String(ride._id), route: route(ride), message: msg }));
    res.status(201).json({ message: msg });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/rides/:id/sos - Alert admins and co-travellers with live location
router.post('/:id/sos', auth, async (req, res) => {
  try {
    const ride = await Ride.findById(req.params.id);
    if (!ride) return res.status(404).json({ message: 'Ride not found' });
    if (!isParticipant(ride, req.user._id)) return res.status(403).json({ message: 'Not on this ride' });
    const { lat, lng } = req.body;
    const where = lat && lng ? `https://maps.google.com/?q=${lat},${lng}` : '';
    const admins = await User.find({ role: 'admin', isActive: true }).select('_id');
    const others = [ride.postedBy, ...acceptedMatches(ride).map(m => m.user)].filter(u => !idEq(u, req.user._id));
    await notifyMany(req.app.get('io'), [...admins.map(a => a._id), ...others], {
      type: 'sos',
      title: `🚨 SOS from ${req.user.name}`,
      body: `${route(ride)} · Phone ${req.user.phone}${where ? ` · Location: ${where}` : ''}`,
      link: `/rides/${ride._id}`,
    });
    res.json({ message: 'SOS sent to SplitFare safety team and co-travellers', emergencyContact: req.user.emergencyContact || null });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
