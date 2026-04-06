/**
 * Role hierarchy: VIEWER < ANALYST < ADMIN
 * requireRole('ANALYST') allows ANALYST and ADMIN.
 */
const ROLE_LEVELS = { VIEWER: 1, ANALYST: 2, ADMIN: 3 };

function requireRole(...roles) {
  const minLevel = Math.min(...roles.map(r => ROLE_LEVELS[r]));
  return (req, res, next) => {
    const userLevel = ROLE_LEVELS[req.user?.role] ?? 0;
    if (userLevel < minLevel) {
      return res.status(403).json({
        error: 'Forbidden: insufficient role',
        required: roles,
        current: req.user?.role,
      });
    }
    next();
  };
}

module.exports = { requireRole };
