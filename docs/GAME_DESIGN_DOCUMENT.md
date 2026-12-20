# GAME DESIGN DOCUMENT
## THE INSIDER — CORPORATE ESPIONAGE

**Tagline:** *Trust no one. Control everything.*  
**Género:** Multiplayer Social Deduction / Strategy / Entertainment Finance  
**Estética:** Serious Cyberpunk  
**Plataforma objetivo:** Web, Solana  
**Formato MVP:** 4–6 jugadores, 3 rondas, sesiones cortas

## 1. Visión del producto
THE INSIDER es un juego multijugador de espionaje corporativo donde los participantes son agentes que operan dentro de una red de megacorporaciones. Cada jugador recibe una facción, un rol, una misión individual y datos que los demás no conocen. Durante la partida, los agentes investigan, negocian, manipulan activos ficticios y ejecutan operaciones encubiertas.

La tensión surge de combinar objetivos colectivos de facción con objetivos personales secretos. Los jugadores deben decidir cuándo cooperar, cuándo mentir y cuándo arriesgarse a revelar información.

## 2. Fantasía y pilares
- **Decepción:** la información es asimétrica; nadie sabe todo.
- **Información oculta:** misiones, roles y pistas individuales.
- **Operaciones estratégicas:** cada decisión puede afectar el tablero.
- **Deducción social:** observar patrones y detectar infiltrados.
- **Entertainment Finance:** un mercado ficticio que reacciona a las operaciones.
- **Propiedad verificable:** Solana registra resultados/activos persistentes cuando corresponda.

## 3. Universo narrativo
Año 2089. Los gobiernos han perdido gran parte de su poder frente a cinco megacorporaciones que controlan infraestructura, información, seguridad y recursos. BLACK VEIL es una red clandestina de agentes que intenta alterar el equilibrio de poder.

### Corporaciones del MVP
| Corporación | Dominio | Identidad |
|---|---|---|
| NEXUS SYSTEMS | IA y vigilancia | Anticipa decisiones humanas mediante redes predictivas. |
| OBSIDIAN CAPITAL | Finanzas y activos digitales | Controla liquidez, deuda y mercados automatizados. |
| TITAN DEFENSE | Seguridad y tecnología militar | Protege infraestructura y vende estabilidad. |

Genesis Biotech y Echo Media quedan reservadas para futuras versiones.

## 4. Facciones
### Corporate Security
Objetivo colectivo: proteger la estabilidad corporativa, identificar infiltrados y evitar que el sistema colapse.

### The Mole Network
Objetivo colectivo: sabotear operaciones, desestabilizar corporaciones y extraer información estratégica.

La asignación de facción debe ser secreta y equilibrada. Para el MVP, el servidor/autoridad de partida asigna las facciones al iniciar el match.

## 5. Roles
Cada rol tiene una habilidad especial utilizable **una vez por partida**.

| Rol | Especialidad | Habilidad orientativa |
|---|---|---|
| THE GHOST | Infiltración | Puede ocultar o alterar una señal asociada a una operación propia. |
| THE ANALYST | Investigación | Recibe una pista adicional sobre un jugador, una corporación o una acción pasada. |
| THE ARCHITECT | Manipulación | Modifica el impacto de mercado de una operación, dentro de límites. |
| THE EXECUTIVE | Influencia | Obtiene un beneficio adicional al ejecutar una operación corporativa válida. |

Las habilidades finales deben tener reglas cuantificables, límites claros y tests. Evitar habilidades que permitan revelar secretos arbitrariamente.

## 6. Bucle principal
1. **BRIEFING:** asignar facción, rol, misión individual e inteligencia privada.
2. **OPERATIONS:** cada jugador selecciona una operación secreta.
3. **COMMIT:** cada jugador registra un hash de su acción y un nonce.
4. **REVEAL:** una vez cerrado el periodo de commit, cada jugador revela la acción y el nonce.
5. **RESOLUTION:** validar compromisos, resolver acciones y actualizar el mercado.
6. **INTELLIGENCE:** distribuir pistas/eventos para la siguiente ronda.
7. **VERDICT:** después de la tercera ronda, calcular resultado de facción y puntuación individual.

## 7. Operaciones
Cada jugador realiza como máximo una operación por ronda.

- **INVESTIGATE:** obtener una pista basada en reglas.
- **INFILTRATE:** extraer información confidencial o conseguir puntos de misión.
- **MANIPULATE:** alterar el valor/estabilidad de una corporación ficticia.
- **PROTECT / SABOTAGE:** proteger una operación o perjudicar una operación rival, según facción y condiciones.

Las acciones deben validar objetivos, costes, límites por ronda y compatibilidad con habilidades. El resultado debe ser determinista una vez conocidas todas las acciones válidas y el evento de ronda.

## 8. Sistema de mercado y economía
La economía es **completamente ficticia** y sirve para puntuación y estrategia; no representa inversiones reales ni permite apuestas.

Variables recomendadas:
- `credits`: presupuesto virtual del jugador.
- `influence`: influencia acumulada.
- `corporateStability`: estabilidad de cada corporación.
- `marketValue`: índice interno de cada corporación.
- `individualScore`: puntuación personal.
- `factionScore`: puntuación colectiva.

El valor de mercado debe cambiar por reglas de juego acotadas, no por cotizaciones reales. Establecer límites mínimos/máximos y registrar el motivo de cada cambio en el historial de la ronda.

## 9. Protocolo de movimiento secreto: COMMIT / REVEAL
Durante commit, el cliente calcula un hash a partir de una serialización canónica de la acción y un nonce aleatorio suficientemente largo. Se registra el hash, no la acción en claro. Cuando el periodo termina, el jugador revela acción y nonce. El programa vuelve a calcular el hash y valida que coincida.

**Propiedades:** impide cambiar la acción después del commit y dificulta copiar acciones antes de revelar.  
**No proporciona:** cifrado de datos, anonimato de wallet, ni confidencialidad de la misión. No colocar información secreta en cuentas públicas. La inteligencia privada debe entregarse mediante un canal privado apropiado o mantenerse fuera de cadena con controles de acceso. Evaluar Private Ephemeral Rollups como evolución, no como promesa del MVP.

## 10. Eventos BLACK SWAN
Eventos aleatorios verificables pueden añadir cambios globales a una ronda:
- **Corporate Leak:** se filtra información sobre una corporación.
- **Market Crash:** cae temporalmente el índice de una corporación.
- **Hostile Acquisition:** cambia el objetivo estratégico de una corporación.
- **Security Breach:** una operación queda expuesta o requiere protección.
- **Insider Revelation:** aparece una pista pública sobre una posible infiltración.

La selección aleatoria verificable con MagicBlock VRF es una mejora prevista. Si VRF no llega a estar integrado, usar un evento fijo o una selección simulada claramente identificada en la demo.

## 11. Victoria y puntuación
El sistema es híbrido:
1. Se determina qué facción cumplió mejor su objetivo colectivo al final de tres rondas.
2. La facción ganadora obtiene la victoria de partida.
3. Entre los miembros de la facción ganadora, quien tenga más puntos individuales recibe el título **MASTERmind**.

La fórmula de puntuación debe quedar explícita antes de implementar. Ejemplo de componentes: objetivos cumplidos, operaciones exitosas, influencia, pistas correctas y penalizaciones por acciones fallidas. Los valores concretos deben balancearse mediante playtests.

## 12. Pantallas MVP
- **Landing:** identidad visual, explicación breve y conexión de wallet opcional.
- **Lobby:** crear/unirse a partida, jugadores conectados y estado de sala.
- **Briefing:** mostrar datos privados del jugador.
- **Operations:** elegir y comprometer una acción.
- **Boardroom:** estado público de partida y corporaciones.
- **Market:** evolución de los índices ficticios e historial.
- **Verdict:** resultado de facción, MASTERmind y resumen de partida.

## 13. Dirección artística
Serious Cyberpunk: interfaces sobrias, alto contraste, fondos azul-negro, acentos magenta/rojo y cian, tipografía técnica legible, mapas corporativos, paneles de inteligencia y retratos de agentes. Evitar estética meme/cartoon. Priorizar legibilidad y claridad de estado por encima de efectos visuales.

## 14. Fuera del MVP
- Chat de voz.
- Cinco corporaciones y decenas de personajes.
- Precios reales o integración con mercados externos.
- Apuestas o dinero real.
- Mundo 3D explorable.
- Marketplace NFT complejo.
- Private Ephemeral Rollups si comprometen el plazo de entrega.

## 15. Criterios de aceptación
- Una partida completa de al menos 4 jugadores.
- Cada jugador recibe facción/rol/misión y datos privados diferentes cuando corresponda.
- Una acción por jugador y por ronda.
- Commit y reveal validados.
- Operaciones resueltas de forma consistente.
- Mercado ficticio actualizado y con historial.
- Estado de partida ejecutándose en MagicBlock Ephemeral Rollup para la demo final.
- Tres rondas completadas y veredicto calculado.
