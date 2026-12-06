/* Stable stream derivation v1: project/instance hash and xorshift32. */
const UINT32_RANGE = 0x100000000;

export function createRandom(projectSeed, nodeId, moduleSeed = 1) {
  let salt = Math.imul(0x811c9dc5 ^ (projectSeed >>> 0), 0x01000193);
  for (let i = 0; i < nodeId.length; i++) {
    salt = Math.imul(salt ^ nodeId.charCodeAt(i), 0x01000193);
  }
  let current = moduleSeed;
  let state = 0;

  function reset(seed = current) {
    current = seed;
    let mixed = Math.imul(salt ^ (seed >>> 0), 0x85ebca6b);
    mixed = Math.imul(mixed ^ (mixed >>> 16), 0xc2b2ae35);
    state = (mixed ^ (mixed >>> 13)) || 0x6d2b79f5;
  }

  function next() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / UINT32_RANGE;
  }

  reset();
  return {next, reset};
}
