// Integer paise -> readable INR string (e.g. 100000 -> "₹1,000", 33333 -> "₹333.33")
export function formatPaise(paise) {
  const value = Math.abs(paise) / 100;
  const formatted = value.toLocaleString("en-IN", {
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `₹${formatted}`;
}

// Rupee input string/number -> integer paise safely (avoids float bugs like 19.99 * 100 = 1998.9999)
export function rupeesToPaise(input) {
  const num = Number(input);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.round(num * 100);
}