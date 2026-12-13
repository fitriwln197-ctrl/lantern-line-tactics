// Juice: particles, floating damage numbers, slash arcs, projectiles, shake.
export const fx = {
  particles: [],
  popups: [],
  slashes: [],
  projectiles: [],
  shake: 0,
};

export function burst(x, y, color, count, speed) {
  for (let i = 0; i < (count || 18); i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (speed || 190) * (0.35 + Math.random() * 0.85);
    fx.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 70,
      life: 0, ttl: 0.45 + Math.random() * 0.5,
      size: 2.5 + Math.random() * 4.5, color,
    });
  }
}

export function popup(x, y, text, color, big) {
  fx.popups.push({ x, y, text, color: color || '#ffffff', big: !!big, life: 0, ttl: big ? 1.5 : 1.1 });
}

export function slash(x, y, angle, color) {
  fx.slashes.push({ x, y, angle, color: color || '#ffffff', life: 0, ttl: 0.32 });
}

export function projectile(x1, y1, x2, y2, kind, onHit) {
  fx.projectiles.push({ x1, y1, x2, y2, kind, t: 0, dur: 0.34, onHit });
}

export function addShake(amount) {
  fx.shake = Math.min(16, fx.shake + amount);
}

export function clearFx() {
  fx.particles.length = 0;
  fx.popups.length = 0;
  fx.slashes.length = 0;
  fx.projectiles.length = 0;
  fx.shake = 0;
}

export function updateFx(dt) {
  for (const p of fx.particles) {
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 420 * dt;
    p.vx *= 0.94;
  }
  fx.particles = fx.particles.filter((p) => p.life < p.ttl);
  for (const p of fx.popups) { p.life += dt; p.y -= 46 * dt; }
  fx.popups = fx.popups.filter((p) => p.life < p.ttl);
  for (const s of fx.slashes) s.life += dt;
  fx.slashes = fx.slashes.filter((s) => s.life < s.ttl);
  const landed = [];
  for (const pr of fx.projectiles) {
    pr.t += dt / pr.dur;
    if (pr.t >= 1) landed.push(pr);
  }
  fx.projectiles = fx.projectiles.filter((pr) => pr.t < 1);
  for (const pr of landed) if (pr.onHit) pr.onHit();
  fx.shake = Math.max(0, fx.shake - dt * 42);
}
