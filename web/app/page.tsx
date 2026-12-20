import { Mug } from "@/components/Bits";
import { Start } from "@/components/Start";
import { AGENT } from "@/lib/cast";

const ALIBI = [
  "Says Nexus is clean. Bought none of it.",
  "Investigated the Ghost. Won’t say why.",
  "Quiet for three rounds.",
  "Blames Titan. Loudly.",
];

/** Where the eyes are in each portrait, from the top. */
const EYES = ["33%", "26%", "25%", "23%"];

const VIEWS = [
  ["Market prices and public claims", "Yes", "Yes", "Yes"],
  ["Your order", "Yes", "Blank", "Blank"],
  ["Your role and your tip", "Yes", "Blank", "Blank"],
  ["Who the Insider is", "Only if it’s you", "Blank", "Blank"],
  ["Everything, after the verdict", "Yes", "Yes", "Yes"],
];

export default function Home() {
  return (
    <main className="page">
      <div className="topbar">
        <span className="wordmark">The Insider</span>
        <span className="mute">Plays on Solana devnet with test SOL</span>
      </div>

      <section className="hero">
        <div>
          <h1>One of these four knows which company dies tonight.</h1>
          <p>
            Trade three stocks in secret for three rounds. Work out who is trading on inside
            information. If it’s you, get rich without getting caught.
          </p>
          <Start />
        </div>
        <div className="lineup">
          {AGENT.map((agent, i) => (
            <figure key={agent.name}>
              <Mug seat={i}>
                <span className="eyes" style={{ top: EYES[i] }} />
              </Mug>
              <figcaption>
                <strong>{agent.name}</strong>
                {ALIBI[i]}
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="split">
        <div>
          <h2>A game takes three minutes</h2>
          <p>
            Four seats, 1,000 credits each. The pot is split by net worth at the end, so a good
            trader can profit even from the wrong side of the vote.
          </p>
        </div>
        <ol className="steps">
          <li>
            <span>
              <strong>Get your tip</strong>
              The Insider learns which company will collapse. Everyone else learns one company that
              is clean.
            </span>
          </li>
          <li>
            <span>
              <strong>Trade in secret, talk in public</strong>
              Each round, buy, short or investigate someone. Nobody sees your order, only the price
              it moves. You may also make a claim. It doesn’t have to be true.
            </span>
          </li>
          <li>
            <span>
              <strong>Accuse</strong>
              The doomed stock goes to zero. If two players name the Insider, the Insider loses
              everything to them.
            </span>
          </li>
        </ol>
      </section>

      <section className="split">
        <div>
          <h2>The secrets are kept by a rollup, not by us</h2>
          <p>
            Hands live in a MagicBlock Private Ephemeral Rollup, running inside secure hardware.
            Each hand has exactly one reader. When the game ends, every order is published on Solana
            and the program itself pays out the pot.
          </p>
        </div>
        <table className="views">
          <thead>
            <tr>
              <th scope="col">Who can read it during a game</th>
              <th scope="col">You</th>
              <th scope="col">Other players</th>
              <th scope="col">Anyone else</th>
            </tr>
          </thead>
          <tbody>
            {VIEWS.map(([what, ...cells]) => (
              <tr key={what}>
                <th scope="row">{what}</th>
                {cells.map((cell, i) => (
                  <td key={i}>
                    {cell === "Blank" ? (
                      <span className="redact" style={{ minWidth: "5em" }}>
                        <span className="sr">Hidden</span>
                      </span>
                    ) : (
                      cell
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </main>
  );
}
