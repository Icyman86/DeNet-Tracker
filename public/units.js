export function formatUnits(raw, decimals, divisor = 1) {
  const precision = 18;
  const multiplier = 10n ** BigInt(precision);
  const scale = 10n ** BigInt(decimals) * BigInt(divisor);
  const rounded = (raw * multiplier + scale / 2n) / scale;
  if (raw > 0n && rounded === 0n) return '< 0,000000000000000001';
  const fraction = String(rounded % multiplier).padStart(precision, '0').replace(/0+$/, '');
  return (rounded / multiplier).toLocaleString('nl-NL') + (fraction ? ',' + fraction : '');
}
