// Names and looks of the corporations and the four seats.
export const CORP = [
  { name: "Nexus", full: "Nexus Systems", logo: "/corps/nexus.svg", color: "#38bdf8" },
  { name: "Obsidian", full: "Obsidian Capital", logo: "/corps/obsidian.svg", color: "#a78bfa" },
  { name: "Titan", full: "Titan Defense", logo: "/corps/titan.svg", color: "#cbd5e1" },
];

export const AGENT = [
  { name: "Ghost", photo: "/agents/ghost.webp" },
  { name: "Analyst", photo: "/agents/analyst.webp" },
  { name: "Architect", photo: "/agents/architect.webp" },
  { name: "Executive", photo: "/agents/executive.webp" },
];

export const sol = (lamports: number) =>
  (lamports / 1e9).toLocaleString("en-US", { maximumFractionDigits: 5 });

export function claimText(claim: number): string {
  if (claim === 0) return "Said nothing";
  return claim <= 3 ? `“${CORP[claim - 1].name} is clean”` : `“${CORP[claim - 4].name} is rotten”`;
}

export function orderText([kind, target, size]: readonly number[]): string {
  if (kind === 1) return `Bought ${size} ${CORP[target].name}`;
  if (kind === 2) return `Shorted ${size} ${CORP[target].name}`;
  if (kind === 3) return `Investigated ${AGENT[target].name}`;
  return "Passed";
}
