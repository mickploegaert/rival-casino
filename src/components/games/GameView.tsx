'use client';
import Dice from './Dice';
import Limbo from './Limbo';
import Crash from './Crash';
import Mines from './Mines';
import Towers from './Towers';
import Plinko from './Plinko';
import Duel from './Duel';
import Blackjack from './Blackjack';
import BullRun from './BullRun';

const VIEWS: Record<string, () => React.JSX.Element> = {
  dice: Dice, limbo: Limbo, crash: Crash, mines: Mines, towers: Towers, plinko: Plinko, duel: Duel, blackjack: Blackjack, bullrun: BullRun,
};

export function GameView({ slug }: { slug: string }) {
  const View = VIEWS[slug];
  return <View />;
}
