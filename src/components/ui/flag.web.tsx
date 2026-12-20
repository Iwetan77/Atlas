// A country's flag on the website: an image from /flags (country-flag-icons, MIT), since Windows
// browsers have no flag emoji. Each loads only when it scrolls near view. `round` crops it to a
// circle `size` across.
export function Flag({ code, size = 20, round = false }: { code: string; size?: number; round?: boolean }) {
  if (round) {
    return <img src={`/flags/${code}.svg`} alt="" aria-hidden loading="lazy" decoding="async" width={size} height={size}
      style={{ display: 'block', flexShrink: 0, borderRadius: '50%', objectFit: 'cover' }} />;
  }
  const width = Math.round(size * 1.3);
  return <img src={`/flags/${code}.svg`} alt="" aria-hidden loading="lazy" decoding="async" width={width} height={Math.round(width * 2 / 3)}
    style={{ display: 'block', flexShrink: 0, borderRadius: 3, objectFit: 'cover', boxShadow: '0 0 0 1px rgba(255,255,255,0.08)' }} />;
}
