export const inr = (n) => {
  if (n == null) return "₹0";
  const v = Math.round(n);
  return "₹" + v.toLocaleString("en-IN");
};

export const inrCompact = (n) => {
  if (n == null) return "₹0";
  if (n >= 10000000) return "₹" + (n / 10000000).toFixed(2) + "Cr";
  if (n >= 100000) return "₹" + (n / 100000).toFixed(2) + "L";
  if (n >= 1000) return "₹" + (n / 1000).toFixed(1) + "K";
  return "₹" + Math.round(n);
};

export const roasColor = (r) => {
  if (r > 3) return "var(--green-text)";
  if (r >= 1) return "var(--amber-text)";
  return "var(--red-text)";
};

export const pulseColor = (r) => {
  if (r > 3) return "var(--green-base)";
  if (r >= 1) return "var(--amber-base)";
  return "var(--red-base)";
};

export const timeAgo = (iso) => {
  const d = new Date(iso);
  const s = Math.floor((Date.now() - d.getTime()) / 1000);
  if (s < 60) return s + "s ago";
  if (s < 3600) return Math.floor(s / 60) + "m ago";
  if (s < 86400) return Math.floor(s / 3600) + "h ago";
  return Math.floor(s / 86400) + "d ago";
};

export const healthColor = (s) => {
  if (s >= 70) return "var(--green-base)";
  if (s >= 50) return "var(--amber-base)";
  return "var(--red-base)";
};
