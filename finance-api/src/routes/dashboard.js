const router = require('express').Router();
const { z } = require('zod');
const { authenticate } = require('../middleware/authenticate');
const { requireRole } = require('../middleware/requireRole');
const { validate } = require('../middleware/validate');
const analyticsService = require('../services/analyticsService');

const dateRangeSchema = z.object({
  from: z.string().optional(),
  to: z.string().optional(),
});

const monthlySchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100).optional(),
});

const categorySchema = z.object({
  from: z.string().optional(),
  to: z.string().optional(),
  type: z.enum(['INCOME', 'EXPENSE']).optional(),
});

// All dashboard endpoints require at least ANALYST
router.use(authenticate, requireRole('ANALYST'));

// GET /api/dashboard/summary
router.get('/summary', validate(dateRangeSchema, 'query'), async (req, res, next) => {
  try {
    res.json(await analyticsService.getSummary(req.query));
  } catch (err) {
    next(err);
  }
});

// GET /api/dashboard/trends/monthly
router.get('/trends/monthly', validate(monthlySchema, 'query'), async (req, res, next) => {
  try {
    res.json(await analyticsService.getMonthlyTrends(req.query));
  } catch (err) {
    next(err);
  }
});

// GET /api/dashboard/categories
router.get('/categories', validate(categorySchema, 'query'), async (req, res, next) => {
  try {
    res.json(await analyticsService.getCategoryBreakdown(req.query));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
