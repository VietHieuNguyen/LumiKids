/** Judge only active, post-warmup frames. Bound each stall to avoid counting a single pause as a window. */
export class LandingFrameBudget {
  private elapsed = 0;
  private frames = 0;
  private slow = false;

  reset() {
    this.elapsed = this.frames = 0;
    this.slow = false;
  }

  observe(deltaMs: number): "reduce" | "static" | null {
    this.elapsed += Math.max(0, Math.min(deltaMs, 200));
    this.frames++;
    if (this.elapsed < 1000) return null;

    const below20Fps = this.elapsed > 50 * this.frames;
    const repeated = below20Fps && this.slow;
    this.slow = below20Fps;
    this.elapsed = this.frames = 0;
    if (repeated) return "static";
    return below20Fps ? "reduce" : null;
  }
}
