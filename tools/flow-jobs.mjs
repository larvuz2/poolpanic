// What wants a coach at this moment, one entry each, as a player sees it: the count tools/flow-report.mjs and flow-check.mjs measure a shift by.
// (The director's own is a number, twice a second inside the simulation: dist/flow.mjs `bodyJobs`.)
import { incidentCards } from "../dist/incident-cards.mjs";
import { CLOUDY } from "../dist/flow.mjs";

const CARD_OF = { monkeys: "monkey" };
// Everything open at this moment, one entry each: { kind, id? }. The stickers' own list (every incident, a rescue, a cleanup, a tummy, the
// water…) and what stands over the guests themselves: someone waiting to be sent, fins to fetch, sore eyes, a tip asked for.
export function openJobs(sim) {
  const jobs = [];
  if (!sim || sim.status !== "playing") return jobs;
  for (const c of incidentCards(sim)) jobs.push({ kind: c.id });
  // (what a system wants a coach for that has no sticker: wet spots, a monkey still on the deck, loungers adrift, a messy sunbed,
  // the runner and the asks; and cloudy water. Counted since 25 December 2026: the report called a deck full of wet spots empty.)
  for (const system of sim.systems) {
    if (!system.open) continue;
    const n = system.open(sim) - jobs.filter((j) => j.kind === (CARD_OF[system.key] || system.key)).length;
    for (let i = 0; i < n; i++) jobs.push({ kind: system.key });
  }
  if (sim.contamination > CLOUDY) jobs.push({ kind: "chlorine" });
  for (const p of sim.people) {
    if (p.status === "queue") {
      if (p.finsFirst && !p.hasFins) jobs.push({ kind: "fins", id: p.id });
      else if (!sim.venue.waves) jobs.push({ kind: "send", id: p.id });
    } else if (p.status === "swim" && p.ask) jobs.push({ kind: "tip", id: p.id });
    else if (p.status === "swim" && p.problem && p.problem !== "cramp")
      jobs.push({ kind: p.problem, id: p.id });
  }
  return jobs;
}
