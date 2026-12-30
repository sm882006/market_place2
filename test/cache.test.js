import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildListCacheKey,
  getCache,
  setCache,
  delPrefix,
  setRedisClientForTest,
} from '../server/utils/cache.js';

test('cache is a safe no-op when REDIS_URL is unset', async () => {
  setRedisClientForTest(null);
  assert.equal(await getCache('products:list:page=1'), null);
  await assert.doesNotReject(() => setCache('products:list:page=1', { items: [] }, 60));
  await assert.doesNotReject(() => delPrefix('products:list:'));
});

test('cache treats Redis errors as misses and never throws', async () => {
  setRedisClientForTest({
    get: async () => { throw new Error('ECONNREFUSED'); },
    set: async () => { throw new Error('ECONNREFUSED'); },
    scan: async () => { throw new Error('ECONNREFUSED'); },
    del: async () => { throw new Error('ECONNREFUSED'); },
  });
  assert.equal(await getCache('products:list:page=1'), null);
  await assert.doesNotReject(() => setCache('products:list:page=1', { items: [] }, 60));
  await assert.doesNotReject(() => delPrefix('products:list:'));
  setRedisClientForTest(null);
});

test('buildListCacheKey normalizes query parameter order', () => {
  const k1 = buildListCacheKey('products:list:', { page: 2, category: 'Books', limit: 20 });
  const k2 = buildListCacheKey('products:list:', { limit: 20, page: 2, category: 'Books' });
  assert.equal(k1, k2);
  assert.equal(k1, 'products:list:category=Books&limit=20&page=2');
});

test('delPrefix scans and deletes matching keys without using KEYS', async () => {
  const deleted = [];
  let scanCalls = 0;
  setRedisClientForTest({
    scan: async (cursor, _matchFlag, _pattern, _countFlag, _count) => {
      scanCalls++;
      if (cursor === '0') return ['1', ['products:list:page=1', 'products:list:page=2']];
      return ['0', ['products:list:category=Books']];
    },
    del: async (...keys) => {
      deleted.push(...keys);
      return keys.length;
    },
  });

  await delPrefix('products:list:');
  assert.equal(scanCalls, 2);
  assert.deepEqual(deleted, [
    'products:list:page=1',
    'products:list:page=2',
    'products:list:category=Books',
  ]);
  setRedisClientForTest(null);
});
