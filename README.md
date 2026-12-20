# THE INSIDER — Corporate Espionage
**Game Design Document + Technical Development Plan**  
Versión: 1.0 — MVP de hackathon  
Tagline: *Trust no one. Control everything.*

## Qué contiene
- `docs/GAME_DESIGN_DOCUMENT.md`: visión, universo, reglas, roles, operaciones, economía y condiciones de victoria.
- `docs/TECHNICAL_PLAN.md`: arquitectura, stack, modelo de estado, integración con Solana/MagicBlock y riesgos.
- `docs/BUILD_CHECKLIST.md`: tareas ordenadas, prioridades y criterios de aceptación.
- `assets/concept-art/`: dirección visual y referencia conceptual.
- `src/`: esqueletos iniciales de tipos y lógica de juego para orientar la implementación.
- `programs/the_insider/`: ubicación prevista del programa Anchor.

## Resumen del MVP
Juego de deducción social y estrategia para **4–6 jugadores**, en **3 rondas**. Los jugadores reciben facción, rol, misión individual e inteligencia privada. Cada ronda eligen una operación secreta, registran un compromiso criptográfico y luego revelan su acción. La resolución modifica el estado de las corporaciones ficticias y el mercado interno del juego.

**Facciones:** Corporate Security y The Mole Network.  
**Corporaciones MVP:** NEXUS SYSTEMS, OBSIDIAN CAPITAL y TITAN DEFENSE.  
**Roles MVP:** THE GHOST, THE ANALYST, THE ARCHITECT y THE EXECUTIVE.

## Importante: alcance honesto
Este paquete es documentación y scaffold inicial, **no** una implementación ya desplegada. La integración con MagicBlock, el programa Anchor, el commit/reveal on-chain y VRF deben construirse y probarse. No se debe afirmar que la privacidad está garantizada por el commit/reveal: el hash oculta la acción hasta la revelación, pero no cifra datos públicos ni protege por sí solo la inteligencia privada.

## Inicio recomendado
1. Crear el frontend Next.js + TypeScript.
2. Implementar primero una partida local/simulada completa.
3. Añadir lobby y sincronización multiplayer.
4. Integrar Anchor + Solana Devnet.
5. Delegar el estado de partida a MagicBlock Ephemeral Rollups.
6. Implementar commit/reveal, pruebas y demo.
