// Seeded RNG so staged screenshots and play-tests are reproducible.
let seed = 7;
export function reseed(value) {
  seed = (Math.floor(Math.abs(value || 7)) % 2147483646) + 1;
}
export function nextRandom() {
  seed = (seed * 48271) % 2147483647;
  return (seed - 1) / 2147483646;
}
export function chance(percent) {
  return nextRandom() * 100 < percent;
}
export function pick(list) {
  return list[Math.floor(nextRandom() * list.length)];
}
