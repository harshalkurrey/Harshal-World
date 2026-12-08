export const ACHIEVEMENTS_LIST = [
  { id: 'arcade_rookie', name: 'Arcade Rookie', desc: 'Play 10 total games.', icon: '🕹️' },
  { id: 'combo_king', name: 'Combo King', desc: 'Reach a 15x combo in any game.', icon: '💥' },
  { id: 'space_commander', name: 'Space Commander', desc: 'Score over 500 points in Space Shooter.', icon: '🚀' },
  { id: 'legendary_gamer', name: 'Legendary Gamer', desc: 'Reach the "LEGEND" rank via XP.', icon: '🏆' },
];

export const QUOTES = [
  'Every pixel tells a story...',
  'Loading your gaming destiny...',
  'Calibrating fun levels...',
  'Charging the turbo engines...',
  'Summoning high scores...',
  'Warming up the joystick...',
  'The moles are hiding...',
  'Asteroids incoming...',
  'Ready player one?',
];

export const LEVELS_XP = [
  { name: 'ROOKIE', min: 0, max: 500 },
  { name: 'PLAYER', min: 500, max: 2000 },
  { name: 'PRO', min: 2000, max: 5000 },
  { name: 'LEGEND', min: 5000, max: Infinity },
];

export const EXPERIENCE_LEVELS = [
  {
    id: 'beginner',
    icon: '🌱',
    name: 'BEGINNER',
    desc: 'Show me the controls. Easy mode with tutorials.',
  },
  {
    id: 'intermediate',
    icon: '⚡',
    name: 'INTERMEDIATE',
    desc: 'I know games. Normal challenge awaits.',
  },
  {
    id: 'pro',
    icon: '💀',
    name: 'PRO',
    desc: 'No tutorials. Max speed. Bring it on.',
  },
];

export const AVATAR_STYLES = [
  'adventurer',
  'adventurer-neutral',
  'avataaars',
  'big-ears',
  'big-ears-neutral',
  'bottts',
  'croodles',
  'fun-emoji',
  'icons',
  'identicon',
  'initials',
  'lorelei',
  'micah',
  'miniavs',
  'notionists',
  'open-peeps',
  'personas',
  'pixel-art',
  'shapes',
];

export const QUICK_EMOJIS = ['🎮', '⚡', '🔥', '💀', '🚀', '🌟', '👾', '🎯'];

export const GAME_NAMES = {
  space: 'SPACE SHOOTER',
  flappy: 'FLAPPY BIRD',
  asteroid: 'ASTEROID DODGE',
  whack: 'WHACK A BEAR',
  dino: 'DINO JUMP',
  zombie: 'ZOMBIE SHOOTER',
  snake: 'SNAKE GAME',
  cricket: 'CRICKET 3D',
  racing: 'TURBO RACING 3D',
  subway: 'METRO RUNNER 3D',
};

export const THEMES = {
  default: { name: 'Default', icon: '🌌', next: 'sea' },
  sea: { name: 'Deep Sea', icon: '🌊', next: 'sunset' },
  sunset: { name: 'Sunset', icon: '🌅', next: 'pixel' },
  pixel: { name: 'Pixel', icon: '🟩', next: 'default' },
};

export const FILTER_OPTIONS = [
  { id: 'all', label: 'All' },
  { id: 'arcade', label: '🕹️ Arcade' },
  { id: 'action', label: '⚔️ Action' },
];

export const POPULAR_GAMES = [
  {
    id: 'space',
    name: 'SPACE SHOOTER',
    desc: 'Power-ups: 🔱 Triple Shot, 💥 Big Bullet, 💣 Bomb! Press B for Bomb.',
    category: 'action',
    bannerClass: 'banner-space',
    emoji: '🚀',
  },
  {
    id: 'flappy',
    name: 'FLAPPY BIRD',
    desc: 'Classic flappy action. Space or tap to flap.',
    category: 'arcade',
    bannerClass: 'banner-flappy',
    emoji: '🐦',
  },
  {
    id: 'whack',
    name: 'WHACK A BEAR',
    desc: '60 seconds. Click those bears before they hide!',
    category: 'arcade',
    bannerClass: 'banner-whack',
    emoji: '🐻',
  },
];

export const ALL_GAMES = [
  {
    id: 'asteroid',
    name: 'ASTEROID DODGE',
    desc: 'Dodge spinning rocks. Speed increases over time.',
    category: 'action',
    bannerClass: 'banner-asteroid',
    emoji: '☄️',
    extraDecor: '🌌🪐✨',
  },
  {
    id: 'dino',
    name: 'DINO JUMP',
    desc: 'Endless runner with double jump. Dodge cacti & pterodactyls!',
    category: 'arcade',
    bannerClass: 'banner-dino',
    emoji: '🦕',
  },
  {
    id: 'zombie',
    name: 'ZOMBIE SHOOTER',
    desc: 'Survive the apocalypse. WASD to move, Click to shoot!',
    category: 'action',
    bannerClass: 'banner-zombie',
    emoji: '🧟',
  },
  {
    id: 'snake',
    name: 'SNAKE GAME',
    desc: 'Immersive 3D white-arena Snake! Collect power-ups, gems & boost with Space.',
    category: 'arcade',
    bannerClass: 'banner-snake',
    emoji: '🐍',
  },
  {
    id: 'cricket',
    name: 'CRICKET 3D',
    desc: 'Unlimited Bat & Swing Bowl in 3D! Hit Sixes, shatter stumps, switch POV & power-ups.',
    category: 'arcade',
    bannerClass: 'banner-cricket',
    emoji: '🏏',
  },
  {
    id: 'racing',
    name: 'TURBO RACING 3D',
    desc: 'Unlimited 3D circuit! Drift, Nitro boost, jump ramps, upgrade engine & duel Rival Bosses.',
    category: 'action',
    bannerClass: 'banner-racing',
    emoji: '🏎️',
  },
  {
    id: 'subway',
    name: 'METRO RUNNER 3D',
    desc: 'Endless 3-track Subway dash! WASD or Arrows only to Jump, Roll, Surf Trains & dodge.',
    category: 'action',
    bannerClass: 'banner-subway',
    emoji: '🚇',
  },
];

export const SPIN_GAMES = [
  { key: 'space', name: 'SPACE SHOOTER', emoji: '🚀', color: '#7C3AED' },
  { key: 'flappy', name: 'FLAPPY BIRD', emoji: '🐦', color: '#22D3EE' },
  { key: 'asteroid', name: 'ASTEROID DODGE', emoji: '☄️', color: '#A855F7' },
  { key: 'whack', name: 'WHACK A BEAR', emoji: '🐻', color: '#10B981' },
  { key: 'dino', name: 'DINO JUMP', emoji: '🦕', color: '#F59E0B' },
  { key: 'zombie', name: 'ZOMBIE SHOOTER', emoji: '🧟', color: '#EF4444' },
  { key: 'snake', name: 'SNAKE GAME', emoji: '🐍', color: '#22c55e' },
  { key: 'cricket', name: 'CRICKET 3D', emoji: '🏏', color: '#0284c7' },
  { key: 'racing', name: 'TURBO RACING 3D', emoji: '🏎️', color: '#db2777' },
  { key: 'subway', name: 'METRO RUNNER 3D', emoji: '🚇', color: '#f59e0b' },
];

export const GAME_TUTORIALS = {
  space: {
    title: '🚀 SPACE SHOOTER',
    subtitle: 'Master these controls to survive the asteroid field',
    buttonText: 'CONTINUE →',
    keys: [
      { icon: '← →', title: 'Move', desc: 'Arrow keys to move' },
      { icon: 'A D', title: 'Move', desc: 'A and D keys to move' },
      { icon: '⎵', title: 'Fire', desc: 'Space bar to shoot' },
      { icon: '🖱', title: 'Fire', desc: 'Left mouse click to shoot' },
      { icon: 'B', title: 'Bomb', desc: 'Press B to use bomb' },
      { icon: '⏸', title: 'Pause', desc: 'ESC or pause button' },
    ],
  },
  asteroid: {
    title: '☄️ ASTEROID DODGE',
    subtitle: 'Dodge the incoming asteroids to survive!',
    buttonText: 'CONTINUE →',
    keys: [
      { icon: '← →', title: 'Move', desc: 'Arrow keys to move' },
      { icon: 'W A S D', title: 'Move', desc: 'WASD keys to move' },
      { icon: '⏸', title: 'Pause', desc: 'ESC or pause button' },
    ],
  },
  flappy: {
    title: '🐦 FLAPPY BIRD',
    subtitle: 'Navigate through pipes and collect power-ups!',
    buttonText: 'START FLYING →',
    keys: [
      { icon: '⎵', title: 'Flap', desc: 'Space bar or click to flap' },
      { icon: '🖱', title: 'Flap', desc: 'Click/Tap screen to flap' },
      { icon: '❤️', title: 'Heart', desc: 'Adds one extra life' },
      { icon: '🛡️', title: 'Shield', desc: 'Protects from next wall hit' },
      { icon: '⚡', title: 'Electric', desc: 'Skip 10+ walls, gain 10 pts!' },
      { icon: '⏸', title: 'Pause', desc: 'ESC or pause button' },
    ],
  },
  zombie: {
    title: '🧟 ZOMBIE SHOOTER 3D (100 LEVELS)',
    subtitle: 'Battle Easy to Boss squads with Rifle, Pistol, Dual POV & Loot Drops!',
    buttonText: 'DEPLOY TO LEVEL 1 →',
    keys: [
      { icon: 'W A S D', title: 'Move', desc: 'WASD, Arrows, or 4 on-screen buttons' },
      { icon: '⎵', title: 'Jump', desc: 'Space bar or JUMP button' },
      { icon: '🖱', title: 'Aim & Fire', desc: 'Mouse click / hold or 🔥 FIRE button' },
      { icon: '👁️', title: 'POV Toggle', desc: 'V key or button: Eye vs Behind view' },
      { icon: '1 2', title: '2 Guns', desc: 'Switch Rifle / Pistol (or R reload)' },
      { icon: '💊 🔭', title: 'Loot', desc: 'H heal Medikit • F / Right-Click Scope' },
    ],
  },
};

export const FALLBACK_AVATAR =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" rx="40" fill="#2e1065"/><circle cx="40" cy="30" r="14" fill="#c084fc"/><path d="M16 68c4-14 14-20 24-20s20 6 24 20" fill="#a855f7"/></svg>'
  );

export function dicebearUrl(style, seed) {
  return `https://api.dicebear.com/7.x/${style}/svg?seed=${seed}&backgroundColor=transparent`;
}
