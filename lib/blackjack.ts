/** Cards are 0-51: rank = card % 13 (0 is an ace), suit = floor(card / 13). */
export type Hand = {
  deck: number[]; player: number[]; dealer: number[]; stake: number;
  phase: "playing" | "done"; result?: "blackjack" | "win" | "push" | "lose"; pays: number;
};
export type HandView = Omit<Hand, "deck"> & { hidden: boolean; canDouble: boolean };

export function total(cards: number[]) {
  let sum = 0, aces = 0;
  for (const c of cards) {
    const rank = c % 13;
    sum += rank === 0 ? 11 : Math.min(10, rank + 1);
    if (rank === 0) aces++;
  }
  while (sum > 21 && aces--) sum -= 10;
  return sum;
}
const natural = (c: number[]) => c.length === 2 && total(c) === 21;

/** `pick(n)` must return a fair random integer from 0 to n-1. */
export function shuffle(pick: (n: number) => number) {
  const deck = Array.from({ length: 52 }, (_, i) => i);
  for (let i = 51; i > 0; i--) {
    const j = pick(i + 1);
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function finish(h: Hand): Hand {
  const you = total(h.player);
  if (you <= 21 && !natural(h.player)) while (total(h.dealer) < 17) h.dealer.push(h.deck.pop()!);
  const dealer = total(h.dealer);
  const [a, b] = [natural(h.player), natural(h.dealer)];
  h.result = you > 21 ? "lose" : a && b ? "push" : a ? "blackjack" : b ? "lose"
    : dealer > 21 || you > dealer ? "win" : you === dealer ? "push" : "lose";
  h.pays = h.result === "blackjack" ? Math.floor(h.stake * 2.5)
    : h.result === "win" ? h.stake * 2 : h.result === "push" ? h.stake : 0;
  h.phase = "done";
  return h;
}

export function deal(deck: number[], stake: number): Hand {
  const d = [...deck];
  const h: Hand = { player: [d.pop()!, d.pop()!], dealer: [d.pop()!, d.pop()!], deck: d, stake, phase: "playing", pays: 0 };
  return natural(h.player) || natural(h.dealer) ? finish(h) : h;
}

export function play(hand: Hand, move: "hit" | "stand" | "double"): Hand {
  const h: Hand = structuredClone(hand);
  if (h.phase !== "playing") return h;
  if (move === "stand") return finish(h);
  if (move === "double") h.stake *= 2;
  h.player.push(h.deck.pop()!);
  return move === "double" || total(h.player) >= 21 ? finish(h) : h;
}

/** What the player may see: never the deck, and only one dealer card until the end. */
export function view(h: Hand): HandView {
  const { deck: _deck, ...rest } = h;
  const hidden = h.phase === "playing";
  return { ...rest, dealer: hidden ? h.dealer.slice(0, 1) : h.dealer, hidden, canDouble: hidden && h.player.length === 2 };
}
