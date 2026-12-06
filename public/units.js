export function formatUnits(raw, decimals, divisor = 1, precision = 18) {
  const multiplier = 10n ** BigInt(precision);
  const scale = 10n ** BigInt(decimals) * BigInt(divisor);
  const absolute = raw < 0n ? -raw : raw;
  const rounded = (absolute * multiplier + scale / 2n) / scale;
  const sign = raw < 0n ? '−' : '';
  if (absolute > 0n && rounded === 0n) return (sign ? '> −' : '< ') + '0,' + '1'.padStart(precision, '0');
  const fraction = String(rounded % multiplier).padStart(precision, '0').replace(/0+$/, '');
  return sign + (rounded / multiplier).toLocaleString('nl-NL') + (fraction ? ',' + fraction : '');
}

export const usdPerTby = 170n;
const bytesPerMiB = 1048576n;
const tbYear = 1000000000000n * 365n * 86400n;

export function expectedTbyRaw(provedMiB, seconds, decimals) {
  return provedMiB * bytesPerMiB * BigInt(seconds) * 10n ** BigInt(decimals) / tbYear;
}
