const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  const adminHash = await bcrypt.hash('admin123', 10);
  const analystHash = await bcrypt.hash('analyst123', 10);
  const viewerHash = await bcrypt.hash('viewer123', 10);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@example.com' },
    update: {},
    create: {
      email: 'admin@example.com',
      name: 'Admin User',
      passwordHash: adminHash,
      role: 'ADMIN',
    },
  });

  const analyst = await prisma.user.upsert({
    where: { email: 'analyst@example.com' },
    update: {},
    create: {
      email: 'analyst@example.com',
      name: 'Analyst User',
      passwordHash: analystHash,
      role: 'ANALYST',
    },
  });

  await prisma.user.upsert({
    where: { email: 'viewer@example.com' },
    update: {},
    create: {
      email: 'viewer@example.com',
      name: 'Viewer User',
      passwordHash: viewerHash,
      role: 'VIEWER',
    },
  });

  const categories = ['Salary', 'Freelance', 'Rent', 'Food', 'Transport', 'Utilities', 'Entertainment', 'Healthcare'];
  const records = [];

  for (let i = 0; i < 6; i++) {
    const month = i + 1;
    records.push({
      amount: 5000 + Math.floor(Math.random() * 2000),
      type: 'INCOME',
      category: 'Salary',
      date: new Date(`2024-${String(month).padStart(2, '0')}-01`),
      notes: `Monthly salary - month ${month}`,
      userId: admin.id,
    });
    records.push({
      amount: 500 + Math.floor(Math.random() * 500),
      type: 'INCOME',
      category: 'Freelance',
      date: new Date(`2024-${String(month).padStart(2, '0')}-15`),
      userId: analyst.id,
    });
    records.push({
      amount: 1200,
      type: 'EXPENSE',
      category: 'Rent',
      date: new Date(`2024-${String(month).padStart(2, '0')}-05`),
      userId: admin.id,
    });
    records.push({
      amount: 200 + Math.floor(Math.random() * 150),
      type: 'EXPENSE',
      category: 'Food',
      date: new Date(`2024-${String(month).padStart(2, '0')}-10`),
      userId: admin.id,
    });
    records.push({
      amount: 80 + Math.floor(Math.random() * 40),
      type: 'EXPENSE',
      category: 'Utilities',
      date: new Date(`2024-${String(month).padStart(2, '0')}-20`),
      userId: analyst.id,
    });
  }

  for (const record of records) {
    await prisma.record.create({ data: record });
  }

  console.log('Seed complete.');
  console.log('\nTest credentials:');
  console.log('  admin@example.com    / admin123   (ADMIN)');
  console.log('  analyst@example.com  / analyst123 (ANALYST)');
  console.log('  viewer@example.com   / viewer123  (VIEWER)');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
