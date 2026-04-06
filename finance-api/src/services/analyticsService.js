const { prisma } = require('../utils/prisma');

function dateFilter(from, to) {
  const filter = {};
  if (from) filter.gte = new Date(from);
  if (to) filter.lte = new Date(to);
  return Object.keys(filter).length ? filter : undefined;
}

async function getSummary({ from, to } = {}) {
  const baseWhere = { isDeleted: false, ...(from || to ? { date: dateFilter(from, to) } : {}) };

  const [incomeAgg, expenseAgg, byCategory, recentRecords] = await Promise.all([
    prisma.record.aggregate({
      where: { ...baseWhere, type: 'INCOME' },
      _sum: { amount: true },
      _count: true,
    }),
    prisma.record.aggregate({
      where: { ...baseWhere, type: 'EXPENSE' },
      _sum: { amount: true },
      _count: true,
    }),
    prisma.record.groupBy({
      by: ['category', 'type'],
      where: baseWhere,
      _sum: { amount: true },
      _count: true,
      orderBy: { _sum: { amount: 'desc' } },
    }),
    prisma.record.findMany({
      where: { isDeleted: false },
      orderBy: { date: 'desc' },
      take: 10,
      include: { user: { select: { id: true, name: true } } },
    }),
  ]);

  const totalIncome = incomeAgg._sum.amount ?? 0;
  const totalExpenses = expenseAgg._sum.amount ?? 0;

  return {
    totalIncome,
    totalExpenses,
    netBalance: totalIncome - totalExpenses,
    incomeCount: incomeAgg._count,
    expenseCount: expenseAgg._count,
    byCategory: byCategory.map(g => ({
      category: g.category,
      type: g.type,
      total: g._sum.amount,
      count: g._count,
    })),
    recentActivity: recentRecords,
  };
}

async function getMonthlyTrends({ year } = {}) {
  const targetYear = year ? parseInt(year) : new Date().getFullYear();
  const start = new Date(`${targetYear}-01-01`);
  const end = new Date(`${targetYear}-12-31T23:59:59`);

  const records = await prisma.record.findMany({
    where: { isDeleted: false, date: { gte: start, lte: end } },
    select: { amount: true, type: true, date: true },
    orderBy: { date: 'asc' },
  });

  const months = {};
  for (let m = 1; m <= 12; m++) {
    months[m] = { month: m, income: 0, expenses: 0, net: 0 };
  }

  for (const r of records) {
    const m = r.date.getMonth() + 1;
    if (r.type === 'INCOME') months[m].income += r.amount;
    else months[m].expenses += r.amount;
  }

  for (const m of Object.values(months)) {
    m.net = m.income - m.expenses;
  }

  return { year: targetYear, months: Object.values(months) };
}

async function getCategoryBreakdown({ from, to, type } = {}) {
  const where = {
    isDeleted: false,
    ...(type ? { type } : {}),
    ...(from || to ? { date: dateFilter(from, to) } : {}),
  };

  const groups = await prisma.record.groupBy({
    by: ['category'],
    where,
    _sum: { amount: true },
    _count: true,
    orderBy: { _sum: { amount: 'desc' } },
  });

  const total = groups.reduce((sum, g) => sum + (g._sum.amount ?? 0), 0);

  return groups.map(g => ({
    category: g.category,
    total: g._sum.amount ?? 0,
    count: g._count,
    percentage: total > 0 ? Math.round((g._sum.amount / total) * 10000) / 100 : 0,
  }));
}

module.exports = { getSummary, getMonthlyTrends, getCategoryBreakdown };
