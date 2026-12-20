export type Operation =
  | { kind: "investigate"; target?: string }
  | { kind: "infiltrate"; target: string }
  | { kind: "manipulate"; corporation: string; delta: number }
  | { kind: "protect"; target: string }
  | { kind: "sabotage"; target: string };

export const CORPORATIONS = [
  { id: "nexus", name: "NEXUS SYSTEMS", domain: "AI & Surveillance", marketValue: 100, stability: 100 },
  { id: "obsidian", name: "OBSIDIAN CAPITAL", domain: "Finance & Digital Assets", marketValue: 100, stability: 100 },
  { id: "titan", name: "TITAN DEFENSE", domain: "Security & Defense Tech", marketValue: 100, stability: 100 },
] as const;
