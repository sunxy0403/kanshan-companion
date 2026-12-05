export class IdleDirector {
  constructor(now = performance.now(), random = Math.random) {
    this.random = random;
    this.lastActivity = now;
    this.nextAt = now + this.delay(true);
    this.previous = null;
  }
  delay(first = false) { return (first ? 12000 : 18000) + this.random() * (first ? 6000 : 17000); }
  touch(now) { this.lastActivity = now; this.nextAt = now + this.delay(); }
  next(now, { enabled = true, busy = false, walking = false, energy = 80 } = {}) {
    if (!enabled || busy || walking) { this.nextAt = now + this.delay(); return null; }
    if (now < this.nextAt) return null;
    const pool = now - this.lastActivity > 90000 || energy < 30 ? ['look', 'sway', 'doze', 'stretch', 'nod', 'peek'] : ['look', 'stretch', 'sway', 'wave', 'nod', 'peek', 'hop', 'march'];
    const choices = pool.filter(name => name !== this.previous);
    const name = choices[Math.min(choices.length - 1, Math.floor(this.random() * choices.length))];
    this.previous = name; this.nextAt = now + this.delay();
    return name;
  }
}
