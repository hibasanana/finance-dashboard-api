const router = require('express').Router();
const { z } = require('zod');
const { authenticate } = require('../middleware/authenticate');
const { requireRole } = require('../middleware/requireRole');
const { validate } = require('../middleware/validate');
const recordService = require('../services/recordService');

const createSchema = z.object({
  amount: z.number().positive('Amount must be positive'),
  type: z.enum(['INCOME', 'EXPENSE']),
  category: z.string().min(1),
  date: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
  notes: z.string().optional(),
});

const updateSchema = createSchema.partial().strict();

const filterSchema = z.object({
  type: z.enum(['INCOME', 'EXPENSE']).optional(),
  category: z.string().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  userId: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

router.use(authenticate);

// GET /api/records — all authenticated users can read
router.get('/', validate(filterSchema, 'query'), async (req, res, next) => {
  try {
    res.json(await recordService.listRecords(req.query));
  } catch (err) {
    next(err);
  }
});

// GET /api/records/:id
router.get('/:id', async (req, res, next) => {
  try {
    res.json(await recordService.getRecordById(req.params.id));
  } catch (err) {
    next(err);
  }
});

// POST /api/records — analyst and admin
router.post('/', requireRole('ANALYST'), validate(createSchema), async (req, res, next) => {
  try {
    const record = await recordService.createRecord({ ...req.body, userId: req.user.id });
    res.status(201).json(record);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/records/:id — analyst (own) + admin (any)
router.patch('/:id', requireRole('ANALYST'), validate(updateSchema), async (req, res, next) => {
  try {
    res.json(await recordService.updateRecord(req.params.id, req.body, req.user));
  } catch (err) {
    next(err);
  }
});

// DELETE /api/records/:id — admin only (soft delete)
router.delete('/:id', requireRole('ADMIN'), async (req, res, next) => {
  try {
    await recordService.deleteRecord(req.params.id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
