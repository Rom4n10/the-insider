// Esqueleto conceptual. La implementación final debe compartir una
// serialización canónica entre cliente y programa on-chain.
export interface CommitPayload {
  version: number;
  matchId: string;
  round: number;
  player: string;
  canonicalAction: string;
  nonce: string;
}

// En navegador, generar nonce con crypto.getRandomValues.
// No reemplazar por Math.random(). La función hash concreta debe coincidir
// con la primitiva implementada/verificada en el programa Anchor.
export function describeCommitFormat(payload: CommitPayload): string {
  return [
    payload.version,
    payload.matchId,
    payload.round,
    payload.player,
    payload.canonicalAction,
    payload.nonce,
  ].join("||");
}
