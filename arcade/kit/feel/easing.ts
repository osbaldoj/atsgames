// ATS Feel • pure sampling lets the owning game clock pause or cancel a transition.
export function settle(progress: number, overshoot = 0) {
  const t = Math.max(0, Math.min(1, progress)) - 1;
  return 1 + (1 + overshoot) * t * t * t + overshoot * t * t;
}
