import test from 'node:test';
import assert from 'node:assert/strict';
import { escapeRegex, sanitizeSearchQuery } from '../server/utils/escapeRegex.js';
import {
  signupSchema,
  loginSchema,
  productCreateSchema,
  rentalCreateSchema,
  reviewCreateSchema,
  reportCreateSchema,
  lostFoundCreateSchema,
} from '../server/middleware/validate.js';

test('escapeRegex escapes regex metacharacters', () => {
  assert.equal(escapeRegex('.*'), '\\.\\*');
  assert.equal(escapeRegex('(a+)+$'), '\\(a\\+\\)\\+\\$');
  assert.equal(escapeRegex('[test]?^{}|\\'), '\\[test\\]\\?\\^\\{\\}\\|\\\\');
  assert.equal(escapeRegex(null), '');
  assert.equal(escapeRegex(123), '');
});

test('sanitizeSearchQuery trims and caps length at 100 chars', () => {
  assert.equal(sanitizeSearchQuery('  laptop  '), 'laptop');
  assert.equal(sanitizeSearchQuery('x'.repeat(250)).length, 100);
  assert.equal(sanitizeSearchQuery('x'.repeat(250), 20).length, 20);
  assert.equal(sanitizeSearchQuery(undefined), '');
});

test('signupSchema enforces username format and 8-char password', () => {
  const ok = signupSchema.safeParse({
    username: 'student_01',
    email: 'student01@pict.edu',
    password: 'StrongPassword123',
  });
  assert.equal(ok.success, true);

  assert.equal(signupSchema.safeParse({ username: 'ab', email: 'a@pict.edu', password: 'StrongPassword123' }).success, false);
  assert.equal(signupSchema.safeParse({ username: 'bad name!', email: 'a@pict.edu', password: 'StrongPassword123' }).success, false);
  assert.equal(signupSchema.safeParse({ username: 'valid_user', email: 'not-an-email', password: 'StrongPassword123' }).success, false);
  assert.equal(signupSchema.safeParse({ username: 'valid_user', email: 'a@pict.edu', password: 'short' }).success, false);
});

test('loginSchema requires identifier/username/email and password', () => {
  assert.equal(loginSchema.safeParse({ identifier: 'u1', password: 'pw' }).success, true);
  assert.equal(loginSchema.safeParse({ email: 'u1@pict.edu', password: 'pw' }).success, true);
  assert.equal(loginSchema.safeParse({ password: 'pw' }).success, false);
  assert.equal(loginSchema.safeParse({ identifier: 'u1', password: '' }).success, false);
});

test('productCreateSchema and rentalCreateSchema reject negative prices', () => {
  assert.equal(
    productCreateSchema.safeParse({ name: 'Book', price: -10, category: 'Books', contact: '999' }).success,
    false
  );
  assert.equal(
    productCreateSchema.safeParse({ name: 'Book', price: 250, category: 'Books', contact: '999' }).success,
    true
  );
  assert.equal(
    rentalCreateSchema.safeParse({ name: 'Cam', category: 'Tech', rentPerDay: 100, deposit: -5, contact: '999' }).success,
    false
  );
  assert.equal(
    rentalCreateSchema.safeParse({ name: 'Cam', category: 'Tech', rentPerDay: 100, deposit: 500, contact: '999' }).success,
    true
  );
});

test('reviewCreateSchema enforces integer rating 1-5', () => {
  assert.equal(reviewCreateSchema.safeParse({ orderId: '1', rating: 5 }).success, true);
  assert.equal(reviewCreateSchema.safeParse({ orderId: '1', rating: 0 }).success, false);
  assert.equal(reviewCreateSchema.safeParse({ orderId: '1', rating: 6 }).success, false);
  assert.equal(reviewCreateSchema.safeParse({ orderId: '1', rating: 3.5 }).success, false);
});

test('reportCreateSchema and lostFoundCreateSchema validate required fields', () => {
  assert.equal(reportCreateSchema.safeParse({ targetType: 'product', targetId: '1', reason: 'spam' }).success, true);
  assert.equal(reportCreateSchema.safeParse({ targetType: 'product', targetId: '1' }).success, false);
  assert.equal(
    lostFoundCreateSchema.safeParse({ title: 'Keys', type: 'lost', category: 'Other', location: 'Quad', contact: '999' }).success,
    true
  );
  assert.equal(
    lostFoundCreateSchema.safeParse({ type: 'lost', category: 'Other', location: 'Quad', contact: '999' }).success,
    false
  );
});
