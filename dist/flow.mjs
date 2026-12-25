// The flow of a shift (25 December 2026, the creator: "there's always something to do… you're never finished until the time runs out…
// but it's doable"): what needs a coach right now, counted the way a player sees it.
import { incidentCards } from "./incident-cards.mjs";

// Everything open at this moment, one entry each: { kind, id? }. The stickers' own list (every incident, a rescue, a cleanup, a tummy, the
// water…) and what stands over the guests themselves: someone waiting to be sent, fins to fetch, sore eyes, a tip asked for.
export function openJobs(sim) {
  const jobs = [];
  if (!sim || sim.status !== "playing") return jobs;
  for (const c of incidentCards(sim)) jobs.push({ kind: c.id });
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
