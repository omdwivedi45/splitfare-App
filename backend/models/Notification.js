const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type: {
    type: String,
    enum: ['ride_request', 'match_accepted', 'match_rejected', 'ride_started', 'ride_completed', 'ride_cancelled',
           'payment_due', 'payment_submitted', 'payment_confirmed', 'chat', 'sos', 'rating', 'verification', 'system', 'rider_left'],
    default: 'system'
  },
  title: { type: String, required: true },
  body: { type: String, default: '' },
  link: { type: String, default: '' },
  read: { type: Boolean, default: false },
}, { timestamps: true });

notificationSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
