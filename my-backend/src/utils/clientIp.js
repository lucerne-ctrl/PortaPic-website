// Trusted client IP extraction (immune to leftmost X-Forwarded-For spoofing)
function extractClientIp(req) {
  const realIp = req && req.headers && req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim();
  }
  if (req && typeof req.ip === 'string' && req.ip.trim()) {
    return req.ip.trim();
  }
  return String((req && req.socket && req.socket.remoteAddress) || 'unknown');
}

module.exports = {
  extractClientIp,
};
