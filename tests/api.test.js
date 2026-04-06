const request = require('supertest');
const app = require('../src/app');
const { prisma } = require('../src/utils/prisma');

let adminToken, analystToken, viewerToken;
let testRecordId;

beforeAll(async () => {
  // Clean test data
  await prisma.record.deleteMany({});
  await prisma.user.deleteMany({});

  // Register users
  const adminRes = await request(app).post('/api/auth/register').send({
    email: 'admin@test.com', password: 'password123', name: 'Admin', role: 'ADMIN',
  });
  adminToken = adminRes.body.token;

  const analystRes = await request(app).post('/api/auth/register').send({
    email: 'analyst@test.com', password: 'password123', name: 'Analyst', role: 'ANALYST',
  });
  analystToken = analystRes.body.token;

  const viewerRes = await request(app).post('/api/auth/register').send({
    email: 'viewer@test.com', password: 'password123', name: 'Viewer', role: 'VIEWER',
  });
  viewerToken = viewerRes.body.token;
});

afterAll(async () => {
  await prisma.record.deleteMany({});
  await prisma.user.deleteMany({});
  await prisma.$disconnect();
});

describe('Auth', () => {
  test('POST /api/auth/login returns token', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'admin@test.com', password: 'password123',
    });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  test('POST /api/auth/login rejects bad password', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'admin@test.com', password: 'wrong',
    });
    expect(res.status).toBe(401);
  });

  test('GET /api/auth/me returns current user', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.email).toBe('admin@test.com');
  });

  test('GET /api/auth/me rejects missing token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });
});

describe('Records - RBAC', () => {
  test('ANALYST can create a record', async () => {
    const res = await request(app)
      .post('/api/records')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({ amount: 1500, type: 'INCOME', category: 'Salary', date: '2024-01-15' });
    expect(res.status).toBe(201);
    expect(res.body.amount).toBe(1500);
    testRecordId = res.body.id;
  });

  test('VIEWER cannot create a record', async () => {
    const res = await request(app)
      .post('/api/records')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ amount: 100, type: 'EXPENSE', category: 'Food', date: '2024-01-15' });
    expect(res.status).toBe(403);
  });

  test('VIEWER can read records', async () => {
    const res = await request(app)
      .get('/api/records')
      .set('Authorization', `Bearer ${viewerToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toBeDefined();
  });

  test('VIEWER cannot delete a record', async () => {
    const res = await request(app)
      .delete(`/api/records/${testRecordId}`)
      .set('Authorization', `Bearer ${viewerToken}`);
    expect(res.status).toBe(403);
  });

  test('ADMIN can delete a record (soft)', async () => {
    const res = await request(app)
      .delete(`/api/records/${testRecordId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(204);
  });

  test('Deleted record not visible in list', async () => {
    const res = await request(app)
      .get('/api/records')
      .set('Authorization', `Bearer ${viewerToken}`);
    const ids = res.body.data.map(r => r.id);
    expect(ids).not.toContain(testRecordId);
  });
});

describe('Records - Filtering', () => {
  beforeAll(async () => {
    await request(app)
      .post('/api/records')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({ amount: 500, type: 'INCOME', category: 'Freelance', date: '2024-03-10' });
    await request(app)
      .post('/api/records')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({ amount: 200, type: 'EXPENSE', category: 'Food', date: '2024-03-15' });
  });

  test('Filter by type=INCOME', async () => {
    const res = await request(app)
      .get('/api/records?type=INCOME')
      .set('Authorization', `Bearer ${viewerToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.every(r => r.type === 'INCOME')).toBe(true);
  });

  test('Filter by date range', async () => {
    const res = await request(app)
      .get('/api/records?from=2024-03-01&to=2024-03-31')
      .set('Authorization', `Bearer ${viewerToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThan(0);
  });
});

describe('Dashboard - RBAC', () => {
  test('ANALYST can access summary', async () => {
    const res = await request(app)
      .get('/api/dashboard/summary')
      .set('Authorization', `Bearer ${analystToken}`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('totalIncome');
    expect(res.body).toHaveProperty('totalExpenses');
    expect(res.body).toHaveProperty('netBalance');
  });

  test('VIEWER cannot access summary', async () => {
    const res = await request(app)
      .get('/api/dashboard/summary')
      .set('Authorization', `Bearer ${viewerToken}`);
    expect(res.status).toBe(403);
  });

  test('Dashboard summary calculates net balance correctly', async () => {
    const res = await request(app)
      .get('/api/dashboard/summary')
      .set('Authorization', `Bearer ${analystToken}`);
    const { totalIncome, totalExpenses, netBalance } = res.body;
    expect(netBalance).toBeCloseTo(totalIncome - totalExpenses, 2);
  });

  test('Monthly trends returns 12 months', async () => {
    const res = await request(app)
      .get('/api/dashboard/trends/monthly?year=2024')
      .set('Authorization', `Bearer ${analystToken}`);
    expect(res.status).toBe(200);
    expect(res.body.months.length).toBe(12);
  });

  test('Category breakdown returns percentages', async () => {
    const res = await request(app)
      .get('/api/dashboard/categories')
      .set('Authorization', `Bearer ${analystToken}`);
    expect(res.status).toBe(200);
    expect(res.body[0]).toHaveProperty('percentage');
  });
});

describe('Validation', () => {
  test('Rejects record with negative amount', async () => {
    const res = await request(app)
      .post('/api/records')
      .set('Authorization', `Bearer ${analystToken}`)
      .send({ amount: -100, type: 'INCOME', category: 'Salary', date: '2024-01-15' });
    expect(res.status).toBe(400);
    expect(res.body.errors).toBeDefined();
  });

  test('Rejects invalid email on register', async () => {
    const res = await request(app).post('/api/auth/register').send({
      email: 'not-an-email', password: 'pass123', name: 'Test',
    });
    expect(res.status).toBe(400);
  });
});

describe('Users - Admin only', () => {
  test('ADMIN can list users', async () => {
    const res = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toBeDefined();
  });

  test('ANALYST cannot list users', async () => {
    const res = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${analystToken}`);
    expect(res.status).toBe(403);
  });
});
