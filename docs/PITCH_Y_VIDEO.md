# Pitch, video y entrega

Los textos en inglés son para copiar tal cual. Las indicaciones están en español.

## Una línea

> Among Us meets insider trading. Four traders, three companies, one collapse, and one of you already knows which.

## Links

- Juego: https://the-insider-orpin.vercel.app
- Código: https://github.com/Rom4n10/the-insider
- Programa: https://explorer.solana.com/address/GoreBXSJuncPDB27wweWTJUimTNBHnFEytnu383Rmcex?cluster=devnet

## Tráiler ya armado

Hay un tráiler de 2 minutos listo para subir, en la carpeta `video/` junto al repositorio (no está en git porque pesa). Usa partidas reales en devnet. La voz es sintética (en-US-ChristopherNeural), así que podés reemplazarla con la tuya usando la versión sin voz y el mismo guion. `video/GUIA.md` explica cada toma.

## Guion del video (80 segundos)

Grabá en 1366×768 o 1920×1080, con el zoom del navegador en 100 %. La voz dura unos 75 segundos a ritmo tranquilo.

| Tiempo | Pantalla | Voz |
|---|---|---|
| 0–8 | Portada. Pasá el mouse por los cuatro retratos: se corren las barras de los ojos | "Four traders. Three companies. One of them collapses tonight, and one of these four already knows which." |
| 8–16 | Clic en **Play against bots**. Se ve la lista de preparación | "This is The Insider: Among Us meets insider trading, on Solana. One click, no wallet. The table moves into a MagicBlock private rollup." |
| 16–25 | Ficha de tu rol. Leela un segundo y entrá al mercado | "I get a private tip. Nobody else at the table knows what it says." |
| 25–37 | **Clic en “Read their hand”** de un rival. Aparece “Rollup refused” | "Can I cheat? This really asks the rollup for another player's hand, with my key. Refused. Each hand has exactly one reader." |
| 37–50 | Investigá a alguien, hacé una declaración pública, **Seal order**. Mostrá los milisegundos abajo | "Every round I trade in secret and talk in public. I can lie. All they see is the price move. Each move lands in about a second, with no fees and no popups." |
| 50–57 | Corte a la ronda 3. Marcá “Net selling, … or more” | "The market is the evidence. Somebody is dumping Nexus. But who?" |
| 57–68 | Votá. Veredicto: la empresa cae a 0 y se abren todas las barras negras | "We vote. The company dies, and every sealed order opens." |
| 68–80 | Línea “Fair deal” y clic en **View on Explorer** del pago | "The program pays the pot on Solana, and my browser re-derives the deal to prove it was fair. The Insider. Trust no one." |

**Consejos**
- Jugá tres o cuatro partidas antes y grabá todas. Quedate con una donde atrapen al Insider, o mejor, una donde *vos* seas el Insider.
- Los milisegundos que digas tienen que ser los que se ven en tu grabación de devnet.
- Cambiá “Nexus” por la empresa que caiga en tu partida.
- La mesa tarda unos segundos en armarse: ahí podés acelerar el video.

## Texto para el formulario

> **The Insider** is a three-minute social deduction game where the market is the evidence. Four players trade three stocks in secret. One of them, the Insider, knows which company will collapse. Everyone can lie, and only prices are public. At the end they vote, the doomed stock goes to zero, and the pot is split by net worth.
>
> It cannot exist on a normal chain, because everyone could read the Insider's role. It runs in a MagicBlock **Private Ephemeral Rollup**: each hand is an account with exactly one permitted reader, while the program can still read all of them to clear the market and judge the vote. Roles come from MagicBlock **VRF** mixed with private randomness from each player, so not even the oracle knows the Insider. Session keys make play popup-free. The pot never leaves Solana and is paid out by the program from the committed result. Then every hand is published, and your browser re-derives the deal to prove it was fair.
>
> Playable solo against bots with no wallet, or with friends by link.

## Preguntas probables

**Why not commit and reveal?**
It hides a move, not a role. The program has to act on the secret (crash the right company, judge the right player) without publishing it. And a player who never reveals stalls the game.

**Why a rollup and not a server?**
A server means trusting us with the pot and the secrets. Here the rules are a Solana program, the pot sits in a program vault, and anyone can settle.

**Can the VRF oracle know who the Insider is?**
No. Its output is hashed with 32 bytes from each player, sent privately into the rollup before the request is made.

**What do you have to trust?**
The secure hardware that runs the rollup, and its operator. It is not zero knowledge. In solo games, the bots' keys are in your own browser.

**What happens if somebody leaves?**
Rounds have deadlines, and anyone seated can push the game on. Lo probamos: cerramos el navegador del host en la ronda dos y el otro jugador terminó y cobró.

**What is next?**
Ranked tables, tournaments, and player-run markets with more companies. Es un prototipo en devnet: para usar dinero real haría falta auditoría y revisión legal.

## Antes de enviar

- [x] Programa desplegado en devnet y web publicada
- [x] Repositorio público, sin la carpeta `keys/`
- [ ] Jugar una partida completa en la URL pública, desde otra computadora
- [ ] Video subido y visible sin iniciar sesión
- [ ] Formulario enviado antes del **martes 22 de diciembre, 07:00 (Argentina)**
