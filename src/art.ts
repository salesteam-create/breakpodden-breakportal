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

// Polished lobby props: satin violet metal with gold, ruby, emerald and sapphire accents.
import gChest from './assets/glam/chest.webp';
import gCoin from './assets/glam/coin.webp';
import gCards from './assets/glam/cards.webp';
import gDice from './assets/glam/dice.webp';
import gJersey from './assets/glam/jersey.webp';
import gWheel from './assets/glam/wheel.webp';
import gDuck from './assets/glam/duck.webp';
import gShield from './assets/glam/shield.webp';
import gTrophy from './assets/glam/trophy.webp';
export const GLAM = { chest: gChest, coin: gCoin, cards: gCards, dice: gDice, jersey: gJersey, wheel: gWheel, duck: gDuck, shield: gShield, trophy: gTrophy };
export type GlamName = keyof typeof GLAM;
