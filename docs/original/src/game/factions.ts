export type FactionId = "corporate_security" | "mole_network";

export const FACTIONS = {
  corporate_security: {
    name: "Corporate Security",
    objective: "Proteger la estabilidad corporativa e identificar infiltrados.",
  },
  mole_network: {
    name: "The Mole Network",
    objective: "Desestabilizar corporaciones y extraer información estratégica.",
  },
} as const;
