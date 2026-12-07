const assert = require('assert');
const fs = require('fs');
const path = require('path');
const http = require('http');
const mongoose = require('mongoose');

const { createApp } = require('../index');
const connectDB = require('../config/db');
const User = require('../models/User');
const Task = require('../models/Task');
const { resolveSafeUploadPath } = require('../utils/fileCleanup');

const TEST_DB_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/pulseworks_ai_test';

function parseCookies(setCookieHeader = []) {
  const arr = Array.isArray(setCookieHeader) ? setCookieHeader : [setCookieHeader];
  const jar = {};
  for (const item of arr) {
    if (!item) continue;
    const [pair] = item.split(';');
    const idx = pair.indexOf('=');
    if (idx > 0) {
      const k = pair.slice(0, idx).trim();
      const v = pair.slice(idx + 1).trim();
      jar[k] = v;
    }
  }
  return jar;
}

async function apiRequest(baseUrl, method, urlPath, { body, cookie, headers = {} } = {}) {
  const reqHeaders = { ...headers };
  if (cookie) reqHeaders.Cookie = cookie;

  let payload = body;
  if (body && !(body instanceof FormData) && !Buffer.isBuffer(body)) {
    reqHeaders['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers: reqHeaders,
    body: payload,
  });

  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }

  return {
    status: res.status,
    headers: res.headers,
    setCookie: res.headers.getSetCookie ? res.headers.getSetCookie() : [],
    data: json,
  };
}

// Minimal valid 1x1 PNG buffer
const VALID_PNG = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex'
);

// Minimal valid JPEG header + EOI
const VALID_JPG = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x01, 0x00, 0x48,
  0x00, 0x48, 0x00, 0x00, 0xff, 0xd9,
]);

async function runTests() {
  let server;
  try {
    await connectDB(TEST_DB_URI);
    await User.deleteMany({});
    await Task.deleteMany({});

    const app = createApp();
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = server.address().port;
    const baseUrl = `http://127.0.0.1:${port}/api/v1`;

    console.log(`Running PulseWorks AI API tests against ${baseUrl} ...`);

    // 1. Health
    const health = await apiRequest(baseUrl, 'GET', '/health');
    assert.strictEqual(health.status, 200);
    assert.strictEqual(health.data.success, true);

    // 2. Signup Member A (attempting role: 'admin' must still assign 'member')
    const signupA = await apiRequest(baseUrl, 'POST', '/auth/signup', {
      body: {
        name: 'Alice Member',
        email: 'alice@pulseworks.test',
        password: 'Password123!',
        confirmPassword: 'Password123!',
        role: 'admin',
      },
    });
    assert.strictEqual(signupA.status, 201);
    assert.strictEqual(signupA.data.data.user.role, 'member');
    assert.strictEqual(signupA.data.data.user.password, undefined);
    const cookiesA = parseCookies(signupA.setCookie);
    assert.ok(cookiesA.pw_token, 'Expected HTTP-only pw_token cookie');
    let cookieA = `pw_token=${cookiesA.pw_token}`;

    // Duplicate email rejected
    const dupSignup = await apiRequest(baseUrl, 'POST', '/auth/signup', {
      body: {
        name: 'Alice Clone',
        email: 'alice@pulseworks.test',
        password: 'Password123!',
        confirmPassword: 'Password123!',
      },
    });
    assert.strictEqual(dupSignup.status, 400);

    // 3. Unauthenticated /auth/me rejected
    const unauthMe = await apiRequest(baseUrl, 'GET', '/auth/me');
    assert.strictEqual(unauthMe.status, 401);

    // Authenticated /auth/me succeeds
    const authMe = await apiRequest(baseUrl, 'GET', '/auth/me', { cookie: cookieA });
    assert.strictEqual(authMe.status, 200);
    assert.strictEqual(authMe.data.data.user.email, 'alice@pulseworks.test');

    // Logout & login
    const logoutRes = await apiRequest(baseUrl, 'POST', '/auth/logout', { cookie: cookieA });
    assert.strictEqual(logoutRes.status, 200);

    const badLogin = await apiRequest(baseUrl, 'POST', '/auth/login', {
      body: { email: 'alice@pulseworks.test', password: 'WrongPassword!' },
    });
    assert.strictEqual(badLogin.status, 401);

    const goodLogin = await apiRequest(baseUrl, 'POST', '/auth/login', {
      body: { email: 'alice@pulseworks.test', password: 'Password123!' },
    });
    assert.strictEqual(goodLogin.status, 200);
    cookieA = `pw_token=${parseCookies(goodLogin.setCookie).pw_token}`;

    // 4. Create task validation
    const shortTitle = await apiRequest(baseUrl, 'POST', '/tasks', {
      cookie: cookieA,
      body: { title: 'Hi' },
    });
    assert.strictEqual(shortTitle.status, 400);
    assert.strictEqual(shortTitle.data.message, 'Title must be 3-120 characters');

    const longTitle = await apiRequest(baseUrl, 'POST', '/tasks', {
      cookie: cookieA,
      body: { title: 'A'.repeat(121) },
    });
    assert.strictEqual(longTitle.status, 400);
    assert.strictEqual(longTitle.data.message, 'Title must be 3-120 characters');

    // 5. Create tasks
    const createRes = await apiRequest(baseUrl, 'POST', '/tasks', {
      cookie: cookieA,
      body: {
        title: 'Security Audit Milestone',
        description: 'Verify bcrypt hashing, JWT cookies, and upload MIME signature checks.',
        status: 'To do',
        priority: 'Urgent',
        dueDate: '2026-12-20',
      },
    });
    assert.strictEqual(createRes.status, 201);
    const taskId = createRes.data.data.task._id;

    // 6. Filter tasks
    const listFiltered = await apiRequest(
      baseUrl,
      'GET',
      '/tasks?status=To%20do&priority=Urgent&search=Security',
      { cookie: cookieA }
    );
    assert.strictEqual(listFiltered.status, 200);
    assert.strictEqual(listFiltered.data.data.tasks.length, 1);

    // 7. Update task & check activity feed
    const updateRes = await apiRequest(baseUrl, 'PATCH', `/tasks/${taskId}`, {
      cookie: cookieA,
      body: { status: 'Doing', priority: 'High' },
    });
    assert.strictEqual(updateRes.status, 200);
    assert.strictEqual(updateRes.data.data.task.status, 'Doing');
    assert.ok(updateRes.data.data.task.activity.length >= 3);

    // Invalid ObjectId -> 400
    const badIdRes = await apiRequest(baseUrl, 'GET', '/tasks/not-a-valid-id', { cookie: cookieA });
    assert.strictEqual(badIdRes.status, 400);

    // 8. Member B ownership isolation (403)
    const signupB = await apiRequest(baseUrl, 'POST', '/auth/signup', {
      body: {
        name: 'Bob Member',
        email: 'bob@pulseworks.test',
        password: 'Password123!',
        confirmPassword: 'Password123!',
      },
    });
    const cookieB = `pw_token=${parseCookies(signupB.setCookie).pw_token}`;

    const bobRead = await apiRequest(baseUrl, 'GET', `/tasks/${taskId}`, { cookie: cookieB });
    assert.strictEqual(bobRead.status, 403);
    const bobPatch = await apiRequest(baseUrl, 'PATCH', `/tasks/${taskId}`, {
      cookie: cookieB,
      body: { status: 'Done' },
    });
    assert.strictEqual(bobPatch.status, 403);
    const bobDelete = await apiRequest(baseUrl, 'DELETE', `/tasks/${taskId}`, { cookie: cookieB });
    assert.strictEqual(bobDelete.status, 403);

    // 9. Attachments: PNG, JPG, unsupported, oversized, delete cleanup
    const pngForm = new FormData();
    pngForm.append('file', new Blob([VALID_PNG], { type: 'image/png' }), 'diagram.png');
    const pngUpload = await apiRequest(baseUrl, 'POST', `/tasks/${taskId}/attachments`, {
      cookie: cookieA,
      body: pngForm,
    });
    assert.strictEqual(pngUpload.status, 201);
    const pngAtt = pngUpload.data.data.attachment;
    assert.ok(fs.existsSync(resolveSafeUploadPath(pngAtt.path)));

    const jpgForm = new FormData();
    jpgForm.append('file', new Blob([VALID_JPG], { type: 'image/jpeg' }), 'photo.jpg');
    const jpgUpload = await apiRequest(baseUrl, 'POST', `/tasks/${taskId}/attachments`, {
      cookie: cookieA,
      body: jpgForm,
    });
    assert.strictEqual(jpgUpload.status, 201);
    const jpgAtt = jpgUpload.data.data.attachment;
    assert.ok(fs.existsSync(resolveSafeUploadPath(jpgAtt.path)));

    // Unsupported format rejected
    const txtForm = new FormData();
    txtForm.append('file', new Blob(['hello'], { type: 'text/plain' }), 'notes.txt');
    const txtUpload = await apiRequest(baseUrl, 'POST', `/tasks/${taskId}/attachments`, {
      cookie: cookieA,
      body: txtForm,
    });
    assert.strictEqual(txtUpload.status, 400);

    // Spoofed PNG (wrong magic bytes) rejected
    const spoofForm = new FormData();
    spoofForm.append('file', new Blob(['not a png'], { type: 'image/png' }), 'fake.png');
    const spoofUpload = await apiRequest(baseUrl, 'POST', `/tasks/${taskId}/attachments`, {
      cookie: cookieA,
      body: spoofForm,
    });
    assert.strictEqual(spoofUpload.status, 400);

    // Oversized (> 5 MB) rejected
    const bigBuf = Buffer.concat([VALID_PNG, Buffer.alloc(5 * 1024 * 1024 + 100)]);
    const bigForm = new FormData();
    bigForm.append('file', new Blob([bigBuf], { type: 'image/png' }), 'huge.png');
    const bigUpload = await apiRequest(baseUrl, 'POST', `/tasks/${taskId}/attachments`, {
      cookie: cookieA,
      body: bigForm,
    });
    assert.strictEqual(bigUpload.status, 400);

    // Remove PNG attachment & verify physical file deleted
    const delPng = await apiRequest(
      baseUrl,
      'DELETE',
      `/tasks/${taskId}/attachments/${pngAtt._id}`,
      { cookie: cookieA }
    );
    assert.strictEqual(delPng.status, 200);
    assert.strictEqual(fs.existsSync(resolveSafeUploadPath(pngAtt.path)), false);

    // 10. AI Summary (fallback mode verified)
    const aiSummary = await apiRequest(baseUrl, 'POST', `/tasks/${taskId}/ai/summary`, {
      cookie: cookieA,
    });
    assert.strictEqual(aiSummary.status, 200);
    assert.strictEqual(aiSummary.data.data.mode, 'fallback');
    assert.strictEqual(aiSummary.data.data.isFallback, true);
    assert.ok(aiSummary.data.data.summary.includes('Security Audit Milestone'));

    // 11. Ask Your Documents (upload MD doc, query with citations, query unrelated)
    const docForm = new FormData();
    docForm.append(
      'file',
      new Blob(
        [
          '# Architecture Spec\n\nPulseWorks AI stores passwords using bcrypt with 12 salt rounds and uses HTTP-only cookies named pw_token for authentication.',
        ],
        { type: 'text/markdown' }
      ),
      'architecture-spec.md'
    );
    const docUpload = await apiRequest(baseUrl, 'POST', `/tasks/${taskId}/documents`, {
      cookie: cookieA,
      body: docForm,
    });
    assert.strictEqual(docUpload.status, 201);
    const uploadedDoc = docUpload.data.data.task.documents[0];

    const askHit = await apiRequest(baseUrl, 'POST', `/tasks/${taskId}/ai/ask`, {
      cookie: cookieA,
      body: { question: 'How does PulseWorks AI hash passwords?' },
    });
    assert.strictEqual(askHit.status, 200);
    assert.ok(askHit.data.data.citations.some((c) => c.sourceName === 'architecture-spec.md'));

    const askMiss = await apiRequest(baseUrl, 'POST', `/tasks/${taskId}/ai/ask`, {
      cookie: cookieA,
      body: { question: 'What is the quarterly revenue of Mars colony?' },
    });
    assert.strictEqual(askMiss.status, 200);
    assert.strictEqual(askMiss.data.data.citations.length, 0);

    // 12. Analytics
    const analyticsRes = await apiRequest(baseUrl, 'GET', '/tasks/analytics', { cookie: cookieA });
    assert.strictEqual(analyticsRes.status, 200);
    assert.strictEqual(analyticsRes.data.data.summary.totalTasks, 1);
    assert.strictEqual(analyticsRes.data.data.summary.inProgressTasks, 1);
    assert.strictEqual(analyticsRes.data.data.summary.highPriorityTasks, 1);

    // 13. Settings: update name + reject self role escalation + password change
    const roleEscalation = await apiRequest(baseUrl, 'PATCH', '/auth/me', {
      cookie: cookieA,
      body: { name: 'Alice Admin?', role: 'admin' },
    });
    assert.strictEqual(roleEscalation.status, 403);

    const profileUpdate = await apiRequest(baseUrl, 'PATCH', '/auth/me', {
      cookie: cookieA,
      body: { name: 'Alice Updated' },
    });
    assert.strictEqual(profileUpdate.status, 200);
    assert.strictEqual(profileUpdate.data.data.user.name, 'Alice Updated');

    const pwChange = await apiRequest(baseUrl, 'PATCH', '/auth/password', {
      cookie: cookieA,
      body: {
        currentPassword: 'Password123!',
        newPassword: 'NewPassword456!',
        confirmPassword: 'NewPassword456!',
      },
    });
    assert.strictEqual(pwChange.status, 200);

    // 14. Admin RBAC: Member gets 403, Admin gets 200
    const memberAdminRes = await apiRequest(baseUrl, 'GET', '/admin/users', { cookie: cookieA });
    assert.strictEqual(memberAdminRes.status, 403);

    const adminUser = await User.create({
      name: 'Super Admin',
      email: 'admin@pulseworks.test',
      password: 'AdminPassword123!',
      role: 'admin',
    });
    const adminLogin = await apiRequest(baseUrl, 'POST', '/auth/login', {
      body: { email: 'admin@pulseworks.test', password: 'AdminPassword123!' },
    });
    assert.strictEqual(adminLogin.status, 200);
    const adminCookie = `pw_token=${parseCookies(adminLogin.setCookie).pw_token}`;

    const adminList = await apiRequest(baseUrl, 'GET', '/admin/users?page=1&limit=10&search=alice', {
      cookie: adminCookie,
    });
    assert.strictEqual(adminList.status, 200);
    assert.strictEqual(adminList.data.data.users.length, 1);

    const adminDetail = await apiRequest(
      baseUrl,
      'GET',
      `/admin/users/${adminList.data.data.users[0]._id}`,
      { cookie: adminCookie }
    );
    assert.strictEqual(adminDetail.status, 200);
    assert.strictEqual(adminDetail.data.data.taskStats.total, 1);

    // 15. Delete task -> cleans up remaining JPG attachment and MD document on disk
    const delTask = await apiRequest(baseUrl, 'DELETE', `/tasks/${taskId}`, { cookie: cookieA });
    assert.strictEqual(delTask.status, 200);
    assert.strictEqual(fs.existsSync(resolveSafeUploadPath(jpgAtt.path)), false);
    assert.strictEqual(fs.existsSync(resolveSafeUploadPath(uploadedDoc.path)), false);

    console.log('ALL 15 END-TO-END API & SECURITY TEST SUITES PASSED!');
  } finally {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (mongoose.connection.readyState === 1) {
      await User.deleteMany({});
      await Task.deleteMany({});
      await mongoose.disconnect();
    }
  }
}

runTests().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
