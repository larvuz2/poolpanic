// The warm light over a plant room's way, worked out from its plan: over the door at the top of the stairs, the dry floor, every
// spot on the way (the plinth's a little warmer) and the workbench's own lamp. A dressing may list its lights by hand instead.
export function wayLights(plan) {
  const dry = plan.dry;
  return [
    [1.6, 4.4, -7.0, 4.5, 0.9, 1.05, 1.25],
    [5.0, 3.6, (dry.maxZ + dry.minZ) / 2, 5.0, 1.05, 0.82, 0.55],
    ...plan.way.map((b) => {
      const x = (b.minX + b.maxX) / 2,
        z = (b.minZ + b.maxZ) / 2;
      return b.kind === "plinth"
        ? [x - 1.6, 3.4, z, 4.8, 1.25, 1.0, 0.75]
        : [x, 3.7, z, 5.0, 1.05, 0.83, 0.55];
    }),
    [plan.hammer.x - 0.25, 1.9, plan.hammer.z + 0.7, 2.4, 2.4, 1.5, 0.6],
  ];
}
