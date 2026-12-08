// Phosphor icon set, addressed by short names so screens never import icons directly.

import {
  ArrowCounterClockwise, ArrowDown, ArrowLeft, ArrowRight, ArrowSquareOut, Aperture, CalendarBlank, ClockCounterClockwise, Bell, Bird, Broadcast, Cards,
  CaretDown, CaretRight, Check, ClipboardText, Clock, Crown, DiceFive, DownloadSimple, Eye, FileText, Fire,
  FlagCheckered, GearSix, Hash, House, Lightning, List, ListBullets, LockSimple, LockSimpleOpen, MagicWand,
  MagnifyingGlass, Moon, Package, Play, Plus, Rows, Scissors, SealCheck, ShieldCheck, ShoppingCartSimple, Shuffle,
  SidebarSimple, SpeakerHigh, SpeakerSlash, Sparkle, SquaresFour, Storefront, Sun, Ticket, Trash, Trophy, UploadSimple, UsersThree, Warning, X,
  type Icon as PhosphorIcon, type IconWeight,
} from '@phosphor-icons/react';

const ICONS = {
  sound: SpeakerHigh, mute: SpeakerSlash,
  home: House, dice: DiceFive, ticket: Ticket, wheel: Aperture, duck: Bird, list: ListBullets, shield: ShieldCheck,
  lock: LockSimple, unlock: LockSimpleOpen, sparkle: Sparkle, shuffle: Shuffle, flag: FlagCheckered,
  popout: ArrowSquareOut, search: MagnifyingGlass, bell: Bell, sun: Sun, moon: Moon, reset: ArrowCounterClockwise,
  menu: List, close: X, x: X, arrow: ArrowRight, back: ArrowLeft, chevron: CaretRight, caret: CaretDown, check: Check,
  download: DownloadSimple, upload: UploadSimple, cart: ShoppingCartSimple, users: UsersThree, grid: SquaresFour,
  rows: Rows, clock: Clock, box: Package, trophy: Trophy, scissors: Scissors, plus: Plus, trash: Trash,
  paste: ClipboardText, live: Broadcast, bolt: Lightning, eye: Eye, file: FileText, ai: MagicWand, cards: Cards,
  seal: SealCheck, gear: GearSix, down: ArrowDown, fire: Fire, crown: Crown, hash: Hash, store: Storefront,
  play: Play, sidebar: SidebarSimple, alert: Warning, calendar: CalendarBlank, history: ClockCounterClockwise,
} satisfies Record<string, PhosphorIcon>;

export type IconName = keyof typeof ICONS;

export default function Icon({ name, size = 18, weight = 'light', className }: { name: IconName; size?: number; weight?: IconWeight; className?: string }) {
  const C = ICONS[name] ?? Sparkle;
  return <C size={size} weight={weight} className={className} aria-hidden="true" focusable="false" />;
}
