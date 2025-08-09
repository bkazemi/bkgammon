declare global {
  interface Math {
    clamp(val: number, min: number, max: number): number;
  }
}

Math.clamp = (val, min, max) => Math.max(min, Math.min(max, val));

export function terminate(cb?: () => void): void {
  if (cb) cb();
  setTimeout(function() { process.exit() }, 100);
}
