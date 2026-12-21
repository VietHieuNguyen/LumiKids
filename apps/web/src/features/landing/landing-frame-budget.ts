/** Judge only active, post-warmup frames. Bound each stall to avoid counting a single pause as a window. */
export class LandingFrameBudget {
  private elapsed = 0;
  private frames = 0;
  private slowWindows = 0;

  reset() {
    this.elapsed = this.frames = 0;
    this.slowWindows = 0;
  }

  observe(deltaMs: number): "reduce" | "static" | null {
    this.elapsed += Math.max(0, Math.min(deltaMs, 200));
    this.frames++;
    if (this.elapsed < 1000) return null;

    const below20Fps = this.elapsed > 50 * this.frames;
    this.elapsed = this.frames = 0;
    this.slowWindows = below20Fps ? this.slowWindows + 1 : 0;
    // Give the lighter scene three full windows to recover after reducing quality.
    if (this.slowWindows >= 4) return "static";
    return this.slowWindows === 1 ? "reduce" : null;
  }
}
