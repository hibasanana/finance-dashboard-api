const bcrypt = require('bcryptjs');
const { prisma } = require('../utils/prisma');
const { sanitizeUser } = require('./authService');

async function listUsers({ page = 1, limit = 20 }) {
  const skip = (page - 1) * limit;
  const [users, total] = await Promise.all([
    prisma.user.findMany({ skip, take: limit, orderBy: { createdAt: 'desc' } }),
    prisma.user.count(),
  ]);
  return {
    data: users.map(sanitizeUser),
    meta: { page, limit, total, pages: Math.ceil(total / limit) },
  };
}

async function getUserById(id) {
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) {
    const err = new Error('User not found');
    err.status = 404;
    throw err;
  }
  return sanitizeUser(user);
}

async function updateUser(id, data) {
  const exists = await prisma.user.findUnique({ where: { id } });
  if (!exists) {
    const err = new Error('User not found');
    err.status = 404;
    throw err;
  }
  if (data.password) {
    data.passwordHash = await bcrypt.hash(data.password, 10);
    delete data.password;
  }
  const updated = await prisma.user.update({ where: { id }, data });
  return sanitizeUser(updated);
}

async function deleteUser(id) {
  const exists = await prisma.user.findUnique({ where: { id } });
  if (!exists) {
    const err = new Error('User not found');
    err.status = 404;
    throw err;
  }
  // Soft-delete by deactivating
  await prisma.user.update({ where: { id }, data: { isActive: false } });
}

module.exports = { listUsers, getUserById, updateUser, deleteUser };
