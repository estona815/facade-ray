"use strict";

const FacadeRay = (() => {
  const limits = {
    angle: [0, 85], distance: [0.5, 30], eye: [0.1, 5],
    paneBottom: [0, 25], paneTop: [0, 25],
    screenDistance: [0, 30], screenHeight: [0, 35]
  };
  const baseline = {
    angle: 25, distance: 8, eye: 1.5, paneBottom: 5, paneTop: 6,
    screenEnabled: false, screenDistance: 4, screenHeight: 3.5
  };
  const presets = [
    { ...baseline }, { ...baseline, angle: 30 }, { ...baseline, screenEnabled: true }
  ];
  const tolerance = 1e-10;

  function reachableAngles(angleBand, input) {
    if (!angleBand) return { visibleBand: null, visibilityCoverage: "none" };
    const [min, max] = angleBand;
    const fullBand = { min, max, minInclusive: true, maxInclusive: true };
    if (!input.screenEnabled) return { visibleBand: fullBand, visibilityCoverage: "all" };

    // At nonnegative elevations the outgoing ray is the lower leg at the screen.
    const separation = input.distance - input.screenDistance;
    const clearance = angle => input.eye + separation * Math.tan(angle * Math.PI / 180) - input.screenHeight;
    if (clearance(max) <= tolerance) return { visibleBand: null, visibilityCoverage: "none" };
    if (clearance(min) > tolerance) return { visibleBand: fullBand, visibilityCoverage: "all" };
    const cutoff = Math.atan2(input.screenHeight - input.eye, separation) * 180 / Math.PI;
    return {
      visibleBand: { min: Math.max(min, cutoff), max, minInclusive: false, maxInclusive: true },
      visibilityCoverage: "partial"
    };
  }

  function evaluate(input = {}) {
    const errors = {};
    if (typeof input.screenEnabled !== "boolean") errors.screenEnabled = "Choose whether to use a screen.";
    for (const [key, [low, high]] of Object.entries(limits)) {
      if (key.startsWith("screen") && !input.screenEnabled) continue;
      const value = input[key];
      if (!Number.isFinite(value) || value < low || value > high) {
        errors[key] = "Enter a value from " + low + " to " + high + ".";
      }
    }
    if (!errors.paneTop && !errors.paneBottom && input.paneTop <= input.paneBottom) {
      errors.paneTop = "The top must be above the base.";
    }
    if (input.screenEnabled && !errors.screenDistance && !errors.distance &&
        (input.screenDistance <= 0 || input.screenDistance >= input.distance)) {
      errors.screenDistance = "Place the screen strictly between the facade and the eye.";
    }
    if (Object.keys(errors).length) return { valid: false, status: "invalid", errors };

    const { angle, distance, eye, paneBottom, paneTop, screenEnabled, screenDistance, screenHeight } = input;
    const slope = Math.tan(angle * Math.PI / 180);
    const reflectionHeight = eye + distance * slope;
    const angleTo = height => Math.atan2(height - eye, distance) * 180 / Math.PI;
    const lower = Math.max(limits.angle[0], angleTo(paneBottom));
    const upper = Math.min(limits.angle[1], angleTo(paneTop));
    const angleBand = lower <= upper ? [lower, upper] : null;
    const paneHit = reflectionHeight >= paneBottom - tolerance && reflectionHeight <= paneTop + tolerance;
    const incomingHeight = screenEnabled ? reflectionHeight + screenDistance * slope : null;
    const outgoingHeight = screenEnabled ? reflectionHeight - screenDistance * slope : null;
    let status = "reaches_eye";
    if (!paneHit) status = "misses_glazing";
    else if (screenEnabled && screenHeight + tolerance >= incomingHeight) status = "blocked_incoming";
    else if (screenEnabled && screenHeight + tolerance >= outgoingHeight) status = "blocked_outgoing";

    return { valid: true, status, slope, reflectionHeight, paneHit, angleBand, incomingHeight, outgoingHeight,
      ...reachableAngles(angleBand, input) };
  }
  return { evaluate, limits, presets };
})();

if (typeof module !== "undefined" && module.exports) module.exports = FacadeRay;
if (typeof window !== "undefined") window.FacadeRay = FacadeRay;
