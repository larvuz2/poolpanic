// The plant room as drawn: what the engine (leak-art.mjs) and every room's dressing (leak-rooms/) measure from.
import { SHELL } from "../leak-plan.mjs";

// A band beyond the plan's walls (`ROOM`, where the coach can go) on the far side, the right and the left past the stairs, full of
// machinery; the left wall at the stairs stays the plan's (the door is in it).
export const VIS = { minX: -1, maxX: SHELL.farX, minZ: SHELL.leftZ, maxZ: SHELL.rightZ },
  STEP_X = SHELL.stairX;
export const BENCH_TOP = 0.78; // (the workbench model's table, in front of its pegboard)
export const SUNK = -0.34; // the floor under the flood (it comes up to 0 as the water drains: the coach stands on 0)
export const WATER_Y = 0.065;
// The bulb of the workbench's lamp (the dressing's `lamps` draws the arm: from the bench's own corner).
export const benchBulb = (bench) => [bench.minX + 0.11, BENCH_TOP + 0.53, bench.maxZ - 0.53];
// Where the red beacon stands, on its bracket beside the leaking tank.
export const beaconAt = (tank) => [tank.minX - 0.4, 3.2, tank.minZ - 0.25];
