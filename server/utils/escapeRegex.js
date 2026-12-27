export const escapeRegex = (value) => {
  if (typeof value !== 'string') return '';
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

export const sanitizeSearchQuery = (value, maxLength = 100) => {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
};
