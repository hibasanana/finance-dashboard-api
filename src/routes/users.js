const router = require('express').Router();
const { z } = require('zod');
const { authenticate } = require('../middleware/authenticate');
const { requireRole } = require('../middleware/requireRole');
const { validate } = require('../middleware/validate');
const userService = require('../services/userService');

const updateSchema = z.object({
  name: z.string().min(1).optional(),
  role: z.enum(['VIEWER', 'ANALYST', 'ADMIN']).optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(6).optional(),
}).strict();

const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// All users routes require auth + ADMIN
router.use(authenticate, requireRole('ADMIN'));

// GET /api/users
router.get('/', validate(paginationSchema, 'query'), async (req, res, next) => {
  try {
    res.json(await userService.listUsers(req.query));
  } catch (err) {
    next(err);
  }
});

// GET /api/users/:id
router.get('/:id', async (req, res, next) => {
  try {
    res.json(await userService.getUserById(req.params.id));
  } catch (err) {
    next(err);
  }
});

// PATCH /api/users/:id
router.patch('/:id', validate(updateSchema), async (req, res, next) => {
  try {
    res.json(await userService.updateUser(req.params.id, req.body));
  } catch (err) {
    next(err);
  }
});

// DELETE /api/users/:id
router.delete('/:id', async (req, res, next) => {
  try {
    if (req.params.id === req.user.id) {
      return res.status(400).json({ error: 'Cannot deactivate your own account' });
    }
    await userService.deleteUser(req.params.id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
