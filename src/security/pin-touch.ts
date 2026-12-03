export type KeyRect = { x: number; y: number; width: number; height: number };

// The key a touch at (x, y) landed on, in the keypad's own coordinates: the key it's inside or, within
// `slack` of a key (the gap between two), the nearest one. Nothing elsewhere.
export function keyAt(rects: Record<string, KeyRect>, x: number, y: number, slack: number): string | null {
  let best: string | null = null;
  let nearest = Infinity;
  for (const [key, r] of Object.entries(rects)) {
    if (x < r.x - slack || x > r.x + r.width + slack || y < r.y - slack || y > r.y + r.height + slack) continue;
    const distance = Math.hypot(x - (r.x + r.width / 2), y - (r.y + r.height / 2));
    if (distance < nearest) {
      nearest = distance;
      best = key;
    }
  }
  return best;
}
