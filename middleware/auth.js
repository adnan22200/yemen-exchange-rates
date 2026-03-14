// middleware/auth.js
function ensureAuth(req, res, next) {
  if (req.session && req.session.user) {
    return next();
  }
  const adminBase = (req.app && req.app.locals && req.app.locals.ADMIN_PATH) || '/admin';
  return res.redirect(adminBase + '/login');
}

module.exports = { ensureAuth };