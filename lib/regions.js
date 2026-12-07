// The three regions in the Wrapped. Frisco and Blacklands split from Legacy mid-year and took AOs with them; the F3 API
// now files those AOs' whole history under the new region. Their workouts before the split count as Legacy.
export const REGIONS = [
  { id: 48563, name: "F3 Legacy", split: null },
  { id: 52389, name: "F3 Frisco", split: "2026-05-22" },
  { id: 52081, name: "F3 Blacklands", split: "2026-04-05" },
];
const byId = new Map(REGIONS.map(r => [r.id, r]));
// region an event counts for
export function eventRegion(regionId, date) {
  const r = byId.get(Number(regionId));
  if (!r) return "F3 Legacy";
  return r.split && date < r.split ? "F3 Legacy" : r.name;
}
// region name for a profile homeRegionId, or undefined if it is none of the three
export const homeName = id => byId.get(Number(id))?.name;
