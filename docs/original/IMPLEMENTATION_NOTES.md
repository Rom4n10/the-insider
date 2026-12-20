# Implementation notes

## Primera entrega funcional
Antes de conectar blockchain, construir una partida local con cuatro perfiles de prueba. La prioridad es demostrar que el juego es divertido, entendible y termina correctamente.

## Contratos entre módulos
- `game/roles.ts`: definiciones de roles.
- `game/factions.ts`: objetivos de facción.
- `game/operations.ts`: tipos de operaciones y corporaciones.
- `lib/commit-reveal.ts`: formato conceptual del compromiso.

Mantener las reglas puras y testeables fuera de React. El frontend presenta el estado; no debe ser la autoridad final para validar acciones o puntajes.

## Reglas que deben definirse antes de programar resolución
1. Coste de cada operación.
2. Límites de modificación del mercado.
3. Cómo se resuelven acciones simultáneas.
4. Cómo interactúan protect y sabotage.
5. Penalización por no revelar.
6. Fórmula exacta de victoria de facción y MASTERmind.

## Recursos técnicos
- MagicBlock docs: https://docs.magicblock.gg/
- Builder portal: https://build.magicblock.app/builders?utm_source=luma
- Submission portal: https://build.magicblock.app/?stage=submit
