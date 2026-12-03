const express = require('express');
const router = express.Router();
const Payment = require('../models/Payment');
const Ride = require('../models/Ride');
const User = require('../models/User');
const { auth } = require('../middleware/auth');
const { notify } = require('../utils/notify');

const idEq = (a, b) => a && b && String(a._id || a) === String(b._id || b);

const upiLinkFor = (upiId, name, amount, rideId) => {
  if (!upiId) return '';
  const params = new URLSearchParams({
    pa: upiId, pn: name, am: String(amount), cu: 'INR', tn: `SplitFare ride ${String(rideId).slice(-6)}`,
  });
  return `upi://pay?${params.toString()}`;
};

// Savings = what you would have paid alone minus your split share.
async function creditSavings(payment) {
  const ride = await Ride.findById(payment.ride).select('totalFare');
  const saved = Math.max(0, (ride?.totalFare || payment.amount) - payment.amount);
  await User.findByIdAndUpdate(payment.payer._id || payment.payer, { $inc: { totalSavings: saved } });
  await User.findByIdAndUpdate(payment.receiver._id || payment.receiver, { $inc: { walletBalance: payment.amount } });
}

async function markPaid(ride, payerId) {
  if (!ride) return;
  const m = ride.matches.find(x => idEq(x.user, payerId));
  if (m) { m.paymentStatus = 'paid'; await ride.save(); }
}

// GET /api/payments/my
router.get('/my', auth, async (req, res) => {
  try {
    const payments = await Payment.find({ $or: [{ payer: req.user._id }, { receiver: req.user._id }] })
      .populate('ride', 'origin destination departureTime farePerPerson totalFare status')
      .populate('payer', 'name avatar phone')
      .populate('receiver', 'name avatar phone upiId')
      .sort({ createdAt: -1 });
    res.json({ payments });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/payments/for-ride/:rideId - my payment record for a ride (as payer or receiver)
router.get('/for-ride/:rideId', auth, async (req, res) => {
  try {
    const payments = await Payment.find({ ride: req.params.rideId, $or: [{ payer: req.user._id }, { receiver: req.user._id }] })
      .populate('payer', 'name avatar').populate('receiver', 'name avatar upiId');
    res.json({ payments });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/payments/initiate - payer opens the UPI flow
router.post('/initiate', auth, async (req, res) => {
  try {
    const { rideId, paymentId } = req.body;
    const payment = paymentId
      ? await Payment.findById(paymentId)
      : await Payment.findOne({ ride: rideId, payer: req.user._id });
    if (!payment) return res.status(404).json({ message: 'No payment due for this ride' });
    if (!idEq(payment.payer, req.user._id)) return res.status(403).json({ message: 'Access denied' });

    const receiver = await User.findById(payment.receiver).select('name upiId phone');
    res.json({
      paymentId: payment._id,
      amount: payment.amount,
      receiverName: receiver?.name || 'Driver',
      receiverPhone: receiver?.phone || '',
      receiverUpiId: receiver?.upiId || '',
      upiLink: upiLinkFor(receiver?.upiId, receiver?.name || 'Driver', payment.amount, payment.ride),
      status: payment.status,
      upiTxnId: payment.upiTxnId || '',
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/payments/submit-reference - payer submits the 12-digit UPI UTR
router.post('/submit-reference', auth, async (req, res) => {
  try {
    const { paymentId, upiTxnId } = req.body;
    if (!/^\d{12}$/.test(upiTxnId || '')) {
      return res.status(400).json({ message: 'UTR must be exactly 12 digits' });
    }
    const payment = await Payment.findById(paymentId);
    if (!payment) return res.status(404).json({ message: 'Payment record not found' });
    if (!idEq(payment.payer, req.user._id)) return res.status(403).json({ message: 'Access denied' });
    if (payment.status === 'paid') return res.status(400).json({ message: 'Already paid' });
    const dup = await Payment.exists({ upiTxnId, _id: { $ne: payment._id } });
    if (dup) return res.status(400).json({ message: 'This UTR has already been used' });

    payment.upiTxnId = upiTxnId;
    payment.method = 'upi';
    payment.status = 'pending_confirmation';
    payment.riderSubmittedAt = new Date();
    await payment.save();

    await notify(req.app.get('io'), payment.receiver, {
      type: 'payment_submitted',
      title: `₹${payment.amount} payment to confirm`,
      body: `${req.user.name} paid via UPI · UTR ${upiTxnId}. Check your bank app and confirm.`,
      link: '/payments',
    });
    res.json({ message: 'UTR submitted. Waiting for driver confirmation.', payment });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/payments/confirm/:paymentId - receiver confirms money arrived
router.post('/confirm/:paymentId', auth, async (req, res) => {
  try {
    const payment = await Payment.findById(req.params.paymentId);
    if (!payment) return res.status(404).json({ message: 'Payment record not found' });
    if (!idEq(payment.receiver, req.user._id)) return res.status(403).json({ message: 'Only the receiver can confirm' });
    if (payment.status === 'paid') return res.status(400).json({ message: 'Already confirmed' });

    payment.status = 'paid';
    payment.driverConfirmedAt = new Date();
    await payment.save();
    await markPaid(await Ride.findById(payment.ride), payment.payer);
    await creditSavings(payment);

    await notify(req.app.get('io'), payment.payer, {
      type: 'payment_confirmed', title: 'Payment confirmed ✅', body: `${req.user.name} received your ₹${payment.amount}.`, link: '/payments',
    });
    res.json({ message: 'Payment confirmed', payment });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/payments/cash/:paymentId - receiver records a cash settlement
router.post('/cash/:paymentId', auth, async (req, res) => {
  try {
    const payment = await Payment.findById(req.params.paymentId);
    if (!payment) return res.status(404).json({ message: 'Payment record not found' });
    if (!idEq(payment.receiver, req.user._id)) return res.status(403).json({ message: 'Only the receiver can mark cash received' });
    if (payment.status === 'paid') return res.status(400).json({ message: 'Already settled' });

    payment.status = 'paid';
    payment.method = 'cash';
    payment.driverConfirmedAt = new Date();
    await payment.save();
    await markPaid(await Ride.findById(payment.ride), payment.payer);
    await creditSavings(payment);

    await notify(req.app.get('io'), payment.payer, {
      type: 'payment_confirmed', title: 'Cash payment recorded', body: `${req.user.name} marked ₹${payment.amount} as received in cash.`, link: '/payments',
    });
    res.json({ message: 'Cash payment recorded', payment });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// POST /api/payments/remind/:paymentId - receiver nudges the payer
router.post('/remind/:paymentId', auth, async (req, res) => {
  try {
    const payment = await Payment.findById(req.params.paymentId);
    if (!payment || !idEq(payment.receiver, req.user._id)) return res.status(404).json({ message: 'Payment not found' });
    if (payment.status !== 'created') return res.status(400).json({ message: 'Nothing to remind about' });
    await notify(req.app.get('io'), payment.payer, {
      type: 'payment_due', title: `Reminder: ₹${payment.amount} pending`, body: `${req.user.name} is waiting for your ride payment.`, link: `/rides/${payment.ride}`,
    });
    res.json({ message: 'Reminder sent' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
