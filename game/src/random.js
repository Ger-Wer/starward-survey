// Starward Survey — deterministic seeded RNG (mulberry32).
// Single source of randomness for the whole game. Pass a seed to create
// an independent generator; the default seed is CONFIG.DEFAULT_SEED.

export function createRNG(seed = 7) {
  let state = seed >>> 0;
  return {
    // Returns a float in [0, 1)
    next() {
      state += 0x6D2B79F5;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    // Integer in [0, max)
    nextInt(max) {
      return Math.floor(this.next() * max);
    },
    // Float in [min, max)
    nextFloat(min, max) {
      return min + this.next() * (max - min);
    },
    // Boolean with probability p
    nextBool(p = 0.5) {
      return this.next() < p;
    },
    // Pick a random element from array
    pick(arr) {
      return arr[this.nextInt(arr.length)];
    },
    // Shuffle array in place (Fisher-Yates)
    shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = this.nextInt(i + 1);
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    },
    // Get/set raw state for serialization if needed
    getState() { return state; },
    setState(s) { state = s >>> 0; }
  };
}

// Global default RNG instance (used by world generation)
export const defaultRNG = createRNG(7);