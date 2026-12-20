export type Faction = "corporate_security" | "mole_network";
export type RoleId = "ghost" | "analyst" | "architect" | "executive";

export interface RoleDefinition {
  id: RoleId;
  name: string;
  specialty: string;
  ability: string;
  usesPerMatch: 1;
}

export const ROLES: RoleDefinition[] = [
  { id: "ghost", name: "THE GHOST", specialty: "Infiltration", ability: "Oculta o altera una señal de una operación propia.", usesPerMatch: 1 },
  { id: "analyst", name: "THE ANALYST", specialty: "Investigation", ability: "Obtiene una pista adicional bajo reglas definidas.", usesPerMatch: 1 },
  { id: "architect", name: "THE ARCHITECT", specialty: "Manipulation", ability: "Modifica dentro de límites el impacto de mercado.", usesPerMatch: 1 },
  { id: "executive", name: "THE EXECUTIVE", specialty: "Influence", ability: "Obtiene un beneficio adicional en una operación corporativa válida.", usesPerMatch: 1 },
];
