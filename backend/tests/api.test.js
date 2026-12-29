import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.CROSS_ORIGIN = ' "https://HealthcareCRM-c112olu2d-gani-0b4b.vercel.app/" , https://healthcarecrm-rh8fswke9-gani-0b4b.vercel.app ';

// Ensure DATABASE_URL & JWT_SECRET are present even in offline unit runs
const hasRealDb = Boolean(process.env.DATABASE_URL);
if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = 'postgresql://test:test@127.0.0.1:5432/test_db';
}
if (!process.env.JWT_SECRET) {
  process.env.JWT_SECRET = 'unit-test-secret-do-not-use-in-prod';
}

const { default: app } = await import('../server.js');

let server;
let baseUrl;

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('GET / returns HTTP 200 health status', async () => {
  const res = await fetch(`${baseUrl}/`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.status, 'OK');
  assert.equal(typeof body.message, 'string');
});

test('Unknown route returns HTTP 404 JSON', async () => {
  const res = await fetch(`${baseUrl}/auth/login`, { method: 'POST' });
  assert.equal(res.status, 404);
  const body = await res.json();
  assert.equal(body.success, false);
  assert.match(body.message, /Route not found/i);
});

test('Malformed JSON request body returns HTTP 400 JSON', async () => {
  const res = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{"email": "bad-json'
  });
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.equal(body.success, false);
  assert.match(body.message, /Invalid JSON/i);
});

test('POST /api/auth/login with missing credentials returns HTTP 400', async () => {
  const res = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({})
  });
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.equal(body.success, false);
});

test('GET /api/auth/verify without token returns HTTP 401', async () => {
  const res = await fetch(`${baseUrl}/api/auth/verify`);
  assert.equal(res.status, 401);
  const body = await res.json();
  assert.equal(body.success, false);
});

test('GET /api/auth/verify with invalid token returns HTTP 401', async () => {
  const res = await fetch(`${baseUrl}/api/auth/verify`, {
    headers: { Authorization: 'Bearer not-a-valid-token' }
  });
  assert.equal(res.status, 401);
  const body = await res.json();
  assert.equal(body.success, false);
});

test('CORS allows normalized CROSS_ORIGIN and blocks unauthorized origins', async () => {
  const allowedOrigin = 'https://healthcarecrm-c112olu2d-gani-0b4b.vercel.app';
  const okRes = await fetch(`${baseUrl}/`, {
    headers: { Origin: allowedOrigin }
  });
  assert.equal(okRes.headers.get('access-control-allow-origin'), allowedOrigin);
  assert.equal(okRes.headers.get('access-control-allow-credentials'), 'true');

  const blockedRes = await fetch(`${baseUrl}/`, {
    headers: { Origin: 'https://evil-example.com' }
  });
  assert.equal(blockedRes.headers.get('access-control-allow-origin'), null);

  // Confirm backend URL is not treated as an allowed frontend origin
  const backendOriginRes = await fetch(`${baseUrl}/`, {
    headers: { Origin: 'https://healthcare-crm-30mx.onrender.com' }
  });
  assert.equal(backendOriginRes.headers.get('access-control-allow-origin'), null);

  assert.equal(typeof hasRealDb, 'boolean');
});

test('OPTIONS /api/auth/login preflight handles allowed and blocked origins', async () => {
  const allowedOrigin = 'https://healthcarecrm-c112olu2d-gani-0b4b.vercel.app';
  const preflightOk = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'OPTIONS',
    headers: {
      Origin: allowedOrigin,
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'Content-Type, Authorization'
    }
  });
  assert.equal(preflightOk.status, 204);
  assert.equal(preflightOk.headers.get('access-control-allow-origin'), allowedOrigin);
  assert.match(preflightOk.headers.get('access-control-allow-methods') || '', /POST/);
  assert.match(preflightOk.headers.get('access-control-allow-headers') || '', /Content-Type/i);
  assert.match(preflightOk.headers.get('access-control-allow-headers') || '', /Authorization/i);

  const preflightBlocked = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'OPTIONS',
    headers: {
      Origin: 'https://evil-example.com',
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'Content-Type'
    }
  });
  assert.equal(preflightBlocked.headers.get('access-control-allow-origin'), null);
});

test('CORS headers are preserved on 400, 401, and 404 error responses', async () => {
  const allowedOrigin = 'https://healthcarecrm-c112olu2d-gani-0b4b.vercel.app';

  const r404 = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { Origin: allowedOrigin, 'Content-Type': 'application/json' },
    body: '{}'
  });
  assert.equal(r404.status, 404);
  assert.equal(r404.headers.get('access-control-allow-origin'), allowedOrigin);

  const r400 = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { Origin: allowedOrigin, 'Content-Type': 'application/json' },
    body: '{}'
  });
  assert.equal(r400.status, 400);
  assert.equal(r400.headers.get('access-control-allow-origin'), allowedOrigin);

  const r401 = await fetch(`${baseUrl}/api/auth/verify`, {
    headers: { Origin: allowedOrigin }
  });
  assert.equal(r401.status, 401);
  assert.equal(r401.headers.get('access-control-allow-origin'), allowedOrigin);
});
