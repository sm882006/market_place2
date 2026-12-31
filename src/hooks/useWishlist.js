import { useState, useCallback, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';

const WISHLIST_KEY = 'campusmart-wishlist';

const readWishlist = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(WISHLIST_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const writeWishlist = (items) => {
  try {
    localStorage.setItem(WISHLIST_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
};

export function useWishlist() {
  const { token } = useAuth();
  const [wishlist, setWishlist] = useState(() => (token ? [] : readWishlist()));

  // Load per-user wishlist from MongoDB when logged in; fall back to localStorage for guests
  useEffect(() => {
    if (!token) {
      setWishlist(readWishlist());
      return;
    }

    const controller = new AbortController();
    (async () => {
      try {
        const res = await fetch('/api/wishlist', {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (res.ok) {
          const items = await res.json();
          setWishlist(Array.isArray(items) ? items.map((i) => i.itemId) : []);
        }
      } catch (err) {
        if (err.name !== 'AbortError') {
          console.error('[useWishlist] Failed to load wishlist:', err);
        }
      }
    })();

    return () => controller.abort();
  }, [token]);

  const toggleWishlist = useCallback(
    async (itemId, itemType = 'product') => {
      if (!itemId) return;

      if (!token) {
        setWishlist((prev) => {
          const updated = prev.includes(itemId)
            ? prev.filter((id) => id !== itemId)
            : [...prev, itemId];
          writeWishlist(updated);
          return updated;
        });
        return;
      }

      // Optimistic update for logged-in user
      setWishlist((prev) =>
        prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId]
      );

      try {
        const res = await fetch('/api/wishlist/toggle', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ itemId, itemType }),
        });
        if (!res.ok) {
          // Revert on failure
          setWishlist((prev) =>
            prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId]
          );
        }
      } catch (err) {
        console.error('[useWishlist] Toggle failed:', err);
        setWishlist((prev) =>
          prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId]
        );
      }
    },
    [token]
  );

  const removeFromWishlist = useCallback(
    async (itemId) => {
      if (!itemId) return;

      if (!token) {
        setWishlist((prev) => {
          const updated = prev.filter((id) => id !== itemId);
          writeWishlist(updated);
          return updated;
        });
        return;
      }

      setWishlist((prev) => prev.filter((id) => id !== itemId));

      try {
        await fetch(`/api/wishlist/${encodeURIComponent(itemId)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch (err) {
        console.error('[useWishlist] Delete failed:', err);
      }
    },
    [token]
  );

  const isWishlisted = useCallback((itemId) => wishlist.includes(itemId), [wishlist]);

  return { wishlist, setWishlist, toggleWishlist, removeFromWishlist, isWishlisted };
}
