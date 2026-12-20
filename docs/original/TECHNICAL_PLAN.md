# TECHNICAL DEVELOPMENT PLAN
## THE INSIDER

## 1. Objetivo técnico
Construir una demo web multijugador de 4–6 participantes que complete una partida de tres rondas y demuestre una integración real y verificable con Solana + MagicBlock Ephemeral Rollups. Primero se valida el juego localmente; después se conecta infraestructura on-chain.

## 2. Stack propuesto
- **Frontend:** Next.js, TypeScript, Tailwind CSS.
- **Wallet:** Solana Wallet Adapter.
- **Programa on-chain:** Anchor / Rust.
- **Red:** Solana Devnet.
- **Ejecución rápida:** MagicBlock Ephemeral Rollups.
- **SDK:** MagicBlock TypeScript SDK (usar la versión y ejemplos vigentes de la documentación oficial).
- **Realtime:** WebSocket/subscriptions del proveedor; servicio de lobby mínimo si es necesario.
- **Testing:** Vitest/Jest para lógica TypeScript; pruebas Anchor para programa y flujos de commit/reveal.

Confirmar nombres de paquetes, APIs y pasos de delegación contra la documentación vigente antes de copiar código: https://docs.magicblock.gg/

## 3. Arquitectura lógica
```text
Next.js Client
  ├── Lobby / Match UI
  ├── Private briefing UI
  ├── Game rules (client helpers only)
  └── Wallet Adapter
        │
        ▼
Solana / Anchor Program
  ├── Match creation and membership
  ├── Round phase transitions
  ├── Commit / reveal validation
  └── Settlement / durable result
        │
        ▼
MagicBlock Ephemeral Rollup
  ├── Delegated match state
  ├── Fast game-state updates
  └── Realtime subscriptions
        │
        ▼
Solana base layer
  └── Final result / persistent ownership / settlement
```

## 4. Separación de estado
### Estado público
- ID de partida, jugadores y fase.
- Ronda actual y temporizadores/fases.
- Hashes de commit.
- Valores de mercado ficticios y estabilidad.
- Operaciones reveladas y resultado público.
- Puntuaciones públicas al final.

### Estado privado
- Facción, rol, misión e inteligencia individual.
- Acciones no reveladas.
- Pistas destinadas a un jugador.

No escribir datos privados en cuentas públicas esperando que un hash los vuelva secretos. El commit/reveal oculta el contenido de la acción hasta reveal, pero el contenido pasa a ser público cuando se revela. Para secretos persistentes, usar un mecanismo privado real o mantenerlos off-chain con controles de acceso; describir claramente el modelo de confianza.

## 5. Modelo de datos orientativo
```ts
type Faction = "corporate_security" | "mole_network";
type Role = "ghost" | "analyst" | "architect" | "executive";
type Operation =
  | { kind: "investigate"; target?: string }
  | { kind: "infiltrate"; target: string }
  | { kind: "manipulate"; corporation: string; delta: number }
  | { kind: "protect"; target: string }
  | { kind: "sabotage"; target: string };

type MatchPhase =
  | "lobby" | "briefing" | "commit"
  | "reveal" | "resolution" | "intelligence" | "verdict";

interface CorporationState {
  id: string;
  marketValue: number;
  stability: number;
}

interface PublicPlayerState {
  player: string;
  hasCommitted: boolean;
  hasRevealed: boolean;
  publicScore: number;
}

interface MatchState {
  id: string;
  phase: MatchPhase;
  round: number;
  corporations: CorporationState[];
  players: PublicPlayerState[];
}
```

## 6. Commit/reveal — requisitos
- Usar serialización canónica y versionada de la acción.
- Incluir nonce aleatorio criptográficamente seguro.
- Vincular el hash a `matchId`, `round`, `player` y `action`, para impedir reutilización entre partidas/rondas.
- Cerrar commits antes de aceptar reveals.
- Rechazar reveal si no existe commit, si el hash no coincide o si la acción viola reglas.
- Definir qué pasa con jugadores que no revelan: penalización o acción nula.
- Impedir doble commit/reveal.
- Probar casos límite y ataques de replay.

Formato conceptual:
`hash = SHA256(version || matchId || round || player || canonicalAction || nonce)`

Confirmar el algoritmo y las primitivas disponibles en el entorno on-chain elegido antes de implementarlo.

## 7. Integración MagicBlock
1. Crear y probar el programa Anchor en Devnet.
2. Seguir la guía oficial vigente para configurar el entorno y el Ephemeral Rollup.
3. Definir qué cuentas de estado se delegan y qué instrucciones pueden ejecutarse en el rollup.
4. Implementar la transición entre estado delegado y settlement/sincronización en Solana según el flujo oficial.
5. Suscribirse a actualizaciones para refrescar Boardroom y Market.
6. Guardar evidencia de transacciones y logs para la demo.

No asumir que cualquier cuenta o instrucción se puede delegar sin cambios. La integración debe validarse con un flujo mínimo independiente antes de incorporarla a toda la partida.

## 8. VRF / eventos
P1: integrar MagicBlock VRF para elegir un evento BLACK SWAN. La lógica debe consumir un resultado verificable y mapearlo a un evento de un conjunto permitido. No usar `Math.random()` para afirmar aleatoriedad verificable. Si VRF no está listo, marcar los eventos de demo como simulados.

## 9. Estructura sugerida
```text
the-insider/
├── app/
│   ├── page.tsx
│   ├── lobby/
│   ├── match/
│   ├── briefing/
│   ├── operations/
│   ├── boardroom/
│   ├── market/
│   └── verdict/
├── components/
│   ├── layout/
│   ├── lobby/
│   ├── agents/
│   ├── operations/
│   └── market/
├── src/
│   ├── game/
│   └── lib/
├── programs/
│   └── the_insider/
├── tests/
├── public/
│   └── images/
└── docs/
```

## 10. Fases de desarrollo
### Fase 1 — Base del juego
- Crear Next.js + TypeScript + Tailwind.
- Implementar layout Serious Cyberpunk.
- Construir lobby local y estado de partida en memoria.
- Crear flujo de tres rondas simulado.

### Fase 2 — Reglas y multiplayer
- Implementar asignación de facción, rol y misión.
- Implementar operaciones y resolución determinista.
- Implementar mercado ficticio y puntuación.
- Añadir lobby realtime y vistas privadas por jugador.

### Fase 3 — Solana y MagicBlock
- Crear programa Anchor y cuentas de partida.
- Probar instrucciones básicas en Devnet.
- Integrar Ephemeral Rollup y delegación de estado.
- Conectar subscriptions y demostrar actualización de estado.

### Fase 4 — Seguridad del flujo
- Añadir commit/reveal.
- Tests de hash, nonce, replay y ventanas de fase.
- Gestionar desconexiones y jugadores que no revelan.

### Fase 5 — Pulido y submission
- Añadir evento BLACK SWAN si VRF está disponible.
- Mejorar UI, feedback y animaciones discretas.
- Preparar guion de demo, transacciones y documentación de integración.
- Probar una partida completa de principio a fin.

## 11. Riesgos y mitigaciones
| Riesgo | Mitigación |
|---|---|
| Integración MagicBlock lleva más tiempo | Probar un estado mínimo delegado antes de construir todo el juego. |
| Información privada expuesta on-chain | No almacenar secretos en cuentas públicas; separar estado público/privado. |
| Desconexión de jugadores | Definir timeout, acción nula y reconexión. |
| Reglas demasiado complejas | Limitar a 4 roles, 4 operaciones y 3 corporaciones. |
| Demo inestable | Mantener un modo local reproducible y una demo Devnet verificable. |

## 12. Guion de demo
1. Mostrar lobby con cuatro jugadores.
2. Mostrar briefing diferente en cada sesión.
3. Mostrar las tres corporaciones y el mercado inicial.
4. Seleccionar operaciones secretas y registrar commits.
5. Mostrar que no se pueden modificar después del commit.
6. Revelar y validar acciones.
7. Mostrar cambios de mercado y estado en tiempo real.
8. Mostrar evidencia de ejecución en Ephemeral Rollup.
9. Completar tres rondas y mostrar facción ganadora + MASTERmind.

## 13. Referencias oficiales
- MagicBlock Docs: https://docs.magicblock.gg/
- Builder portal: https://build.magicblock.app/builders?utm_source=luma
- Hackathon submission portal: https://build.magicblock.app/?stage=submit

Verificar las fechas, requisitos y endpoints en los portales oficiales antes de entregar.
