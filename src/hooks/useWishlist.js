import { useState, useCallback } from 'react';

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
  const [wishlist, setWishlist] = useState(readWishlist);

  const toggleWishlist = useCallback((itemId) => {
    setWishlist((prev) => {
      const updated = prev.includes(itemId)
        ? prev.filter((id) => id !== itemId)
        : [...prev, itemId];
      writeWishlist(updated);
      return updated;
    });
  }, []);

  const removeFromWishlist = useCallback((itemId) => {
    setWishlist((prev) => {
      const updated = prev.filter((id) => id !== itemId);
      writeWishlist(updated);
      return updated;
    });
  }, []);

  const isWishlisted = useCallback((itemId) => wishlist.includes(itemId), [wishlist]);

  return { wishlist, setWishlist, toggleWishlist, removeFromWishlist, isWishlisted };
}
