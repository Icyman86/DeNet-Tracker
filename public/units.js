export function formatUnits(raw, decimals, divisor = 1) {
  const precision = 18;
  // Keep the entire ERC-20 amount exact until the single division for display.
  // The divisor is the number of days for an average, or one for a total.
  const multiplier = 10n ** BigInt(precision);
  const scale = 10n ** BigInt(decimals) * BigInt(divisor);
  const rounded = (raw * multiplier + scale / 2n) / scale;
  if (raw > 0n && rounded === 0n) return '< 0,000000000000000001';
  const fraction = String(rounded % multiplier).padStart(precision, '0').replace(/0+$/, '');
  return (rounded / multiplier).toLocaleString('nl-NL') + (fraction ? ',' + fraction : '');
}
