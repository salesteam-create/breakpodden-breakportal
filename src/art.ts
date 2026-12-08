// 3D game icons (generated with Higgsfield, no text in the images) and the
// colour of the stage each one sits on.
import dice from './assets/tiles/dice.webp';
import wheel from './assets/tiles/wheel.webp';
import duck from './assets/tiles/duck.webp';
import jersey from './assets/tiles/jersey.webp';
import cards from './assets/tiles/cards.webp';
import shield from './assets/tiles/shield.webp';
import cardback from './assets/art/cardback.webp';
import trophy from './assets/art/trophy.webp';
import coin from './assets/art/coin.webp';
import chest from './assets/art/chest.webp';

export const ART = { dice, wheel, duck, jersey, cards, shield };
export type ArtName = keyof typeof ART;
export type Tone = 'violet' | 'lime' | 'orange' | 'blue' | 'pink' | 'gold';

// Props for wins and prizes.
export const PROPS = { cardback, trophy, coin, chest };
