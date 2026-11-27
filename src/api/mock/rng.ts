/** Deterministic PRNG (Park–Miller) so Mock mode renders identically on every load. */
export class Rng {
  private s: number;
  constructor(seed: number) {
    this.s = seed % 2147483647 || 7;
  }
  next(): number {
    this.s = (this.s * 16807) % 2147483647;
    return (this.s - 1) / 2147483646;
  }
  int(a: number, b: number): number {
    return Math.floor(a + this.next() * (b - a + 1));
  }
  pick<T>(a: readonly T[]): T {
    return a[Math.floor(this.next() * a.length)];
  }
  uuid(): string {
    const h = () => Math.floor(this.next() * 16).toString(16);
    const s = (n: number) => Array.from({ length: n }, h).join('');
    return `${s(8)}-${s(4)}-4${s(3)}-${'89ab'[this.int(0, 3)]}${s(3)}-${s(12)}`;
  }
  hid(prefix: string, len = 8): string {
    const c = 'abcdefghjkmnpqrstuvwxyz23456789';
    let s = '';
    for (let i = 0; i < len; i++) s += c[Math.floor(this.next() * c.length)];
    return `${prefix}_${s}`;
  }
  series(k: number, base: number, drift: number, noise: number): number[] {
    let v = base;
    return Array.from({ length: k }, () => {
      v = Math.max(0, v + drift + (this.next() - 0.5) * noise);
      return Math.round(v);
    });
  }
}

/** Anchor for relative mock timestamps: real "now", rounded to the minute. */
export const MOCK_NOW = (() => {
  const d = new Date();
  d.setSeconds(0, 0);
  return d;
})();

export const ago = (mins: number) => new Date(MOCK_NOW.getTime() - mins * 60000).toISOString();
export const ahead = (mins: number) => new Date(MOCK_NOW.getTime() + mins * 60000).toISOString();
