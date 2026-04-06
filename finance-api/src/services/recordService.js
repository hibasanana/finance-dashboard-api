const { prisma } = require('../utils/prisma');

function buildFilter({ type, category, from, to, userId }) {
  const where = { isDeleted: false };
  if (type) where.type = type;
  if (category) where.category = { contains: category, mode: 'insensitive' };
  if (userId) where.userId = userId;
  if (from || to) {
    where.date = {};
    if (from) where.date.gte = new Date(from);
    if (to) where.date.lte = new Date(to);
  }
  return where;
}

async function listRecords({ page = 1, limit = 20, ...filters }) {
  const skip = (page - 1) * limit;
  const where = buildFilter(filters);

  const [records, total] = await Promise.all([
    prisma.record.findMany({
      where,
      skip,
      take: limit,
      orderBy: { date: 'desc' },
      include: { user: { select: { id: true, name: true, email: true } } },
    }),
    prisma.record.count({ where }),
  ]);

  return {
    data: records,
    meta: { page, limit, total, pages: Math.ceil(total / limit) },
  };
}

async function getRecordById(id) {
  const record = await prisma.record.findFirst({
    where: { id, isDeleted: false },
    include: { user: { select: { id: true, name: true, email: true } } },
  });
  if (!record) {
    const err = new Error('Record not found');
    err.status = 404;
    throw err;
  }
  return record;
}

async function createRecord(data) {
  return prisma.record.create({
    data: { ...data, date: new Date(data.date) },
    include: { user: { select: { id: true, name: true, email: true } } },
  });
}

async function updateRecord(id, data, requestingUser) {
  const record = await prisma.record.findFirst({ where: { id, isDeleted: false } });
  if (!record) {
    const err = new Error('Record not found');
    err.status = 404;
    throw err;
  }
  // Analysts can only update their own records; admins can update any
  if (requestingUser.role === 'ANALYST' && record.userId !== requestingUser.id) {
    const err = new Error('Forbidden: you can only edit your own records');
    err.status = 403;
    throw err;
  }
  if (data.date) data.date = new Date(data.date);
  return prisma.record.update({
    where: { id },
    data,
    include: { user: { select: { id: true, name: true, email: true } } },
  });
}

async function deleteRecord(id) {
  const record = await prisma.record.findFirst({ where: { id, isDeleted: false } });
  if (!record) {
    const err = new Error('Record not found');
    err.status = 404;
    throw err;
  }
  await prisma.record.update({ where: { id }, data: { isDeleted: true } });
}

module.exports = { listRecords, getRecordById, createRecord, updateRecord, deleteRecord };
