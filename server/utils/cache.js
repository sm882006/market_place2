import Redis from 'ioredis';

let client = null;
let loggedDisabled = false;

export const getRedisClient = () => client;

export const setRedisClientForTest = (mockClient) => {
  client = mockClient;
};

if (process.env.REDIS_URL) {
  client = new Redis(process.env.REDIS_URL, {
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
    connectTimeout: 2000,
    lazyConnect: false,
  });

  client.on('error', (err) => {
    console.warn('[Redis] error:', err.message);
  });
} else if (!loggedDisabled) {
  loggedDisabled = true;
}

export function buildListCacheKey(prefix, query = {}) {
  const params = new URLSearchParams();
  Object.keys(query)
    .sort()
    .forEach((key) => {
      const value = query[key];
      if (value !== undefined && value !== null && value !== '') {
        params.set(key, String(value));
      }
    });
  return `${prefix}${params.toString()}`;
}

export async function getCache(key) {
  if (!client) return null;
  try {
    const raw = await client.get(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function setCache(key, value, ttlSeconds = 60) {
  if (!client) return;
  try {
    await client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
  } catch {
    // Ignore cache write errors so the app keeps working
  }
}

export async function delCache(...keys) {
  if (!client || keys.length === 0) return;
  try {
    await client.del(...keys);
  } catch {
    // Ignore cache delete errors
  }
}

export async function delPrefix(prefix) {
  if (!client || !prefix) return;
  try {
    let cursor = '0';
    do {
      const [next, keys] = await client.scan(cursor, 'MATCH', `${prefix}*`, 'COUNT', 100);
      cursor = next;
      if (keys.length) {
        await client.del(...keys);
      }
    } while (cursor !== '0');
  } catch {
    // Ignore cache invalidation errors
  }
}
