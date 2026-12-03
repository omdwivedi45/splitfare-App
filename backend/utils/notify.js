const Notification = require('../models/Notification');

/**
 * Persist an in-app notification and push it live over Socket.IO.
 * Never throws — notifications must not break the main request.
 */
async function notify(io, userId, { type = 'system', title, body = '', link = '' }) {
  if (!userId) return null;
  try {
    const n = await Notification.create({ user: userId, type, title, body, link });
    if (io) io.to(`user:${userId}`).emit('notification', n);
    return n;
  } catch (err) {
    console.error('notify failed:', err.message);
    return null;
  }
}

async function notifyMany(io, userIds, payload) {
  const unique = [...new Set(userIds.filter(Boolean).map(String))];
  return Promise.all(unique.map(id => notify(io, id, payload)));
}

module.exports = { notify, notifyMany };
