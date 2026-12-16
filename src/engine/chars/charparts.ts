// Cut-out character parts (flat-cartoon look): every body part is painted ONCE into its own Canvas2D
// texture (cached by key) and mounted on an alpha-tested plane by rig.tsx. Units are metres; canvas drawings use a
// y-DOWN frame whose origin is the part's pivot (anchor).
import * as THREE from 'three';
export type {Vis} from './lipsync';
export const INK = '#241726';

// ---------- skeleton (metres, adult, before Look.scale) ----------
export const SK = {
  T: 0.18, S: 0.18, FH: 0.035,          // FACES: thigh, shin, ankle height - legs ~0.8 head heights (RC 0.6-0.9; was 0.30/0.29 = 1.3-1.6)
  HX: 0.06,                             // hip half spacing (front view; narrower body)
  NECK: 0.49, HC: 0.205,                // neck pivot above hips, head centre above neck
  SX: 0.135, SY: 0.375,                 // shoulder (front view) relative to hips (arms hug the narrower body)
  UA: 0.215, FA: 0.2,                   // upper arm, forearm (hands hang at the hip line, not the knees)
  RX: 0.258, RY: 0.252,                 // FACES: head radii - white ball, h:w ~0.96 after SHAPES (RC 0.9-1.05)
  TOP: 0.56, BOT: 0.075,                // body top above hips / bottom below hips
};
/** FACES: leg length removed vs the old rig (m) - in-car seats and props that sat on the old hip height move up/down by this */
export const LEG_DROP = 0.23;
/** ENGINE v1.1: props sized to the short-legged cast. Shopping cart scale (handle 1.0 m -> 0.65 m, just above the hips; heads stay above the basket) */
export const CART_K = 0.65;
/** FACES: every head is an unlit near-white ball (RC #fcf7f4, luma 0.97-1.0); Look.skin is kept for big bare arms only */
export const FACE = '#fdf9f6';
const OUT = 0.019;                      // main outline width (m) ~3.7 % HW (reference 3-5 %, ribbon varies 0.54-1.58x -> 2-5.8 %)
const INK_DX = 0.007, INK_DY = 0.01;    // SHAPE: brush weight - ink is heavier on the lower/back edge (offset ink under the fill)
const LIMB = '#3a2a2c';                 // stick limbs (reference: dark sticks + ball hands)
const LIMB_INK = 0.0125;                // limb/hand/foot outline (was 10.5 mm)

export type Who = 'goldman' | 'woman' | 'man' | 'grandma' | 'youngman' | 'youngwoman' | 'shopper' | 'shopper2' | 'kid' | 'magee' | 'preacher' | 'rancher' | 'cop'
  | 'nurse' | 'teacher' | 'banker' | 'oldman' | 'paperboy' | 'mechanic' | 'baker'   // + 7 added for the free kit (20 total)
  // lightning (1700s Italy)
  | 'inventor' | 'priest' | 'bellringer' | 'townA' | 'townB' | 'townC' | 'townD' | 'townE' | 'townF'
  // glassdrop (1660s court)
  | 'rupert' | 'king' | 'duke' | 'captain' | 'courtierA' | 'courtierB' | 'courtierC' | 'courtierD' | 'jester' | 'ambassador' | 'footman';
export type View = 'front' | 'side' | 'back';
type HairStyle = 'part' | 'bob' | 'bun' | 'slick' | 'kid' | 'wave' | 'curls' | 'bigwig' | 'powder' | 'wispy' | 'ringlets';
export type HatKind = 'fedora' | 'cloche' | 'cap' | 'boater' | 'flatcap' | 'saturno' | 'tricorn' | 'bonnet' | 'kerchief' | 'cavalier' | 'crown' | 'morion' | 'jester' | 'furhat' | 'turban';
type Outfit = 'suit' | 'vest' | 'overalls' | 'dress' | 'kid' | 'apron' | 'cassock' | 'robe' | 'gown' | 'waistcoat' | 'buffcoat' | 'royal' | 'frock' | 'armor' | 'motley' | 'kaftan' | 'livery';
export type Look = {
  skin: string; hair: string; hairStyle: HairStyle; hat?: HatKind; hatCol?: string; hatBand?: string;
  outfit: Outfit; main: string; second: string; accent: string; pants?: string; apron?: boolean; dots?: string; lace?: boolean;
  glasses?: boolean; mustache?: boolean; bigArms?: boolean; scale?: number; headK?: number; wide?: number; shoe?: string;
  // costume options
  stache?: 'brush' | 'pencil' | 'handlebar' | 'thin';   // mustache kind (mustache: true = 'brush')
  shawl?: string; plume?: string; sash?: string; hood?: boolean; goggles?: boolean; rolled?: boolean; armCol?: string; paleHands?: boolean; glove?: string;   // rolled = rolled shirt sleeves (cream upper arm, bare forearm)
  hem?: number;      // extra robe/coat length below the hips (m): 0.3 = ankle, 0.15 = knee
  belly?: number;    // front belly bulge (front view, 0..0.3)
  hunch?: number;    // 0..1 hunched back (bell-ringer): head forward/down, shoulders round
};
// 1930s Oklahoma cast, palette kept to the set's oranges / teals / creams
export const LOOKS: Record<Who, Look> = {
  goldman: {skin: '#f7e4d2', hair: '#3a2a22', hairStyle: 'part', hat: 'fedora', hatCol: '#6b5240', hatBand: '#2a1f1a', outfit: 'suit', main: '#3d4a66', second: '#f4ead6', accent: '#d0532f', pants: '#2c3449', apron: true, glasses: true, shoe: '#2a1d1a'},
  woman: {skin: '#f8e6d6', hair: '#7a3b22', hairStyle: 'bob', hat: 'cloche', hatCol: '#2f6f73', hatBand: '#f2e3c0', outfit: 'dress', main: '#d0532f', second: '#f4ead6', accent: '#7a2f1c', dots: '#f2e3c0', shoe: '#4a2418'},
  man: {skin: '#f2d6bd', hair: '#2a1f1a', hairStyle: 'part', hat: 'cap', hatCol: '#5a5866', outfit: 'overalls', main: '#ece0c6', second: '#4f7fa0', accent: '#f2b234', bigArms: true, mustache: true, wide: 1.18, shoe: '#3a2620'},
  grandma: {skin: '#f8e9dc', hair: '#dedbe4', hairStyle: 'bun', outfit: 'dress', main: '#8f6aa8', second: '#f7f0e2', accent: '#f2b234', lace: true, glasses: true, scale: 0.95, shoe: '#2a1d1a'},
  youngman: {skin: '#f0d2b6', hair: '#2a1f1a', hairStyle: 'slick', hat: 'boater', hatCol: '#e8c878', hatBand: '#d0532f', outfit: 'vest', main: '#f2b234', second: '#f4ead6', accent: '#2f6f73', pants: '#384a6b', shoe: '#3a2620'},
  youngwoman: {skin: '#fbeadb', hair: '#e0a040', hairStyle: 'wave', outfit: 'dress', main: '#3f9a8c', second: '#f4ead6', accent: '#2f6f73', dots: '#bfe3d8', scale: 0.97, shoe: '#7a3b22'},
  shopper: {skin: '#f7e4d2', hair: '#4a2a1e', hairStyle: 'bob', hat: 'cloche', hatCol: '#d0532f', hatBand: '#f2b234', outfit: 'dress', main: '#5b7fb5', second: '#f4ead6', accent: '#2c3449', dots: '#e9dcc0', shoe: '#2a1d1a'},
  shopper2: {skin: '#dcae8c', hair: '#1e1612', hairStyle: 'part', hat: 'fedora', hatCol: '#4a4a58', hatBand: '#d0532f', outfit: 'suit', main: '#a8443a', second: '#f4ead6', accent: '#2f6f73', pants: '#3a3a48', mustache: true, shoe: '#2a1d1a'},
  kid: {skin: '#f8e6d6', hair: '#7a4a2a', hairStyle: 'kid', hat: 'cap', hatCol: '#2f6f73', outfit: 'kid', main: '#f2b234', second: '#4a6a9a', accent: '#7a3b22', scale: 0.64, headK: 1.12, shoe: '#3a2620'},
  magee: {skin: '#f4dcc6', hair: '#b8b4b0', hairStyle: 'part', hat: 'fedora', hatCol: '#8a6a48', hatBand: '#3a2a1e', outfit: 'suit', main: '#6b5440', second: '#f4ead6', accent: '#b2391f', pants: '#4a3a2c', glasses: true, mustache: true, shoe: '#2a1d1a'},
  preacher: {skin: '#f2d4b8', hair: '#2a2024', hairStyle: 'part', hat: 'fedora', hatCol: '#26242c', hatBand: '#4a4650', outfit: 'suit', main: '#2b2a33', second: '#f8f4ea', accent: '#f8f4ea', pants: '#24232a', shoe: '#1a1618'},
  rancher: {skin: '#e2b48e', hair: '#6a4a2a', hairStyle: 'part', hat: 'fedora', hatCol: '#c89a5a', hatBand: '#6a3a1e', outfit: 'vest', main: '#8a5a32', second: '#e8d8b8', accent: '#b2391f', pants: '#4a5a7a', mustache: true, wide: 1.1, shoe: '#5a3a22'},
  cop: {skin: '#f0d0b2', hair: '#2a1f1a', hairStyle: 'part', hat: 'cap', hatCol: '#26324e', outfit: 'suit', main: '#2e3c62', second: '#e8eaf0', accent: '#d8b040', pants: '#26324e', mustache: true, shoe: '#16161c'},
  // ---- 7 more for the free kit ----
  nurse: {skin: '#f8e6d6', hair: '#4a2a1e', hairStyle: 'bob', hat: 'cloche', hatCol: '#f8f4ea', hatBand: '#3f9a8c', outfit: 'dress', main: '#f4f1ea', second: '#3f9a8c', accent: '#3f9a8c', shoe: '#f4f1ea'},
  teacher: {skin: '#f6e0cc', hair: '#5a3a26', hairStyle: 'bun', outfit: 'dress', main: '#e0a040', second: '#f4ead6', accent: '#7a3b22', glasses: true, shoe: '#4a2418'},
  banker: {skin: '#f0d8c2', hair: '#2a2024', hairStyle: 'slick', hat: 'fedora', hatCol: '#1e1e26', hatBand: '#6a6a78', outfit: 'suit', main: '#4a4a58', second: '#f8f4ea', accent: '#b2391f', pants: '#3a3a46', mustache: true, shoe: '#16161c'},
  oldman: {skin: '#f4dcc6', hair: '#e6e2dc', hairStyle: 'part', hat: 'cap', hatCol: '#6b5240', outfit: 'vest', main: '#8a6a48', second: '#efe2c8', accent: '#2f6f73', pants: '#5a4a3a', glasses: true, scale: 0.96, shoe: '#3a2620'},
  paperboy: {skin: '#f2d6bd', hair: '#2a1f1a', hairStyle: 'kid', hat: 'cap', hatCol: '#b2391f', outfit: 'kid', main: '#e8d8b8', second: '#5a5866', accent: '#b2391f', scale: 0.7, headK: 1.1, shoe: '#2a1d1a'},
  mechanic: {skin: '#e8c4a4', hair: '#3a2a22', hairStyle: 'part', hat: 'cap', hatCol: '#2a5f9a', outfit: 'overalls', main: '#d8d0c0', second: '#2a5f9a', accent: '#d0532f', bigArms: true, wide: 1.12, shoe: '#2a1d1a'},
  baker: {skin: '#f8e6d6', hair: '#c89a5a', hairStyle: 'wave', outfit: 'dress', main: '#d0607a', second: '#fbf3e0', accent: '#8a3a5a', apron: true, dots: '#fbf3e0', shoe: '#7a3b22'},
  // ---- lightning: 1700s Italian town (ochre / terracotta / olive / teal) ----
  inventor: {skin: '#f2d6bd', hair: '#5a3a24', hairStyle: 'part', hat: 'flatcap', hatCol: '#6e5c48', hatBand: '#4a3a2c', outfit: 'apron', main: '#efe2c4', second: '#8a5530', accent: '#c8913a', pants: '#4a4038', goggles: true, shoe: '#3a2620'},
  priest: {skin: '#f2d4b8', hair: '#2a2024', hairStyle: 'part', hat: 'saturno', hatCol: '#1f1b24', hatBand: '#a8202c', outfit: 'cassock', main: '#2e2a38', second: '#f6f2ea', accent: '#b0242e', wide: 1.2, belly: 0.2, armCol: '#4a4458', paleHands: true, hem: 0.3, shoe: '#141216'},
  bellringer: {skin: '#f2d6bd', hair: '#b4aca4', hairStyle: 'wispy', outfit: 'robe', main: '#7a5636', second: '#56391f', accent: '#d8bf86', wide: 0.8, hunch: 1, hood: true, hem: 0.29, scale: 0.94, shoe: '#3a2620'},
  townA: {skin: '#f7e4d2', hair: '#6a3a22', hairStyle: 'bob', hat: 'bonnet', hatCol: '#f6f0e2', hatBand: '#b2391f', outfit: 'gown', main: '#d89a3a', second: '#f4ead6', accent: '#7a3b22', shawl: '#b2391f', hem: 0.28, shoe: '#4a2418'},
  townB: {skin: '#f2d6bd', hair: '#3a2a22', hairStyle: 'part', hat: 'tricorn', hatCol: '#2a2426', hatBand: '#d8c08a', outfit: 'waistcoat', main: '#2f6f73', second: '#f4ead6', accent: '#c8a040', pants: '#5a4a3a', mustache: true, shoe: '#2a1d1a'},
  townC: {skin: '#f8e9dc', hair: '#d8d4dc', hairStyle: 'bun', hat: 'kerchief', hatCol: '#5b7fb5', hatBand: '#f2e3c0', outfit: 'gown', main: '#4a3a5a', second: '#efe2c8', accent: '#2c3449', shawl: '#8a6a48', glasses: true, hem: 0.28, scale: 0.93, shoe: '#2a1d1a'},
  townD: {skin: '#e8c4a4', hair: '#2a1f1a', hairStyle: 'part', hat: 'tricorn', hatCol: '#6a4a2c', hatBand: '#efe2c8', outfit: 'waistcoat', main: '#a8443a', second: '#efe2c8', accent: '#e8c060', pants: '#4a4a58', wide: 1.22, belly: 0.12, stache: 'handlebar', shoe: '#2a1d1a'},
  townE: {skin: '#fbeadb', hair: '#c89a5a', hairStyle: 'wave', hat: 'bonnet', hatCol: '#fbf6ea', hatBand: '#3f7a9a', outfit: 'gown', main: '#3f9a8c', second: '#f8f0e0', accent: '#2f6f73', apron: true, hem: 0.28, scale: 0.97, shoe: '#7a3b22'},
  townF: {skin: '#f2d6bd', hair: '#2a1f1a', hairStyle: 'kid', outfit: 'waistcoat', main: '#c8913a', second: '#f4ead6', accent: '#7a3b22', pants: '#3a4a6b', scale: 0.88, headK: 1.04, shoe: '#3a2620'},
  // ---- glassdrop: 1660s English court (crimson / royal blue / buff / gold) ----
  rupert: {skin: '#f4dcc6', hair: '#2a1c18', hairStyle: 'curls', hat: 'cavalier', hatCol: '#2a2430', hatBand: '#b2391f', plume: '#f4f0ea', outfit: 'buffcoat', main: '#c89a62', second: '#f6f2e8', accent: '#b2391f', sash: '#b2391f', pants: '#3a3030', stache: 'pencil', hem: 0.15, shoe: '#2a1d1a'},
  king: {skin: '#f4dcc6', hair: '#1e1614', hairStyle: 'bigwig', hat: 'crown', hatCol: '#e8b830', hatBand: '#b8282c', outfit: 'royal', main: '#b8282c', second: '#f8f6f0', accent: '#e8b830', stache: 'pencil', hem: 0.3, wide: 1.08, shoe: '#2a1d1a'},
  duke: {skin: '#f8e6d6', hair: '#d3cbe0', hairStyle: 'powder', hatCol: '#2a2440', hatBand: '#e0b040', plume: '#f4f0ea', paleHands: true, outfit: 'frock', main: '#3d5a9a', second: '#f8f4ea', accent: '#e0b040', pants: '#2c3449', hem: 0.14, shoe: '#16161c'},
  captain: {skin: '#f0d0b2', hair: '#3a2a22', hairStyle: 'part', hat: 'morion', hatCol: '#b4bcc6', hatBand: '#b2391f', outfit: 'armor', main: '#a8b0ba', second: '#c89a62', accent: '#b2391f', sash: '#b2391f', pants: '#5a3a2a', stache: 'handlebar', wide: 1.08, shoe: '#2a1d1a'},
  courtierA: {skin: '#f7e4d2', hair: '#7a4a2a', hairStyle: 'curls', hat: 'cavalier', hatCol: '#5a2a4a', hatBand: '#e8c060', plume: '#f2c6d6', outfit: 'frock', main: '#c8607a', second: '#f8f4ea', accent: '#e8c060', pants: '#3a2a3a', hem: 0.14, shoe: '#2a1d1a'},
  courtierB: {skin: '#fbeadb', hair: '#3a2418', hairStyle: 'ringlets', outfit: 'gown', main: '#3d6aa8', second: '#f8f4ea', accent: '#e8c060', lace: true, hem: 0.29, scale: 0.97, shoe: '#2c3449'},
  courtierC: {skin: '#f2d6bd', hair: '#5a3a22', hairStyle: 'bigwig', outfit: 'frock', main: '#4a7a4a', second: '#f8f4ea', accent: '#e8c060', pants: '#2a3a2a', wide: 1.26, belly: 0.16, stache: 'pencil', hem: 0.14, shoe: '#16161c'},
  jester: {skin: '#f2d6bd', hair: '#7a4a2a', hairStyle: 'kid', hat: 'jester', hatCol: '#c8302c', hatBand: '#e8b830', outfit: 'motley', main: '#c8302c', second: '#e8b830', accent: '#e0b040', pants: '#2f6a8a', scale: 0.9, shoe: '#2f6a8a'},
  ambassador: {skin: '#e8c4a4', hair: '#2a1f1a', hairStyle: 'part', hat: 'furhat', hatCol: '#6e4a30', hatBand: '#c8202c', plume: '#f8f4ea', outfit: 'kaftan', main: '#2f6a5a', second: '#7a5638', accent: '#e0b040', sash: '#c8202c', stache: 'handlebar', hem: 0.3, wide: 1.14, shoe: '#5a2a1a'},
  footman: {skin: '#f2d6bd', hair: '#eeeaf0', hairStyle: 'slick', hat: 'tricorn', hatCol: '#1e1a22', hatBand: '#e0b040', outfit: 'livery', main: '#8a2a2a', second: '#f4ead6', accent: '#e0b040', pants: '#f0ead8', hem: 0.14, paleHands: true, shoe: '#16161c'},
  courtierD: {skin: '#fbeadb', hair: '#e0b060', hairStyle: 'ringlets', outfit: 'gown', main: '#8a4aa0', second: '#f8f4ea', accent: '#e8c060', lace: true, hem: 0.29, scale: 0.96, shoe: '#5a2a4a'},

};

// ---------- SHAPE language per character (see review_shape/SHAPE_GUIDE.md) ----------
/** head: w/h = width/height factor, jaw = widening toward the chin (+) or egg-narrowing (-), sq = superellipse exponent (2 = ellipse,
 *  >2 = squarer jaw), sk = shear (head leans, asymmetry). body: lean = top shift (front view), belly = front bulge (side view).
 *  hat: tilt (rad, front view; + = clockwise on screen). */
type Shape = {w: number; h: number; jaw: number; sq: number; sk: number; lean: number; tilt: number};
export const SHAPES: Record<Who, Shape> = {   // FACES: all heads are balls now (h:w 0.95-1.0, sq 2.0-2.45, widest at the cheeks)
  goldman:    {w: 1.03, h: 0.97, jaw: 0.1, sq: 2.2, sk: 0.03, lean: 0.018, tilt: 0.1},       // dumpling, proud
  woman:      {w: 1.0, h: 0.98, jaw: -0.04, sq: 2.05, sk: -0.03, lean: -0.014, tilt: 0.18},  // round egg, pert cloche
  man:        {w: 1.05, h: 0.97, jaw: 0.12, sq: 2.45, sk: 0.02, lean: 0.0, tilt: -0.13},     // squarish ball, strong
  grandma:    {w: 1.02, h: 0.96, jaw: 0.14, sq: 2.05, sk: -0.02, lean: 0.022, tilt: 0.0},    // soft pear
  youngman:   {w: 1.0, h: 1.0, jaw: -0.03, sq: 2.2, sk: 0.04, lean: -0.022, tilt: -0.2},     // ball, rakish boater
  youngwoman: {w: 1.0, h: 0.99, jaw: -0.06, sq: 2.0, sk: -0.03, lean: 0.018, tilt: 0.0},     // round egg
  shopper:    {w: 1.02, h: 0.98, jaw: 0.03, sq: 2.1, sk: 0.025, lean: 0.014, tilt: -0.16},   // round
  shopper2:   {w: 1.03, h: 0.98, jaw: 0.08, sq: 2.35, sk: -0.03, lean: -0.018, tilt: 0.14},  // squarish
  kid:        {w: 1.02, h: 0.97, jaw: 0.04, sq: 2.0, sk: 0.03, lean: 0.0, tilt: -0.22},      // round, cap askew
  magee:      {w: 0.99, h: 1.0, jaw: -0.03, sq: 2.2, sk: -0.04, lean: 0.022, tilt: -0.08},   // ball, inventor
  preacher:   {w: 0.98, h: 1.0, jaw: -0.05, sq: 2.3, sk: 0.02, lean: -0.011, tilt: 0.0},     // narrowest ball, stiff
  rancher:    {w: 1.05, h: 0.97, jaw: 0.14, sq: 2.45, sk: 0.03, lean: 0.018, tilt: 0.16},    // wide square jaw
  cop:        {w: 1.03, h: 0.98, jaw: 0.1, sq: 2.35, sk: 0.0, lean: 0.0, tilt: 0.0},         // square jaw, upright
  nurse:      {w: 1.0, h: 0.98, jaw: -0.03, sq: 2.05, sk: 0.02, lean: 0.0, tilt: 0.08},
  teacher:    {w: 1.01, h: 0.98, jaw: 0.04, sq: 2.1, sk: -0.02, lean: -0.012, tilt: 0.0},
  banker:     {w: 1.02, h: 0.99, jaw: 0.08, sq: 2.35, sk: 0.02, lean: -0.02, tilt: 0.06},
  oldman:     {w: 1.02, h: 0.96, jaw: 0.1, sq: 2.15, sk: -0.03, lean: 0.03, tilt: -0.1},
  paperboy:   {w: 1.02, h: 0.97, jaw: 0.02, sq: 2.0, sk: -0.03, lean: 0.0, tilt: 0.2},
  mechanic:   {w: 1.05, h: 0.97, jaw: 0.14, sq: 2.45, sk: 0.03, lean: 0.01, tilt: -0.12},
  baker:      {w: 1.02, h: 0.97, jaw: 0.06, sq: 2.05, sk: 0.03, lean: 0.016, tilt: 0.0},
  // shape signatures (see 04_SHAPE_GUIDE): neighbours never share a head family
  inventor:   {w: 1.0, h: 1.0, jaw: 0.04, sq: 2.25, sk: 0.03, lean: 0.012, tilt: -0.12},   // calm ball, cap askew
  priest:     {w: 1.06, h: 0.96, jaw: 0.18, sq: 2.2, sk: -0.02, lean: -0.02, tilt: 0.0},   // jowly pear, stiff upright
  bellringer: {w: 0.95, h: 1.03, jaw: -0.12, sq: 2.0, sk: 0.05, lean: 0.03, tilt: 0.0},    // thin egg, sheared
  townA:      {w: 1.01, h: 0.98, jaw: -0.03, sq: 2.05, sk: -0.03, lean: 0.014, tilt: 0.08},
  townB:      {w: 1.03, h: 0.97, jaw: 0.1, sq: 2.4, sk: 0.02, lean: -0.012, tilt: 0.14},    // square jaw, tricorn tilted
  townC:      {w: 1.02, h: 0.96, jaw: 0.14, sq: 2.05, sk: -0.02, lean: 0.022, tilt: 0.0},   // soft pear
  townD:      {w: 1.06, h: 0.96, jaw: 0.16, sq: 2.45, sk: 0.03, lean: 0.016, tilt: -0.16},  // wide square
  townE:      {w: 1.0, h: 0.99, jaw: -0.06, sq: 2.0, sk: 0.03, lean: -0.014, tilt: -0.06},
  townF:      {w: 1.01, h: 0.98, jaw: 0.0, sq: 2.05, sk: -0.03, lean: 0.0, tilt: 0.0},
  rupert:     {w: 0.98, h: 1.01, jaw: -0.05, sq: 2.3, sk: 0.02, lean: -0.01, tilt: -0.14},  // long bean, calm hero
  king:       {w: 1.0, h: 1.0, jaw: 0.02, sq: 2.3, sk: 0.0, lean: 0.0, tilt: 0.0},          // upright, symmetric (stiff = royal)
  duke:       {w: 0.97, h: 1.02, jaw: -0.1, sq: 2.1, sk: -0.04, lean: -0.022, tilt: 0.0},   // narrow egg, nose in the air
  captain:    {w: 1.05, h: 0.97, jaw: 0.16, sq: 2.5, sk: 0.0, lean: 0.0, tilt: 0.06},       // block jaw
  courtierA:  {w: 1.0, h: 0.99, jaw: -0.02, sq: 2.1, sk: 0.03, lean: 0.012, tilt: 0.16},
  courtierB:  {w: 1.0, h: 0.99, jaw: -0.07, sq: 2.0, sk: -0.03, lean: 0.016, tilt: 0.0},
  courtierC:  {w: 1.06, h: 0.96, jaw: 0.18, sq: 2.2, sk: 0.02, lean: -0.016, tilt: 0.0},   // dumpling
  courtierD:  {w: 1.0, h: 0.98, jaw: -0.04, sq: 2.05, sk: 0.03, lean: -0.012, tilt: 0.0},
  jester:     {w: 1.02, h: 0.98, jaw: -0.06, sq: 2.0, sk: 0.05, lean: 0.02, tilt: 0.0},     // round, cheeky shear
  ambassador: {w: 1.05, h: 0.98, jaw: 0.14, sq: 2.4, sk: -0.02, lean: 0.0, tilt: 0.0},     // square, dignified
  footman:    {w: 0.97, h: 1.02, jaw: -0.04, sq: 2.2, sk: 0.0, lean: 0.0, tilt: 0.0},      // narrow, upright

};
type Pt = [number, number];
/** filled brush stroke along a quadratic curve p0-c-p1 with width w0 -> wm (middle) -> w1 (pointed or blunt ends) */
function brush(g: G, p0: Pt, c: Pt, p1: Pt, w0: number, wm: number, w1: number, col = INK) {
  const N = 18, L: Pt[] = [], R: Pt[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), d = t * t;
    const x = a * p0[0] + b * c[0] + d * p1[0], y = a * p0[1] + b * c[1] + d * p1[1];
    const tx = 2 * (1 - t) * (c[0] - p0[0]) + 2 * t * (p1[0] - c[0]), ty = 2 * (1 - t) * (c[1] - p0[1]) + 2 * t * (p1[1] - c[1]), n = Math.hypot(tx, ty) || 1;
    const tp = t < 0.42 ? t / 0.42 * 0.5 : 0.5 + (t - 0.42) / 0.58 * 0.5;   // LINEWEIGHT: peak at 42 % (heavier start), long taper to the tip
    const w = (tp < 0.5 ? w0 + (wm - w0) * Math.sin(Math.PI * tp) : w1 + (wm - w1) * Math.sin(Math.PI * tp)) / 2;
    L.push([x - (ty / n) * w, y + (tx / n) * w]); R.push([x + (ty / n) * w, y - (tx / n) * w]);
  }
  g.beginPath(); g.moveTo(...L[0]); for (const p of L.slice(1)) g.lineTo(...p); for (const p of R.reverse()) g.lineTo(...p); g.closePath(); g.fillStyle = col; g.fill();
  if (w0 > 0.004) { g.beginPath(); g.arc(p0[0], p0[1], w0 / 2, 0, 7); g.fill(); }
  if (w1 > 0.004) { g.beginPath(); g.arc(p1[0], p1[1], w1 / 2, 0, 7); g.fill(); }
}
/** brush-weight outline: the ink shape shifted down/back, painted UNDER the fill -> heavier lower edge, lighter top edge */
function inkUnder(g: G, path: () => void, k = 1) { g.save(); g.translate(INK_DX * k * 0.5, INK_DY * k * 0.5); rawInk++; g.beginPath(); path(); g.lineWidth = OUT * 0.6; g.strokeStyle = INK; g.stroke(); rawInk--; g.fillStyle = INK; g.fill(); g.restore(); }
function poly(g: G, pts: Pt[]) { g.moveTo(...pts[0]); for (const p of pts.slice(1)) g.lineTo(...p); g.closePath(); }
/** head silhouette: superellipse with jaw widening, shear and (side view) a forward chin */
function headPts(who: Who, view: View, rx: number, ry: number): Pt[] {
  const S = SHAPES[who], out: Pt[] = [], n = S.sq, N = 72, sk = view === 'back' ? -S.sk : S.sk;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    let x = Math.sign(c) * Math.pow(Math.abs(c), 2 / n), y = Math.sign(s) * Math.pow(Math.abs(s), 2 / n);   // y down: +1 = chin
    x *= rx * S.w * (1 + S.jaw * y); y *= ry * S.h;
    x += sk * rx * (y / ry);
    if (view === 'side') x += 0.07 * rx * Math.max(0, y / ry) * Math.max(0, c) - 0.03 * rx * Math.max(0, -y / ry);   // chin forward, skull back
    out.push([x, y]);
  }
  return out;
}
/** body silhouette ("sack"): elliptical shoulders (us), profile through the widest point, rounded or sharp hem corners (ub) */
type Sack = {t: number; m: number; my: number; b: number; us: number; ub: number; hem: number; lean: number; fr: number; bk: number; k?: number; ky?: number};
function sackPts(top: number, bot: number, S: Sack): Pt[] {
  const N = 48, h = bot - top, side = (sgn: number): Pt[] => {
    const pts: Pt[] = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N; let w: number;
      if (u < S.my) { const k = u / S.my; w = S.t + (S.m - S.t) * Math.sin(k * Math.PI / 2); }
      else if (S.k !== undefined && S.ky !== undefined) { if (u < S.ky) { const k = (u - S.my) / (S.ky - S.my); w = S.m + (S.k - S.m) * (1 - Math.cos(k * Math.PI)) / 2; } else { const k = (u - S.ky) / (1 - S.ky); w = S.k + (S.b - S.k) * Math.pow(k, 1.6); } }   // belly -> knee -> flared hem
      else { const k = (u - S.my) / (1 - S.my); w = S.m + (S.b - S.m) * (1 - Math.cos(k * Math.PI / 2)); }
      const rs = Math.min(S.us * h, w), rb = Math.min(S.ub * h, w);                            // circular corner radii
      if (u < S.us) w -= rs * (1 - Math.sqrt(Math.max(0, 1 - Math.pow(1 - u / S.us, 2))));     // shoulder rounding
      if (u > 1 - S.ub) w -= rb * (1 - Math.sqrt(Math.max(0, 1 - Math.pow((u - 1 + S.ub) / S.ub, 2))));   // hem corner rounding
      w = Math.max(0, w);
      const bump = Math.sin(Math.PI * Math.min(1, u / 0.95)) ** 1.5;
      w *= sgn > 0 ? 1 + S.fr * bump : 1 - S.bk * bump;                                       // front belly / flatter back
      pts.push([sgn * w + S.lean * (1 - u), top + u * h]);
    }
    return pts;
  };
  const R = side(1), Lf = side(-1).reverse(), hem: Pt[] = [];
  for (let i = 1; i < 8; i++) { const x = R[N][0] + (Lf[0][0] - R[N][0]) * (i / 8); hem.push([x, bot + S.hem * Math.sin(Math.PI * i / 8)]); }
  return [...R, ...hem, ...Lf];
}


// ---------- LINEWEIGHT: variable-width ink (see SHAPE_GUIDE "Line weight") ----------
// Every Canvas2D stroke() on a part texture is intercepted: the current path (recorded by patched path methods) is re-drawn as a filled
// ribbon whose width varies along the path. Closed outlines: heavy on the lower/left (shadow) side, thin on the upper/right (light) side,
// slow hand-drawn wobble, offset slightly outward. Open thin lines: tapered to points at both ends, belly toward the start.
let rawInk = 0;                                   // >0: strokes are used as geometry (limb sticks, ink grow) -> pass through untouched
const LIGHT: Pt = [0.5, -0.866];                  // direction TOWARDS the light (screen, y down): upper right
type SubP = {pts: Pt[]; closed: boolean};
const hash = (x: number, y: number) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
function resample(pts: Pt[], closed: boolean, step: number): Pt[] {
  const out: Pt[] = [], n = pts.length, m = closed ? n : n - 1;
  for (let i = 0; i < m; i++) {
    const a = pts[i], b = pts[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(L / step));
    for (let j = 0; j < k; j++) out.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]);
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
}
function inkRibbon(g: G, sp: SubP, lw: number) {
  let pts = sp.pts.filter((p, i, a) => i === 0 || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 1e-6);
  const closed = sp.closed && pts.length > 2; if (pts.length < 2) return;
  pts = resample(pts, closed, 0.0022); const n = pts.length; if (n < 3) return;
  // arc length, tangents (window +-2), orientation
  const s: number[] = [0]; for (let i = 1; i < n; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const tot = s[n - 1] + (closed ? Math.hypot(pts[0][0] - pts[n - 1][0], pts[0][1] - pts[n - 1][1]) : 0);
  const idx = (i: number) => closed ? (i + n * 4) % n : Math.min(n - 1, Math.max(0, i));
  let area = 0; if (closed) for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
  const sgn = closed ? (area > 0 ? 1 : -1) : 1, ph = hash(pts[0][0], pts[0][1]) * 6.283;
  const str = Math.min(1, Math.max(0.3, (lw - 0.003) / 0.009));     // thin interior lines vary less than silhouettes
  const Lh: Pt[] = [], Rh: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = pts[idx(i - 2)], b = pts[idx(i + 2)]; let tx = b[0] - a[0], ty = b[1] - a[1]; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
    const nx = ty * sgn, ny = -tx * sgn;                                // outward (closed) / left (open)
    let w: number, off = 0;
    if (closed) {
      const facing = nx * LIGHT[0] + ny * LIGHT[1];                     // +1 = faces the light
      let f = 1 - 0.46 * facing + (ny > 0.75 ? 0.12 : 0);               // 0.54 (lit top-right) .. 1.58 (shadow bottom-left)
      f = 1 + (f - 1) * str;
      const u = s[i];
      f *= 1 + 0.09 * Math.sin(6.283 * u / 0.31 + ph) + 0.05 * Math.sin(6.283 * u / 0.117 + 2 * ph);
      const a2 = pts[idx(i - 5)], b2 = pts[idx(i + 5)], c1x = pts[i][0] - a2[0], c1y = pts[i][1] - a2[1], c2x = b2[0] - pts[i][0], c2y = b2[1] - pts[i][1];
      const turn = Math.abs(Math.atan2(c1x * c2y - c1y * c2x, c1x * c2x + c1y * c2y)); f *= 1 - 0.14 * Math.min(1, turn / 1.2);   // sharp corners slim down
      w = lw * 1.08 * Math.max(0.52, f); off = 0.14 * w;
    } else {
      const u = s[i] / (tot || 1), up = u < 0.4 ? u / 0.4 * 0.5 : 0.5 + (u - 0.4) / 0.6 * 0.5;
      w = lw * (0.22 + 1.0 * Math.pow(Math.sin(Math.PI * up), 0.75));  // pointed ends, belly near the start
    }
    Lh.push([pts[i][0] + nx * (off + w / 2), pts[i][1] + ny * (off + w / 2)]); Rh.push([pts[i][0] + nx * (off - w / 2), pts[i][1] + ny * (off - w / 2)]);
  }
  g.beginPath();
  if (closed) { g.moveTo(...Lh[0]); for (const p of Lh) g.lineTo(...p); g.closePath(); g.moveTo(...Rh[n - 1]); for (let i = n - 1; i >= 0; i--) g.lineTo(...Rh[i]); g.closePath(); }
  else { g.moveTo(...Lh[0]); for (const p of Lh) g.lineTo(...p); for (let i = n - 1; i >= 0; i--) g.lineTo(...Rh[i]); g.closePath(); }
  g.fillStyle = g.strokeStyle as string; g.fill('nonzero');
}
function installInk(g: any) {
  let subs: SubP[] = [], cur: SubP | null = null;
  const wrap = (name: string, fn: (...a: any[]) => void) => { const o = g[name].bind(g); g[name] = (...a: any[]) => { if (!rawInk) fn(...a); return o(...a); }; };
  const last = (): Pt => cur && cur.pts.length ? cur.pts[cur.pts.length - 1] : [0, 0];
  const add = (x: number, y: number) => { if (!cur) { cur = {pts: [], closed: false}; subs.push(cur); } cur.pts.push([x, y]); };
  wrap('beginPath', () => { subs = []; cur = null; });
  wrap('moveTo', (x, y) => { cur = {pts: [[x, y]], closed: false}; subs.push(cur); });
  wrap('lineTo', (x, y) => add(x, y));
  wrap('quadraticCurveTo', (cx, cy, x, y) => { const p = last(); for (let i = 1; i <= 14; i++) { const t = i / 14, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), d = t * t; add(a * p[0] + b * cx + d * x, a * p[1] + b * cy + d * y); } });
  wrap('bezierCurveTo', (c1x, c1y, c2x, c2y, x, y) => { const p = last(); for (let i = 1; i <= 18; i++) { const t = i / 18, u = 1 - t; add(u * u * u * p[0] + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * x, u * u * u * p[1] + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t * t * t * y); } });
  const arcs = (x: number, y: number, rx: number, ry: number, rot: number, a0: number, a1: number, ccw: boolean) => {
    let d = a1 - a0; if (!ccw && d < 0) d = d % (2 * Math.PI) + 2 * Math.PI; if (ccw && d > 0) d = d % (2 * Math.PI) - 2 * Math.PI; if (Math.abs(d) > 2 * Math.PI) d = Math.sign(d) * 2 * Math.PI;
    const N = Math.max(8, Math.ceil(Math.abs(d) * 14)), cr = Math.cos(rot), sr = Math.sin(rot);
    const full = Math.abs(Math.abs(d) - 2 * Math.PI) < 1e-3;
    for (let i = 0; i <= N - (full ? 1 : 0); i++) { const a = a0 + d * i / N, px = Math.cos(a) * rx, py = Math.sin(a) * ry; add(x + px * cr - py * sr, y + px * sr + py * cr); }
    if (full && cur) cur.closed = true;
  };
  wrap('arc', (x, y, r, a0, a1, ccw) => arcs(x, y, r, r, 0, a0, a1, !!ccw));
  wrap('ellipse', (x, y, rx, ry, rot, a0, a1, ccw) => arcs(x, y, rx, ry, rot, a0, a1, !!ccw));
  wrap('rect', (x, y, w, h) => { cur = {pts: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], closed: true}; subs.push(cur); cur = null; });
  wrap('closePath', () => { if (cur) { cur.closed = true; cur = null; } });
  const orig = g.stroke.bind(g);
  g.stroke = () => {
    if (rawInk || !subs.length || g.getLineDash().length) return orig();
    const lw = g.lineWidth as number; const keep = g.fillStyle;
    const open = subs.filter((q) => !q.closed && q.pts.length > 1), thick = lw > 0.0095;
    if (open.length && thick && open.length === subs.length) return orig();       // thick open lines are geometry (straps, belts, handles)
    const snap = subs.slice(); rawInk++;
    for (const q of snap) { if (q.pts.length < 2) continue; if (!q.closed && thick) { g.beginPath(); g.moveTo(...q.pts[0]); for (const p of q.pts.slice(1)) g.lineTo(...p); g.lineWidth = lw; orig(); } else inkRibbon(g, q, lw); }
    rawInk--; g.fillStyle = keep; g.lineWidth = lw; subs = snap;
  };
}

// ---------- texture cache ----------
type G = CanvasRenderingContext2D;
export type PartTex = {key: string; tex: THREE.Texture; w: number; h: number; ax: number; ay: number};
const cache = new Map<string, PartTex>();
const RES = 1.6;
function mk(key: string, w: number, h: number, ax: number, ay: number, ppm: number, draw: (g: G) => void): PartTex {
  const hit = cache.get(key); if (hit) return hit;
  ppm = Math.min(ppm * RES, 4096 / Math.max(w, h));   // crisp at 1080x1920 close-ups
  const c = document.createElement('canvas'); c.width = Math.ceil(w * ppm); c.height = Math.ceil(h * ppm);
  const g = c.getContext('2d')!; g.lineJoin = 'round'; g.lineCap = 'round'; installInk(g);
  g.translate(ax * ppm, ay * ppm); g.scale(ppm, ppm); draw(g);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  const p = {key, tex: t, w, h, ax, ay}; cache.set(key, p); return p;
}
const inkS = (g: G, w = OUT, col = INK) => { g.lineWidth = w; g.strokeStyle = col; g.stroke(); };
const fillInk = (g: G, col: string, w = OUT) => { g.fillStyle = col; g.fill(); inkS(g, w); };
const SHADE = '#cfc3d6';                     // multiply colour of the single cel band (cool lilac, like the set's toon ramp)
/** single cel band: multiply the crescent that is inside `path` but outside `path` shifted by (dx, dy) */
function celBand(g: G, path: () => void, dx: number, dy: number, col = SHADE) {
  g.save(); g.beginPath(); path(); g.clip();
  g.globalCompositeOperation = 'multiply'; g.beginPath(); path(); g.translate(dx, dy); path(); g.translate(-dx, -dy);
  g.fillStyle = col; g.fill('evenodd'); g.restore();
}
const ell = (g: G, x: number, y: number, rx: number, ry: number, rot = 0) => g.ellipse(x, y, Math.max(rx, 1e-4), Math.max(ry, 1e-4), rot, 0, Math.PI * 2);
let rs = 1; const rnd = () => ((rs = (rs * 16807) % 2147483647) / 2147483647);

// ---------- primitive shapes (limbs, hands, feet): ink layer = same shapes grown by the outline width ----------
/** c circle, k stick, e ellipse, t TAPERED stick [x0,y0,x1,y1,w0,w1] (round caps), p polygon (round joins) */
type Prim = {c?: [number, number, number]; k?: [number, number, number, number, number]; e?: [number, number, number, number, number]; t?: [number, number, number, number, number, number]; p?: Pt[]};
function prims(g: G, ps: Prim[], col: string, grow: number) {
  rawInk++; try { primsRaw(g, ps, col, grow); } finally { rawInk--; }
}
function primsRaw(g: G, ps: Prim[], col: string, grow: number) {
  g.fillStyle = col; g.strokeStyle = col;
  for (const p of ps) {
    g.beginPath();
    if (p.c) { g.arc(p.c[0], p.c[1], p.c[2] + grow, 0, Math.PI * 2); g.fill(); }
    if (p.k) { g.moveTo(p.k[0], p.k[1]); g.lineTo(p.k[2], p.k[3]); g.lineWidth = p.k[4] + 2 * grow; g.stroke(); }
    if (p.e) { ell(g, p.e[0], p.e[1], p.e[2] + grow, p.e[3] + grow, p.e[4]); g.fill(); }
    if (p.t) { const [x0, y0, x1, y1, w0, w1] = p.t, d = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / d, ny = (x1 - x0) / d, a = w0 / 2 + grow, b = w1 / 2 + grow;
      g.moveTo(x0 + nx * a, y0 + ny * a); g.lineTo(x1 + nx * b, y1 + ny * b); g.lineTo(x1 - nx * b, y1 - ny * b); g.lineTo(x0 - nx * a, y0 - ny * a); g.closePath(); g.fill();
      g.beginPath(); g.arc(x0, y0, a, 0, 7); g.fill(); g.beginPath(); g.arc(x1, y1, b, 0, 7); g.fill(); }
    if (p.p) { poly(g, p.p); g.fill(); if (grow > 0) { g.lineWidth = 2 * grow; g.lineJoin = 'round'; g.stroke(); } }
  }
}
function primTex(key: string, ps: Prim[], col: string, inkW: number, box: [number, number, number, number], ppm = 900) {
  const [x0, y0, x1, y1] = box, pad = inkW * 1.7 + 0.012;
  return {
    ink: mk(key + ':ink', x1 - x0 + 2 * pad, y1 - y0 + 2 * pad, -x0 + pad, -y0 + pad, ppm, (g) => { prims(g, ps, INK, inkW * 0.58); g.save(); g.translate(-inkW * 0.38, inkW * 0.6); prims(g, ps, INK, inkW * 0.6); g.restore(); }),   // LINEWEIGHT: upper-right 0.58 inkW, lower-left ~1.1 inkW

    fill: mk(key + ':fill', x1 - x0 + 2 * pad, y1 - y0 + 2 * pad, -x0 + pad, -y0 + pad, ppm, (g) => prims(g, ps, col, 0)),
  };
}
export type InkFill = ReturnType<typeof primTex>;

/** a limb segment hanging DOWN from its pivot (length len). kinds: arm / leg / bigU (strong upper arm) / bigF */
// SHAPE: limbs taper toward the extremity (thigh 32->28 mm, shin 28->23, upper arm 27->23, forearm 23->19); widths match at the joints
const LIMB_W: Record<string, [number, number]> = {leg: [0.032, 0.028], shin: [0.028, 0.023], arm: [0.027, 0.023], fore: [0.023, 0.019], bigU: [0.095, 0.08], bigF: [0.082, 0.062], sleeveU: [0.042, 0.037], sleeveF: [0.037, 0.03]};
export function limbTex(kind: 'arm' | 'fore' | 'leg' | 'shin' | 'bigU' | 'bigF' | 'sleeveU' | 'sleeveF', len: number, skin = '#f2d6bd', roll = '#efe2c4'): InkFill {
  const [w, w1] = LIMB_W[kind];
  const col = kind === 'bigU' || kind === 'bigF' || kind === 'sleeveU' || kind === 'sleeveF' ? skin : LIMB;
  const ps: Prim[] = [{t: [0, 0, 0, len, w, w1]}];
  if (kind === 'bigU') ps.push({e: [0.012, len * 0.45, 0.058, 0.08, 0]});   // biceps bulge
  const t = primTex(`limb:${kind}:${len.toFixed(3)}:${col}`, ps, col, LIMB_INK, [-w, -w / 2, w + 0.06, len + w / 2]);
  if (kind === 'sleeveF' && roll) { // rolled shirt cuff at the elbow end of a bare forearm
    const f = t.fill; t.fill = mk(`limb:sleeveF:${len.toFixed(3)}:${col}:${roll}`, f.w, f.h, f.ax, f.ay, 900, (g) => {
      prims(g, ps, col, 0); rawInk++; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 0.045); g.lineWidth = w + 0.014; g.strokeStyle = INK; g.stroke(); g.lineWidth = w + 0.004; g.strokeStyle = roll; g.stroke(); rawInk--;
      g.beginPath(); g.moveTo(-w / 2 - 0.006, 0.024); g.lineTo(w / 2 + 0.006, 0.022); g.lineWidth = 0.004; g.strokeStyle = INK; g.stroke(); });
  }
  if (kind === 'bigU') { // rolled cream sleeve over the shoulder end (drawn into the fill layer)
    const k2 = `limb:bigU:${len.toFixed(3)}:${col}:sleeve`;
    const f = t.fill; t.fill = mk(k2, f.w, f.h, f.ax, f.ay, 900, (g) => {
      prims(g, ps, col, 0);
      g.save(); g.beginPath(); g.rect(-0.08, -0.07, 0.17, 0.13); g.clip(); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, len); g.lineWidth = w + 0.004; g.strokeStyle = '#ece0c6'; g.stroke();
      g.beginPath(); g.moveTo(-w / 2 - 0.004, 0.055); g.quadraticCurveTo(0, 0.07, w / 2 + 0.004, 0.055); g.lineWidth = 0.008; g.strokeStyle = INK; g.stroke(); g.restore();
    });
  }
  return t;
}
export type HandK = 'fist' | 'open' | 'point' | 'thumb' | 'pinch';
/** pinch point of a 'pinch' hand in the hand frame (x, y along the forearm away from the elbow), r = hand radius */
export const pinchTip = (r: number): [number, number] => [0.0, r + 0.052];
/** hand radius per hand style (matches handTex) */
export const handR = (big: boolean | 'pale' | 'glove') => big === true ? 0.048 : big === 'pale' ? 0.033 : big === 'glove' ? 0.035 : 0.03;
export function handTex(kind: HandK, big: boolean | 'pale' | 'glove' = false, skin = '#f2d6bd'): InkFill {
  const r = handR(big), col = big ? skin : LIMB;
  const ps: Prim[] = [];
  if (kind === 'fist') ps.push({c: [0, 0.008, r]});
  if (kind === 'open') ps.push({e: [0, 0.018, r * 1.05, r * 1.3, 0]}, {e: [r * 0.95, 0.0, r * 0.38, r * 0.62, -0.7]});
  if (kind === 'point') ps.push({c: [0, 0.006, r]}, {k: [0, 0.01, 0, r + 0.05, r * 0.5]});
  if (kind === 'thumb') ps.push({c: [0, 0.008, r * 1.05]}, {k: [0, 0, 0, r + 0.035, r * 0.75]});
  if (kind === 'pinch') {   // round 5: mitten palm + thumb and index finger converging to a pinch tip (pinchTip(r))
    const T = pinchTip(r);
    ps.push({e: [0, 0.0, r * 0.88, r * 0.95, 0]},
      {t: [-r * 0.6, r * 0.3, -r * 0.98, r + 0.012, r * 0.46, r * 0.36]}, {t: [-r * 0.98, r + 0.012, T[0] - r * 0.1, T[1], r * 0.36, r * 0.26]},   // thumb: out, then in to the tip
      {t: [r * 0.55, r * 0.35, r * 0.98, r + 0.012, r * 0.44, r * 0.34]}, {t: [r * 0.98, r + 0.012, T[0] + r * 0.1, T[1], r * 0.34, r * 0.25]});  // index
  }
  if (big === 'glove') ps.push({p: [[-r * 0.75, -r * 1.25], [r * 0.75, -r * 1.25], [r * 0.55, -r * 0.2], [-r * 0.55, -r * 0.2]]});   // flared gauntlet cuff
  const t = primTex(`hand2:${kind}:${big}:${col}`, ps, col, big === true ? 0.011 : LIMB_INK, [-r * 1.6, -r * 1.6, r * 1.6, r * 1.6 + 0.07]);
  if (big === 'glove') { const f = t.fill; t.fill = mk(`hand:${kind}:glove:${col}:hl`, f.w, f.h, f.ax, f.ay, 900, (g) => {   // leather shine + cuff seam
    prims(g, ps, col, 0); rawInk++; g.beginPath(); g.arc(-r * 0.25, 0.0, r * 0.55, 3.6, 4.7); g.lineWidth = 0.006; g.strokeStyle = 'rgba(255,255,255,.55)'; g.stroke();
    g.beginPath(); g.moveTo(-r * 0.6, -r * 0.35); g.lineTo(r * 0.6, -r * 0.35); g.lineWidth = 0.004; g.strokeStyle = 'rgba(255,255,255,.3)'; g.stroke(); rawInk--; }); }
  return t;
}
/** shoe at the ankle; side view points to +x. SHAPE: a wedge - square heel, tapered toe that tips up (was an ellipse) */
export function footTex(view: View, col: string, small = false): InkFill {
  const k = small ? 0.8 : 1;
  const ps: Prim[] = view === 'side'
    ? [{p: [[-0.03 * k, -0.002], [0.025 * k, -0.006], [0.07 * k, 0.004], [0.098 * k, 0.012 * k], [0.09 * k, 0.03 * k], [-0.026 * k, 0.03 * k], [-0.034 * k, 0.02 * k]]}, {t: [0, -0.01, 0, 0.006, 0.025, 0.025]}]
    : [{p: [[-0.024 * k, -0.002], [0.024 * k, -0.002], [0.044 * k, 0.026 * k], [0.03 * k, 0.034 * k], [-0.03 * k, 0.034 * k], [-0.044 * k, 0.026 * k]]}, {t: [0, -0.01, 0, 0.006, 0.025, 0.025]}];
  return primTex(`foot2:${view}:${col}:${k}`, ps, col, LIMB_INK, [-0.08, -0.03, 0.11, 0.05]);
}

// ---------- body (anchor = hips) ----------
function bean(g: G, wt: number, wb: number, top: number, bot: number, bulge = 1.05) {
  const h = bot - top, rt = Math.min(wt / 2, h * 0.36), rb = Math.min(wb / 2, h * 0.2);
  const mx = (Math.max(wt, wb) / 2) * bulge, my = top + h * 0.55;
  g.moveTo(0, top);
  g.bezierCurveTo(wt * 0.36, top, wt / 2, top + rt * 0.3, wt / 2, top + rt);
  g.bezierCurveTo(mx, my - h * 0.15, mx, my + h * 0.12, wb / 2, bot - rb);
  g.bezierCurveTo(wb / 2, bot - rb * 0.2, wb * 0.32, bot, 0, bot);
  g.bezierCurveTo(-wb * 0.32, bot, -wb / 2, bot - rb * 0.2, -wb / 2, bot - rb);
  g.bezierCurveTo(-mx, my + h * 0.12, -mx, my - h * 0.15, -wt / 2, top + rt);
  g.bezierCurveTo(-wt / 2, top + rt * 0.3, -wt * 0.36, top, 0, top);
  g.closePath();
}
export function bodyDims(L: Look, view: View) {
  const wd = (L.wide ?? 1) * 0.84, dress = L.outfit === 'dress' || L.outfit === 'gown' || L.outfit === 'royal' || L.outfit === 'robe' || L.outfit === 'cassock' || L.outfit === 'kaftan';   // FACES: bodies 16 % narrower -> head ~1.15-1.25x body width
  return view === 'side' ? {wt: 0.27 * wd, wb: (dress ? 0.42 : 0.31) * wd} : {wt: 0.36 * wd, wb: (dress ? 0.52 : 0.41) * wd};
}
/** SHAPE: one silhouette family per outfit (see SHAPE_GUIDE): suit = trapezoid sack with firm shoulders and squared hem corners,
 *  dress = A-line (narrow rounded shoulders, flared sharp-cornered hem), overalls = broad barrel, vest = long capsule, kid = round pod.
 *  Side view: belly bulges forward, back is flatter. Front view: a small per-character lean (asymmetry). */
export function sackFor(who: Who, view: View): Sack {
  const L = LOOKS[who], {wt, wb} = bodyDims(L, view), side = view === 'side', ln = view === 'front' ? SHAPES[who].lean : view === 'back' ? -SHAPES[who].lean : 0.012;
  const fr = side ? 0.1 + (L.belly ?? 0) : 0, bk = side ? 0.07 : 0, bl = 1 + (side ? 0 : (L.belly ?? 0));
  switch (L.outfit) {
    case 'apron': case 'waistcoat': return {t: wt / 2 * 0.98, m: wb / 2 * 1.03 * bl, my: 0.55, b: wb / 2 * 0.92, us: 0.24, ub: 0.12, hem: 0.004, lean: ln, fr, bk};
    case 'cassock': return {t: wt / 2 * 1.02, m: wb / 2 * 1.0 * bl, my: 0.4, k: wb / 2 * 0.93, ky: 0.8, b: wb / 2 * 1.06, us: 0.14, ub: 0.02, hem: 0.012, lean: ln, fr, bk};
    case 'robe': return {t: wt / 2 * 0.9, m: wb / 2 * 0.92, my: 0.45, k: wb / 2 * 0.86, ky: 0.75, b: wb / 2 * 1.08, us: 0.26, ub: 0.03, hem: 0.014, lean: ln, fr: side ? 0.04 : 0, bk: side ? -0.04 : 0};
    case 'gown': return {t: wt / 2 * 0.84, m: wb / 2 * 1.0 * bl, my: 0.97, b: wb / 2 * 1.16, us: 0.18, ub: 0.025, hem: 0.018, lean: ln, fr: side ? 0.05 : 0, bk: side ? 0.04 : 0};
    case 'motley': return {t: wt / 2 * 0.95, m: wb / 2 * 1.02, my: 0.55, b: wb / 2 * 1.0, us: 0.3, ub: 0.1, hem: 0.0, lean: ln, fr, bk};
    case 'kaftan': return {t: wt / 2 * 1.04, m: wb / 2 * 1.04 * bl, my: 0.45, k: wb / 2 * 0.98, ky: 0.8, b: wb / 2 * 1.12, us: 0.2, ub: 0.025, hem: 0.014, lean: ln, fr, bk};
    case 'buffcoat': case 'frock': case 'livery': return {t: wt / 2, m: wb / 2 * 1.0 * bl, my: 0.42, b: wb / 2 * 1.14, us: 0.18, ub: 0.05, hem: 0.008, lean: ln, fr, bk};
    case 'royal': return {t: wt / 2 * 1.06, m: wb / 2 * 1.04 * bl, my: 0.5, b: wb / 2 * 1.2, us: 0.24, ub: 0.025, hem: 0.016, lean: ln, fr, bk};
    case 'armor': return {t: wt / 2 * 1.04, m: wb / 2 * 1.04 * bl, my: 0.42, b: wb / 2 * 0.94, us: 0.2, ub: 0.1, hem: 0.004, lean: ln, fr, bk};
    case 'suit': return {t: wt / 2, m: wb / 2 * 1.04, my: 0.6, b: wb / 2 * 0.95, us: 0.2, ub: 0.07, hem: 0.006, lean: ln, fr, bk};
    case 'dress': return {t: wt / 2 * 0.88, m: wb / 2 * 0.98, my: 0.97, b: wb / 2, us: 0.24, ub: 0.03, hem: 0.016, lean: ln, fr: side ? 0.06 : 0, bk: side ? 0.05 : 0};
    case 'overalls': return {t: wt / 2 * 1.04, m: wb / 2 * 1.05, my: 0.45, b: wb / 2 * 0.9, us: 0.17, ub: 0.14, hem: 0.004, lean: ln, fr: side ? 0.12 : 0, bk};
    case 'vest': return {t: wt / 2 * 0.98, m: wb / 2 * 1.02, my: 0.58, b: wb / 2 * 0.9, us: 0.26, ub: 0.16, hem: 0.004, lean: ln, fr, bk};
    default: return {t: wt / 2, m: wb / 2 * 1.06, my: 0.55, b: wb / 2 * 0.88, us: 0.32, ub: 0.2, hem: 0.0, lean: ln, fr, bk};
  }
}
/** kneel = kneeling variant: long robes/coats stop at the ground (hem <= 0.12 m) and pool wider instead of going through the floor */
export function bodyTex(who: Who, view: View, kneel = false): PartTex {
  const L0 = LOOKS[who], L = kneel && (L0.hem ?? 0) > 0.12 ? {...L0, hem: 0.12} : L0, {wt, wb} = bodyDims(L, view), top = -SK.TOP, bot = SK.BOT + (L.hem ?? 0), W = Math.max(wt, wb) * 1.6 + 0.14;
  const sk0 = sackFor(who, view), sk1 = kneel && (L0.hem ?? 0) > 0.12 ? {...sk0, b: sk0.b * 1.18, ub: 0.02} : sk0;
  const pts = sackPts(top, bot, sk1);
  return mk(`body:${who}:${view}${kneel ? ':kneel' : ''}`, W, SK.TOP + bot + 0.22, W / 2, SK.TOP + 0.06, 900, (g) => {
    const P = () => poly(g, pts);
    inkUnder(g, P);
    const side = view === 'side', back = view === 'back', fx = side ? 1 : 0; // fx: details shift to the front edge in side view
    g.beginPath(); P(); g.fillStyle = L.main; g.fill();
    g.save(); g.beginPath(); P(); g.clip();
    const thin = 0.0075;
    const lineP = (pts: [number, number][], w = thin, col = INK) => { g.beginPath(); g.moveTo(...pts[0]); for (const p of pts.slice(1)) g.lineTo(...p); g.lineWidth = w; g.strokeStyle = col; g.stroke(); };
    const band = (y0: number, y1: number, col: string) => { g.fillStyle = col; g.fillRect(-0.5, y0, 1, y1 - y0); lineP([[-0.5, y0], [0.5, y0]]); };
    if (L.outfit === 'suit') {
      band(bot - 0.085, bot + 0.1, L.pants!);
      if (!side && !back) lineP([[0, bot - 0.08], [0, bot]], 0.005, 'rgba(36,23,38,.5)');
      if (L.apron) { // grocer's apron over the suit
        if (back) { lineP([[-0.3, -0.2], [0.3, -0.2]], 0.02, '#efe4cc'); lineP([[-0.04, -0.2], [-0.07, -0.12]], 0.014, '#efe4cc'); lineP([[0.04, -0.2], [0.07, -0.12]], 0.014, '#efe4cc'); }
        else {
          g.beginPath(); if (side) { g.moveTo(-0.02, -0.22); g.lineTo(0.3, -0.22); g.lineTo(0.3, bot + 0.02); g.lineTo(0.0, bot + 0.02); g.closePath(); }
          else { g.moveTo(-0.15, -0.22); g.lineTo(0.15, -0.22); g.lineTo(0.17, bot - 0.005); g.quadraticCurveTo(0, bot + 0.01, -0.17, bot - 0.005); g.closePath(); }
          g.fillStyle = '#efe4cc'; g.fill(); g.lineWidth = thin; g.strokeStyle = INK; g.stroke();
          lineP([[-0.3, -0.225], [0.3, -0.225]], 0.014, '#efe4cc'); lineP([[-0.3, -0.232], [0.3, -0.232]], 0.004); lineP([[-0.3, -0.216], [0.3, -0.216]], 0.004);
          if (!side) { g.beginPath(); g.rect(-0.07, -0.15, 0.14, 0.07); g.lineWidth = 0.005; g.strokeStyle = 'rgba(36,23,38,.6)'; g.stroke(); }
        }
      }
      if (back) { lineP([[0, top + 0.06], [0, bot - 0.09]], 0.005, 'rgba(36,23,38,.45)'); g.beginPath(); g.ellipse(0, top + 0.01, 0.07, 0.035, 0, 0, Math.PI); g.fillStyle = L.second; g.fill(); }
      else {
        const cx = fx * 0.085, vw = side ? 0.04 : 0.078;
        g.beginPath(); g.moveTo(cx - vw, top + 0.015); g.lineTo(cx + (side ? 0.01 : 0), top + 0.2); g.lineTo(cx + vw + (side ? 0.06 : 0), top + 0.015); g.closePath(); fillInk(g, L.second, thin);
        // tie
        const tx = cx + (side ? 0.035 : 0);
        g.beginPath(); g.moveTo(tx - 0.02, top + 0.035); g.lineTo(tx + 0.02, top + 0.035); g.lineTo(tx + 0.013, top + 0.062); g.lineTo(tx - 0.013, top + 0.062); g.closePath(); fillInk(g, L.accent, 0.006);
        g.beginPath(); g.moveTo(tx - 0.013, top + 0.062); g.lineTo(tx - 0.027, top + 0.19); g.lineTo(tx, top + 0.225); g.lineTo(tx + 0.027, top + 0.19); g.lineTo(tx + 0.013, top + 0.062); g.closePath(); fillInk(g, L.accent, 0.006);
        lineP([[tx - 0.018, top + 0.12], [tx + 0.022, top + 0.1]], 0.006, 'rgba(255,255,255,.35)');
        // lapels + opening + buttons
        lineP([[cx - vw, top + 0.015], [cx - 0.02, top + 0.22]], thin); if (!side) lineP([[cx + vw, top + 0.015], [cx + 0.02, top + 0.22]], thin);
        if (!side) { lineP([[0, top + 0.21], [0, L.apron ? -0.22 : bot - 0.085]], 0.005, 'rgba(36,23,38,.55)'); for (const y of [top + 0.27, top + 0.36]) { g.beginPath(); g.arc(0.012, y, 0.011, 0, 7); fillInk(g, '#d9c9a8', 0.004); } }
        else for (const y of [top + 0.27, top + 0.36]) { g.beginPath(); g.arc(0.115, y, 0.01, 0, 7); fillInk(g, '#d9c9a8', 0.004); }
        if (!side) { g.beginPath(); g.moveTo(-0.13, top + 0.16); g.lineTo(-0.095, top + 0.13); g.lineTo(-0.08, top + 0.16); g.closePath(); fillInk(g, '#f4ead6', 0.004); lineP([[-0.14, top + 0.163], [-0.07, top + 0.163]], 0.005); }
      }
    } else if (L.outfit === 'vest') {
      // cream shirt, mustard sweater vest, bow tie, trousers
      g.fillStyle = L.second; g.fillRect(-0.5, top - 0.1, 1, 0.8);
      band(-0.075, bot + 0.1, L.pants!);
      g.beginPath();
      if (back) { g.rect(-0.5, top + 0.06, 1, -0.075 - top - 0.06); }
      else if (side) { g.moveTo(-0.5, top + 0.06); g.lineTo(0.06, top + 0.05); g.lineTo(0.13, top + 0.2); g.lineTo(0.5, top + 0.2); g.lineTo(0.5, -0.075); g.lineTo(-0.5, -0.075); g.closePath(); }
      else { g.moveTo(-0.5, top + 0.06); g.lineTo(-0.07, top + 0.04); g.lineTo(0, top + 0.21); g.lineTo(0.07, top + 0.04); g.lineTo(0.5, top + 0.06); g.lineTo(0.5, -0.07); g.lineTo(0.05, -0.07); g.lineTo(0, -0.04); g.lineTo(-0.05, -0.07); g.lineTo(-0.5, -0.07); g.closePath(); }
      g.fillStyle = L.main; g.fill(); g.lineWidth = thin; g.strokeStyle = INK; g.stroke();
      // knit ribbing
      g.save(); g.clip(); for (let x = -0.3; x < 0.3; x += 0.022) lineP([[x, top], [x, 0]], 0.003, 'rgba(36,23,38,.12)'); g.restore();
      if (!back) {
        const bx = side ? 0.115 : 0;
        if (!side) for (const y of [top + 0.26, top + 0.33, top + 0.4]) { g.beginPath(); g.arc(0, y, 0.009, 0, 7); fillInk(g, '#f4ead6', 0.004); }
        g.beginPath(); g.moveTo(bx, top + 0.045); g.lineTo(bx - 0.05, top + 0.02); g.lineTo(bx - 0.05, top + 0.075); g.closePath(); fillInk(g, L.accent, 0.006);
        g.beginPath(); g.moveTo(bx, top + 0.045); g.lineTo(bx + 0.05, top + 0.02); g.lineTo(bx + 0.05, top + 0.075); g.closePath(); fillInk(g, L.accent, 0.006);
        g.beginPath(); g.arc(bx, top + 0.047, 0.013, 0, 7); fillInk(g, L.accent, 0.005);
      }
      lineP([[-0.5, -0.06], [0.5, -0.06]], 0.016, '#5a3a24'); g.fillStyle = '#e8c060'; if (!back) g.fillRect((side ? 0.1 : 0) - 0.014, -0.069, 0.028, 0.018);
    } else if (L.outfit === 'overalls') {
      // collar of the work shirt
      if (!back) { g.beginPath(); const cx = side ? 0.09 : 0; g.moveTo(cx - 0.08, top + 0.01); g.lineTo(cx - 0.01, top + 0.07); g.lineTo(cx - 0.05, top + 0.09); g.closePath(); fillInk(g, '#f6eedc', 0.006);
        g.beginPath(); g.moveTo(cx + 0.08, top + 0.01); g.lineTo(cx + 0.01, top + 0.07); g.lineTo(cx + 0.05, top + 0.09); g.closePath(); fillInk(g, '#f6eedc', 0.006);
        for (const y of [top + 0.1, top + 0.15]) { g.beginPath(); g.arc(cx, y, 0.008, 0, 7); fillInk(g, '#fff', 0.004); } }
      // plaid hint
      for (let x = -0.3; x < 0.3; x += 0.06) lineP([[x, top], [x, 0]], 0.006, 'rgba(208,83,47,.22)');
      for (let y = top; y < 0; y += 0.06) lineP([[-0.3, y], [0.3, y]], 0.006, 'rgba(208,83,47,.22)');
      band(-0.17, bot + 0.1, L.second);
      const strap = (x0: number, y0: number, x1: number, y1: number) => { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.lineWidth = 0.05; g.strokeStyle = INK; g.stroke(); g.lineWidth = 0.035; g.strokeStyle = L.second; g.stroke(); };
      if (back) { strap(-0.13, top + 0.02, 0.08, -0.17); strap(0.13, top + 0.02, -0.08, -0.17); }
      else {
        const bx = side ? 0.06 : 0, bw = side ? 0.1 : 0.12;
        strap(bx - bw + 0.02, top + 0.19, side ? -0.06 : -0.14, top + 0.0); if (!side) strap(bx + bw - 0.02, top + 0.19, 0.14, top + 0.0);
        g.beginPath(); g.rect(bx - bw, top + 0.17, bw * 2 + (side ? 0.2 : 0), -0.16 - top - 0.17); fillInk(g, L.second, thin);
        g.beginPath(); g.rect(bx - 0.055, top + 0.23, 0.11, 0.08); g.setLineDash([0.008, 0.007]); g.lineWidth = 0.004; g.strokeStyle = '#e8c060'; g.stroke(); g.setLineDash([]);
        for (const x of side ? [bx - bw + 0.02] : [bx - bw + 0.02, bx + bw - 0.02]) { g.beginPath(); g.arc(x, top + 0.19, 0.014, 0, 7); fillInk(g, L.accent, 0.005); }
        if (!side) lineP([[0, -0.1], [0, bot]], 0.005, 'rgba(36,23,38,.45)');
      }
    } else if (L.outfit === 'dress') {
      if (L.dots) { g.fillStyle = L.dots; let r = 0; for (let y = top + 0.03; y < bot; y += 0.055, r++) for (let x = -0.33 + (r % 2) * 0.0325; x < 0.34; x += 0.065) { g.beginPath(); g.arc(x, y, 0.0085, 0, 7); g.fill(); } }
      // belt
      g.fillStyle = L.accent; g.fillRect(-0.5, -0.215, 1, 0.032); lineP([[-0.5, -0.215], [0.5, -0.215]], 0.006); lineP([[-0.5, -0.183], [0.5, -0.183]], 0.006);
      if (!back) { g.beginPath(); g.rect((side ? 0.1 : 0) - 0.022, -0.222, 0.044, 0.046); fillInk(g, '#f2e3c0', 0.005); }
      else { g.beginPath(); g.ellipse(-0.035, -0.2, 0.035, 0.02, 0.3, 0, 7); fillInk(g, L.accent, 0.005); g.beginPath(); g.ellipse(0.035, -0.2, 0.035, 0.02, -0.3, 0, 7); fillInk(g, L.accent, 0.005); }
      // skirt pleats + hem
      for (const x of [-0.12, -0.04, 0.04, 0.12]) lineP([[x * 0.8, -0.16], [x * 1.25, bot - 0.02]], 0.004, 'rgba(36,23,38,.28)');
      g.beginPath(); for (let x = -0.3; x <= 0.3; x += 0.03) g.lineTo(x, bot - 0.04 + Math.sin(x * 100) * 0.006); g.lineWidth = 0.005; g.strokeStyle = 'rgba(36,23,38,.4)'; g.stroke();
      // collar
      if (!back) {
        const cx = side ? 0.08 : 0;
        const petal = (s: number) => { g.beginPath(); g.moveTo(cx, top + 0.03); g.quadraticCurveTo(cx + s * 0.1, top + 0.0, cx + s * 0.11, top + 0.055); g.quadraticCurveTo(cx + s * 0.07, top + 0.11, cx, top + 0.06); g.closePath(); fillInk(g, L.second, 0.0065);
          if (L.lace) { for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(cx + s * (0.02 + k * 0.026), top + 0.085 - k * 0.006, 0.011, 0, Math.PI); g.lineWidth = 0.004; g.strokeStyle = INK; g.stroke(); } } };
        if (!side) petal(-1); petal(1);
        if (L.lace) { g.beginPath(); g.ellipse(cx + (side ? 0.03 : 0), top + 0.11, 0.022, 0.028, 0, 0, 7); fillInk(g, L.accent, 0.005); g.beginPath(); g.ellipse(cx + (side ? 0.03 : 0), top + 0.11, 0.011, 0.015, 0, 0, 7); g.fillStyle = '#fff6e0'; g.fill(); }
        else for (const y of [top + 0.13, top + 0.19, top + 0.25]) { g.beginPath(); g.arc(cx + (side ? 0.04 : 0), y, 0.009, 0, 7); fillInk(g, L.second, 0.004); }
      } else { g.beginPath(); g.ellipse(0, top + 0.02, 0.09, 0.04, 0, 0, Math.PI); fillInk(g, L.second, 0.006); }
    } else if (L.outfit === 'kid') {
      // striped shirt, shorts, suspenders
      for (let y = top + 0.04; y < -0.1; y += 0.07) { g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(-0.5, y, 1, 0.025); }
      band(-0.12, bot + 0.1, L.second);
      const sus = (x0: number, x1: number) => { g.beginPath(); g.moveTo(x0, top); g.lineTo(x1, -0.12); g.lineWidth = 0.032; g.strokeStyle = INK; g.stroke(); g.lineWidth = 0.02; g.strokeStyle = L.accent; g.stroke(); };
      if (back) { sus(-0.12, 0.08); sus(0.12, -0.08); }
      else if (side) sus(0.0, 0.07);
      else { sus(-0.1, -0.085); sus(0.1, 0.085); for (const x of [-0.085, 0.085]) { g.beginPath(); g.arc(x, -0.12, 0.012, 0, 7); fillInk(g, '#f2e3c0', 0.004); } }
    } else costume(g, L, view, top, bot, lineP, band);
    g.restore();
    celBand(g, P, 0.035, -0.02);
    g.beginPath(); P(); inkS(g);
    costumeOver(g, L, view, top, bot);
  });
}

// ---------- head (anchor = head centre); hair painted into the head texture ----------
function hairFront(g: G, L: Look, rx: number, ry: number) {
  const st = L.hairStyle, col = L.hair;
  g.beginPath(); hairFront2(g, L, rx, ry); g.fillStyle = col; g.fill();
  const P = () => hairFront2(g, L, rx, ry);
  celBand(g, P, 0.03, 0.02, '#c9bccc'); g.beginPath(); P(); inkS(g);
  // strands
  g.lineWidth = 0.0055; g.strokeStyle = 'rgba(36,23,38,.55)';
  const SC = 'rgba(36,23,38,.55)';   // SHAPE: strands are tapered brush strokes that follow the swoop
  if (st === 'part' || st === 'slick' || st === 'kid') { brush(g, [-rx * 0.26, -ry * 0.86], [rx * 0.25, -ry * 0.82], [rx * 0.62, -ry * 0.48], 0.002, 0.009, 0.001, SC); brush(g, [-rx * 0.05, -ry * 1.0], [rx * 0.5, -ry * 0.92], [rx * 0.86, -ry * 0.55], 0.002, 0.007, 0.001, SC); }
  if (st === 'slick') { g.beginPath(); g.moveTo(-rx * 0.5, -ry * 0.85); g.quadraticCurveTo(0, -ry * 1.05, rx * 0.5, -ry * 0.88); g.lineWidth = 0.012; g.strokeStyle = 'rgba(255,255,255,.35)'; g.stroke(); }
  if (st === 'bob' || st === 'wave' || st === 'bun') { brush(g, [rx * 0.22, -ry * 0.82], [-rx * 0.35, -ry * 0.75], [-rx * 0.85, -ry * 0.2], 0.002, 0.008, 0.001, SC); brush(g, [rx * 0.32, -ry * 0.8], [rx * 0.8, -ry * 0.7], [rx * 0.98, -ry * 0.15], 0.002, 0.007, 0.001, SC); }
  if (st === 'wave') { g.lineWidth = 0.007; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * rx * 1.05, -ry * 0.1); g.quadraticCurveTo(s * rx * 0.92, ry * 0.05, s * rx * 1.08, ry * 0.2); g.quadraticCurveTo(s * rx * 1.2, ry * 0.32, s * rx * 1.0, ry * 0.45); g.stroke(); } }
  if (st === 'kid') { for (const [x, a] of [[-0.3, -0.5], [0.0, 0], [0.32, 0.5]]) { g.save(); g.translate(rx * x, -ry * 1.04); g.rotate(a); g.beginPath(); g.moveTo(-0.025, 0.02); g.lineTo(0.0, -0.05); g.lineTo(0.025, 0.02); g.closePath(); fillInk(g, col, 0.009); g.restore(); } }
}
// path-only twin of hairFront (for the cel band + outline)
function hairFront2(g: G, L: Look, rx: number, ry: number) {
  const st = L.hairStyle;
  if (st === 'bob' || st === 'wave') {
    g.moveTo(-rx * 1.14, ry * 0.5); g.quadraticCurveTo(-rx * 1.24, -ry * 0.2, -rx * 1.06, -ry * 0.25);
    g.ellipse(0, -ry * 0.1, rx * 1.08, ry * 1.02, 0, Math.PI * 1.03, Math.PI * 1.97);
    g.quadraticCurveTo(rx * 1.24, -ry * 0.2, rx * 1.14, ry * 0.5); g.lineTo(rx * 1.24, ry * 0.66); g.quadraticCurveTo(rx * 0.98, ry * 0.6, rx * 0.8, ry * 0.46);
    g.quadraticCurveTo(rx * 0.84, -ry * 0.05, rx * 0.6, -ry * 0.48); g.lineTo(rx * 0.28, -ry * 0.74);   // SHAPE: side part notch + swept bang
    g.quadraticCurveTo(-rx * 0.1, -ry * 0.36, -rx * 0.68, -ry * 0.28); g.quadraticCurveTo(-rx * 0.86, -ry * 0.05, -rx * 0.8, ry * 0.46);
    g.quadraticCurveTo(-rx * 0.98, ry * 0.6, -rx * 1.24, ry * 0.66); g.lineTo(-rx * 1.14, ry * 0.5);
  } else if (st === 'bun') {
    g.moveTo(-rx * 1.0, -ry * 0.02); g.ellipse(0, -ry * 0.06, rx * 1.04, ry * 1.0, 0, Math.PI * 1.0, Math.PI * 2.0);
    g.quadraticCurveTo(rx * 0.95, -ry * 0.5, rx * 0.45, -ry * 0.55); g.quadraticCurveTo(rx * 0.12, -ry * 0.6, 0, -ry * 0.78);
    g.quadraticCurveTo(-rx * 0.12, -ry * 0.6, -rx * 0.45, -ry * 0.55); g.quadraticCurveTo(-rx * 0.95, -ry * 0.5, -rx * 1.0, -ry * 0.02);
  } else {
    // SHAPE: off-centre parting (x = -0.3 rx) with a sharp notch, a fringe that swoops to a pointed lock at the right temple,
    // a short pointed lock left of the part and pointed sideburns (was a symmetric rounded scallop)
    // FACES: under a hat the sides stop high (short pointed sideburn) -> no "wig / ear-muff" flaps below the brim
    const hi = st === 'slick' ? 0.08 : L.hat ? 0.24 : 0, k = st === 'kid' ? 1.06 : 1.03;
    g.moveTo(-rx * 1.0, ry * (0.06 - hi)); g.lineTo(-rx * k, -ry * 0.08); g.ellipse(0, -ry * 0.08, rx * k, ry * k, 0, Math.PI * 1.0, Math.PI * 2.0);
    g.lineTo(rx * 0.99, ry * (0.04 - hi)); g.quadraticCurveTo(rx * 0.9, -ry * (0.2 + hi), rx * 0.8, -ry * (0.36 + hi));
    g.quadraticCurveTo(rx * 0.35, -ry * (0.34 + hi), -rx * 0.14, -ry * (0.6 + hi));
    g.lineTo(-rx * 0.3, -ry * (0.76 + hi));
    g.quadraticCurveTo(-rx * 0.4, -ry * (0.6 + hi), -rx * 0.52, -ry * (0.47 + hi));
    g.quadraticCurveTo(-rx * 0.66, -ry * (0.62 + hi), -rx * 0.84, -ry * (0.5 + hi));
    g.quadraticCurveTo(-rx * 0.92, -ry * (0.25 + hi), -rx * 1.0, ry * (0.06 - hi));
  }
  g.closePath();
}
/** side view: hair covers top + back (face points +x); back view: hair covers everything but the nape */
function hairSideBack(g: G, L: Look, rx: number, ry: number, view: View) {
  const P = () => {
    if (view === 'back') {
      if (L.hairStyle === 'bob' || L.hairStyle === 'wave') { g.moveTo(-rx * 1.14, ry * 0.5); g.ellipse(0, -ry * 0.08, rx * 1.12, ry * 1.04, 0, Math.PI * 0.85, Math.PI * 2.15); g.lineTo(rx * 0.5, ry * 0.42); g.lineTo(0, ry * 0.56); g.lineTo(-rx * 0.5, ry * 0.42); g.closePath(); }
      else { // FACES: RC back of head = white ball under a dark hair CAP: lower edge at ear height with a pointed nape, crown whorl
        const lo = L.hat ? 0.36 : 0.4;   // rounded hairline below the equator, short point at the nape (no up-notch -> no "mask")
        g.moveTo(-rx * 1.0, ry * lo); g.ellipse(0, -ry * 0.04, rx * 1.04, ry * 1.0, 0, Math.PI * 0.97, Math.PI * 2.03);
        g.quadraticCurveTo(rx * 0.6, ry * (lo + 0.24), rx * 0.12, ry * (lo + 0.3)); g.lineTo(0, ry * (lo + 0.38)); g.lineTo(-rx * 0.12, ry * (lo + 0.3));
        g.quadraticCurveTo(-rx * 0.6, ry * (lo + 0.24), -rx * 1.0, ry * lo); }
    } else {
      const long = L.hairStyle === 'bob' || L.hairStyle === 'wave';
      g.moveTo(rx * 0.55, -ry * 0.82);
      g.quadraticCurveTo(rx * 0.1, -ry * 0.45, -rx * 0.12, -ry * 0.2);
      g.quadraticCurveTo(-rx * 0.3, long ? ry * 0.3 : ry * 0.05, long ? -rx * 0.3 : -rx * 0.45, long ? ry * 0.7 : ry * 0.6);
      if (long) g.quadraticCurveTo(-rx * 1.1, ry * 0.75, -rx * 1.07, 0);
      else { g.lineTo(-rx * 0.86, ry * 0.56); g.quadraticCurveTo(-rx * 1.02, ry * 0.3, -rx * 1.07, 0); }   // SHAPE: pointed nape
      g.ellipse(0, -ry * 0.04, rx * 1.07, ry * 1.04, 0, Math.PI, Math.PI * 1.72);
      g.lineTo(rx * 0.9, -ry * 0.6); g.quadraticCurveTo(rx * 0.7, -ry * 0.72, rx * 0.55, -ry * 0.82);   // SHAPE: forelock tip
    }
    g.closePath();
  };
  g.beginPath(); P(); g.fillStyle = L.hair; g.fill(); celBand(g, P, 0.03, 0.02, '#c9bccc'); g.beginPath(); P(); inkS(g);
  g.lineWidth = 0.0055; g.strokeStyle = 'rgba(36,23,38,.5)';
  if (view === 'back') { brush(g, [rx * 0.05, -ry * 0.75], [-rx * 0.2, -ry * 0.55], [-rx * 0.1, -ry * 0.3], 0.002, 0.008, 0.001, 'rgba(255,255,255,.22)'); return; }   // FACES: parting/whorl highlight
  g.beginPath(); g.moveTo(-rx * 0.2, -ry * 0.8); g.quadraticCurveTo(-rx * 0.7, -ry * 0.6, -rx * 0.8, -ry * 0.1); g.stroke();
}
/** face skin variants baked into the head texture (hair is painted on top, so floods never cover hair) */
export type Skin = {flood?: string; lvl?: number; ph?: number; pale?: boolean; green?: boolean; soot?: boolean; spikes?: boolean; dark?: number};
const skinKey = (k?: Skin) => !k ? '' : [k.flood ? `f${k.flood}${(k.lvl ?? 1).toFixed(2)}p${k.ph ?? 0}d${(k.dark ?? 0).toFixed(1)}` : '', k.pale ? 'P' : '', k.green ? 'G' : '', k.soot ? 'S' : '', k.spikes ? 'K' : ''].join('');
const BIGHAIR = (L: Look) => L.hairStyle === 'curls' || L.hairStyle === 'bigwig' || L.hairStyle === 'ringlets' || L.hairStyle === 'powder';
export function headTex(who: Who, view: View, sk?: Skin): PartTex {
  const L0 = LOOKS[who], L = sk?.soot ? {...L0, hair: shade(L0.hair, -0.35)} : L0, k = L.headK ?? 1, rx = SK.RX * k, ry = SK.RY * k, big = BIGHAIR(L);
  const W = big ? 3.6 : 2.8, H = big ? (L.hairStyle === 'powder' ? 4.0 : 4.0) : 3.0, AY = big ? 1.75 : 1.6;
  return mk(`head:${who}:${view}${skinKey(sk)}`, rx * W, ry * H, rx * W / 2, ry * AY, 1150, (g) => {
    // hair behind the head (bun, bob volume, wigs)
    if (L.hairStyle === 'bun') { const bx = view === 'side' ? -rx * 0.75 : 0, by = view === 'side' ? -ry * 0.75 : -ry * 1.02; g.beginPath(); g.arc(bx, by, 0.075 * k, 0, 7); fillInk(g, L.hair);
      g.beginPath(); g.arc(bx, by, 0.045 * k, 0.5, 2.6); g.lineWidth = 0.005; g.strokeStyle = 'rgba(36,23,38,.5)'; g.stroke(); }
    if (big) wigBack(g, L, rx, ry, view);
    const hp = headPts(who, view, rx, ry), P = () => poly(g, hp), S = SHAPES[who];
    inkUnder(g, P);
    g.beginPath(); P(); g.fillStyle = sk?.pale ? '#e6e9f0' : FACE; g.fill();   // FACES: near-white ball for everybody
    if (sk?.flood || sk?.green || sk?.soot) { g.save(); g.beginPath(); P(); g.clip(); faceSkin(g, sk, rx * S.w, ry * S.h); g.restore(); }
    celBand(g, P, 0.03, -0.035, '#ebe7ee');               // FACES: barely-there cel band (RC faces stay white)
    g.beginPath(); P(); inkS(g);
    if (sk?.spikes || sk?.soot) hairSpikes(g, L, rx, ry, !!sk?.soot);
    if (view === 'front') { if (big || L.hairStyle === 'wispy') wigFront(g, L, rx, ry); else if (!(sk?.spikes || sk?.soot)) hairFront(g, L, rx, ry); }
    else if (big || L.hairStyle === 'wispy') wigFront(g, L, rx, ry, view); else if (!(sk?.spikes || sk?.soot) || view === 'back') hairSideBack(g, L, rx, ry, view);
    if (view === 'side') { g.beginPath(); ell(g, -rx * 0.18, ry * 0.12, 0.03 * k, 0.042 * k); fillInk(g, L.skin, 0.009); g.beginPath(); g.arc(-rx * 0.18, ry * 0.12, 0.016 * k, -1.2, 1.2); g.lineWidth = 0.005; g.stroke(); }
    if (view === 'back' && !big && L.hairStyle !== 'bob' && L.hairStyle !== 'wave') for (const sx of [-1, 1]) { g.beginPath(); ell(g, sx * rx * 1.0, ry * 0.12, 0.028 * k, 0.04 * k); fillInk(g, FACE, 0.009); }   // FACES: ears = "back of the head" cue
    if (view === 'back' && !big) { g.beginPath(); g.moveTo(-0.05, ry * 0.86); g.quadraticCurveTo(0, ry * 0.68, 0.05, ry * 0.75); g.lineWidth = 0.005; g.strokeStyle = 'rgba(36,23,38,.4)'; g.stroke(); }
  });
}
/** flood (rising liquid colour with a wavy top + bubbles), fear-green gloom, soot */
function faceSkin(g: G, sk: Skin, rx: number, ry: number) {
  if (sk.flood) {
    const lvl = sk.lvl ?? 1, ph = (sk.ph ?? 0) * 1.57, yTop = ry * 1.02 - lvl * (ry * 2.15), col = sk.dark ? shade(sk.flood, -0.25 * sk.dark) : sk.flood;
    g.beginPath(); g.moveTo(-rx * 1.3, ry * 1.3);
    for (let x = -rx * 1.3; x <= rx * 1.3; x += 0.01) g.lineTo(x, yTop + 0.009 * Math.sin(x * 38 + ph) + 0.005 * Math.sin(x * 71 - ph * 1.7));
    g.lineTo(rx * 1.3, ry * 1.3); g.closePath(); g.fillStyle = col; g.fill();
    // darker band just under the surface + shading low on the chin
    g.save(); g.clip(); g.beginPath(); ell(g, rx * 0.25, ry * 0.95, rx * 1.1, ry * 0.35); g.fillStyle = 'rgba(30,0,40,.12)'; g.fill(); g.restore();
    rs = 9; const n = 6;
    for (let i = 0; i < n; i++) { const bx = (rnd() * 1.6 - 0.8) * rx, by0 = ry * (0.2 + rnd() * 0.8), rr = 0.006 + rnd() * 0.01, by = by0 - ((sk.ph ?? 0) * 0.02 + i * 0.013) % (ry * 0.6);
      if (by < yTop + 0.02) continue; g.beginPath(); g.arc(bx, by, rr, 0, 7); g.lineWidth = 0.0035; g.strokeStyle = 'rgba(255,255,255,.55)'; rawInk++; g.stroke(); rawInk--; }
  }
  if (sk.green) {
    const gr = g.createLinearGradient(0, -ry, 0, ry * 0.15); gr.addColorStop(0, 'rgba(96,150,110,.78)'); gr.addColorStop(1, 'rgba(96,150,110,0)');
    g.fillStyle = gr; g.fillRect(-rx * 1.3, -ry * 1.3, rx * 2.6, ry * 1.5);
    for (let i = -3; i <= 3; i++) { const x = i * rx * 0.16; g.beginPath(); g.moveTo(x, -ry * 0.95 + Math.abs(i) * 0.02); g.lineTo(x, -ry * 0.42 + (i % 2) * 0.03); g.lineWidth = 0.007; g.strokeStyle = 'rgba(40,40,90,.55)'; rawInk++; g.stroke(); rawInk--; }
  }
  if (sk.soot) {
    // round 4: comic SINGE marks, never a dark face. The face stays white; 4 irregular grey-brown smudges
    // (forehead, both cheeks, nose tip) at 35-55 % opacity covering < 30 % of the face, plus a few small specks.
    const smudge = (x: number, y: number, r: number, a: number, seed: number) => {
      rs = seed; g.save(); g.translate(x, y); g.beginPath();
      for (let i = 0; i <= 10; i++) { const t = i / 10 * 6.283, rr = r * (0.7 + 0.45 * rnd()); g.lineTo(Math.cos(t) * rr * 1.25, Math.sin(t) * rr * 0.8); }
      g.closePath(); const gr = g.createRadialGradient(0, 0, 0, 0, 0, r * 1.3); gr.addColorStop(0, `rgba(96,78,66,${a})`); gr.addColorStop(0.7, `rgba(96,78,66,${a * 0.8})`); gr.addColorStop(1, 'rgba(96,78,66,0)');
      g.fillStyle = gr; g.fill(); g.restore(); };
    smudge(-rx * 0.35, -ry * 0.55, 0.05, 0.45, 3); smudge(-rx * 0.62, ry * 0.25, 0.042, 0.5, 7); smudge(rx * 0.58, ry * 0.32, 0.038, 0.4, 11); smudge(rx * 0.05, ry * 0.1, 0.018, 0.55, 13);
    rs = 21; g.fillStyle = 'rgba(60,46,40,.75)'; for (let i = 0; i < 7; i++) { g.beginPath(); g.arc((rnd() * 1.6 - 0.8) * rx, (rnd() * 1.5 - 0.75) * ry, 0.004 + rnd() * 0.004, 0, 7); g.fill(); }
  }
}
/** hair standing on end (fright) / frizzled smoking hair (soot): a crown of spikes */
function hairSpikes(g: G, L: Look, rx: number, ry: number, frizz: boolean) {
  const col = L.hair, N = 9;   // singed = the character's own hair, darkened (never black-face)
  const P = () => {
    g.moveTo(-rx * 0.98, -ry * 0.05);
    for (let i = 0; i <= N; i++) { const a = Math.PI * (1.02 + 0.96 * i / N), r0 = 1.0, x0 = Math.cos(a) * rx * r0, y0 = Math.sin(a) * ry * r0;
      const am = Math.PI * (1.02 + 0.96 * (i + 0.5) / N), len = (frizz ? 0.13 : 0.17) * (0.75 + 0.5 * (((i * 37) % 7) / 7)), tip: Pt = [Math.cos(am) * (rx + len) + (frizz ? ((i % 2) * 2 - 1) * 0.02 : 0), Math.sin(am) * (ry + len) - (frizz ? 0 : 0.03)];
      g.lineTo(x0, y0); if (i < N) g.lineTo(...tip); }
    g.lineTo(rx * 0.98, -ry * 0.05); g.quadraticCurveTo(0, -ry * 0.55, -rx * 0.98, -ry * 0.05); g.closePath(); };
  inkUnder(g, P); g.beginPath(); P(); g.fillStyle = col; g.fill(); celBand(g, P, 0.03, 0.02, '#c9bccc'); g.beginPath(); P(); inkS(g);
}
/** union-of-circles hair (curly wigs, ringlets): ink disc layer, base colour, per-curl highlight + curl stroke */
function curls(g: G, cs: [number, number, number][], col: string, curl = true, sh = -0.22, ink = 0.62) {
  rawInk++;
  g.fillStyle = INK; for (const [x, y, r] of cs) { g.beginPath(); g.arc(x + INK_DX * 0.5, y + INK_DY * 0.5, r + OUT * ink, 0, 7); g.fill(); }
  g.fillStyle = shade(col, sh); for (const [x, y, r] of cs) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  g.fillStyle = col; for (const [x, y, r] of cs) { g.beginPath(); g.arc(x + r * 0.16, y - r * 0.16, r * 0.8, 0, 7); g.fill(); }
  if (curl) { g.strokeStyle = shade(col, -0.45); g.lineWidth = 0.004; for (const [x, y, r] of cs) { g.beginPath(); g.arc(x + r * 0.05, y + r * 0.05, r * 0.45, 0.6, 3.4); g.stroke(); } }
  rawInk--;
}
function wigBack(g: G, L: Look, rx: number, ry: number, view: View) {
  const st = L.hairStyle, cs: [number, number, number][] = [], side = view === 'side';
  if (st === 'curls' || st === 'bigwig') {
    const B = st === 'bigwig', wx = B ? 1.3 : 1.08, low = B ? 1.55 : 1.3, r = (B ? 0.072 : 0.058);
    for (let i = 0; i <= 12; i++) { const a = Math.PI * (1.0 + i / 12); cs.push([Math.cos(a) * rx * (wx - 0.05) + (side ? -rx * 0.15 : 0), Math.sin(a) * ry * (B ? 1.12 : 0.98) - (B ? 0.03 : 0), r * 1.05]); }
    for (const sx of side ? [-1] : [-1, 1]) for (let j = 0; j <= 6; j++) { const t = j / 6; cs.push([sx * rx * (wx - 0.08 * t) + (side ? -rx * 0.05 : 0), ry * (-0.1 + t * low), r * (1.05 - 0.15 * t)]); cs.push([sx * rx * (wx - 0.38 - 0.05 * t) + (side ? -rx * 0.1 : 0), ry * (0.15 + t * (low - 0.12)), r * 0.95]); }
    if (side) for (let j = 0; j <= 6; j++) cs.push([-rx * (0.55 + 0.1 * Math.sin(j)), ry * (0.0 + j * 0.22), r]);
  } else if (st === 'ringlets') {
    for (let i = 0; i <= 10; i++) { const a = Math.PI * (1.0 + i / 10); cs.push([Math.cos(a) * rx * 1.0, Math.sin(a) * ry * 0.98, 0.05]); }
    cs.push([side ? -rx * 0.8 : 0, -ry * 0.82, 0.075]);   // back bun
  } else if (st === 'powder') { periwigBack(g, L, rx, ry, view); return; }
  if (cs.length) curls(g, cs, L.hair, true);
}
/** front hair for wigs / long hair / wispy: top cap with a centre part + side curtains that frame (never cover) the face */
function wigFront(g: G, L: Look, rx: number, ry: number, view: View = 'front') {
  const st = L.hairStyle, side = view === 'side', back = view === 'back';
  if (st === 'wispy') {   // balding: messy grey tufts above the ears + a 3-hair comb-over + a crown tuft
    const col = L.hair;
    const cs: [number, number, number][] = [];
    for (const sx of side ? [-1] : [-1, 1]) { const x0 = sx * rx * 0.98; cs.push([x0, -ry * 0.18, 0.04], [x0 + sx * 0.035, -ry * 0.32, 0.036], [x0 + sx * 0.012, -ry * 0.48, 0.03], [x0 + sx * 0.05, -ry * 0.12, 0.028], [x0 - sx * 0.01, -ry * 0.02, 0.026]); }
    curls(g, cs, col, true, -0.18);
    if (!back) { const c2 = shade(col, -0.4); brush(g, [-rx * 0.45, -ry * 0.8], [-rx * 0.05, -ry * 1.08], [rx * 0.4, -ry * 0.84], 0.005, 0.008, 0.002, c2); brush(g, [-rx * 0.3, -ry * 0.88], [rx * 0.05, -ry * 1.1], [rx * 0.3, -ry * 0.95], 0.004, 0.006, 0.001, c2);
      brush(g, [rx * 0.02, -ry * 1.0], [rx * 0.1, -ry * 1.24], [-rx * 0.1, -ry * 1.3], 0.006, 0.008, 0.001, c2); brush(g, [rx * 0.04, -ry * 1.0], [rx * 0.2, -ry * 1.18], [rx * 0.12, -ry * 1.3], 0.005, 0.007, 0.001, c2); }
    return;
  }
  const col = L.hair;
  // top cap
  const hi = L.hat ? 0.12 : 0;
  const cap = () => {
    if (back) { g.moveTo(-rx * 1.02, ry * 0.1); g.ellipse(0, -ry * 0.04, rx * 1.04, ry * 1.0, 0, Math.PI * 0.97, Math.PI * 2.03); g.lineTo(rx * 0.9, ry * 0.5); g.lineTo(-rx * 0.9, ry * 0.5); g.closePath(); return; }
    g.moveTo(-rx * 1.0, ry * (0.05 - hi)); g.ellipse(0, -ry * 0.06, rx * 1.03, ry * 1.02, 0, Math.PI * 1.0, Math.PI * 2.0);
    g.lineTo(rx * 0.98, ry * (0.05 - hi)); g.quadraticCurveTo(rx * 0.86, -ry * 0.42, rx * 0.12, -ry * 0.6); g.lineTo(0, -ry * 0.72);   // centre part
    g.lineTo(-rx * 0.12, -ry * 0.6); g.quadraticCurveTo(-rx * 0.86, -ry * 0.42, -rx * 1.0, ry * (0.05 - hi)); g.closePath();
  };
  const sideCap = () => { g.moveTo(rx * 0.5, -ry * 0.85); g.quadraticCurveTo(rx * 0.05, -ry * 0.45, -rx * 0.2, -ry * 0.1); g.lineTo(-rx * 0.5, ry * 0.4); g.lineTo(-rx * 1.05, ry * 0.2); g.ellipse(0, -ry * 0.04, rx * 1.06, ry * 1.04, 0, Math.PI * 1.05, Math.PI * 1.72); g.lineTo(rx * 0.85, -ry * 0.6); g.closePath(); };
  const C = side ? sideCap : cap;
  if (st === 'powder') { periwigFront(g, L, rx, ry, view); return; }
  g.beginPath(); C(); g.fillStyle = col; g.fill(); celBand(g, C, 0.03, 0.02, '#c9bccc'); g.beginPath(); C(); inkS(g);
  if (!back && !side) { brush(g, [-rx * 0.1, -ry * 0.65], [-rx * 0.6, -ry * 0.6], [-rx * 0.85, -ry * 0.15], 0.002, 0.008, 0.001, 'rgba(255,255,255,.25)'); brush(g, [rx * 0.1, -ry * 0.65], [rx * 0.55, -ry * 0.62], [rx * 0.82, -ry * 0.2], 0.002, 0.006, 0.001, 'rgba(36,23,38,.45)'); }
  // side curtains of curls (front view frame the face; side view hang behind the ear)
  const cs: [number, number, number][] = [];
  if (st === 'curls' || st === 'bigwig') {
    const B = st === 'bigwig', r = B ? 0.066 : 0.054, low = B ? 1.5 : 1.22;
    for (const sx of side ? [-1] : back ? [-1, 1] : [-1, 1]) for (let j = 0; j <= 6; j++) { const t = j / 6, x = sx * rx * ((side ? 0.55 : 0.96) + (B ? 0.14 : 0.06) * Math.sin(t * 3) + (back ? -0.3 * t : 0)), y = ry * (-0.08 + t * low);
      cs.push([x, y, r * (1 - 0.12 * t)]); if (B || j % 2 === 0) cs.push([x + sx * r * 0.9, y + r * 0.4, r * 0.9]); }
    if (B && !side) for (let i = 0; i <= 6; i++) { const a = Math.PI * (1.15 + 0.7 * i / 6); cs.push([Math.cos(a) * rx * 0.9, Math.sin(a) * ry * 1.02 - 0.03, 0.06]); }
  } else if (st === 'ringlets') {
    for (const sx of side ? [-1] : [-1, 1]) for (let c = 0; c < 2; c++) for (let j = 0; j < 5; j++) cs.push([sx * rx * ((side ? 0.6 : 1.0) + c * 0.13) + (j % 2 ? 0.008 : -0.008), ry * (0.02 + j * 0.16 + c * 0.1), 0.036 - j * 0.002]);
  }
  if (cs.length) curls(g, cs, col);
}
/** hats: anchor = head centre (same frame as the head texture) */
export type HatOver = {hat?: HatKind | 'none'; plume?: string | false};
export function hatTex(who: Who, view: View, o?: HatOver): PartTex | null {
  const L0 = LOOKS[who], L: Look = !o ? L0 : {...L0, ...(o.hat ? {hat: o.hat === 'none' ? undefined : o.hat} : {}), ...(o.plume !== undefined ? {plume: o.plume || ''} : {})};
  if (!L.hat) return null;
  const k = L.headK ?? 1, rx = SK.RX * k, ry = SK.RY * k, col = L.hatCol!, band = L.hatBand ?? INK, by0 = -ry * 0.58;
  const sd = view === 'side' ? 1 : 0;
  // SHAPE: hats sit askew (front: per-character tilt; side: brim snapped down at the front), brims are lenses with pointed,
  // up-turned tips (was flat ellipses), crowns are tapered with a pinch (was rounded domes)
  const tilt = view === 'side' ? (L.hat === 'cloche' ? 0.04 : 0.07) : view === 'back' ? -SHAPES[who].tilt : SHAPES[who].tilt;
  return mk(`hat:${who}:${view}:${L.hat}:${L.plume ?? ''}`, rx * 3.6, ry * 3.3, rx * 1.8, ry * 2.45, 1100, (g) => {
    const by = L.hat === 'cloche' ? by0 - 0.025 : L.hat === 'cap' ? by0 + 0.01 : by0;
    g.translate(0, by); g.rotate(tilt); g.translate(0, -by);
    /** brim lens: pointed tips lifted by `up`; half = front (lower) half only */
    const lens = (cx: number, hw: number, th: number, up: number, half: boolean) => {
      g.beginPath(); g.moveTo(cx - hw, by - up);
      if (!half) g.quadraticCurveTo(cx, by - th * 1.9, cx + hw, by - up); else g.quadraticCurveTo(cx, by + th * 0.1, cx + hw, by - up);
      g.quadraticCurveTo(cx, by + th * 2.1, cx - hw, by - up); g.closePath(); fillInk(g, col);
    };
    if (L.hat === 'fedora') {
      lens(sd * 0.03, rx * 1.42, 0.036, 0.03, false);
      const C = () => { g.moveTo(-rx * 0.78, by); g.lineTo(-rx * 0.68, by - 0.15); g.quadraticCurveTo(-rx * 0.56, by - 0.205, -rx * 0.22, by - 0.19); g.lineTo(-rx * 0.02, by - 0.155);
        g.lineTo(rx * 0.2, by - 0.195); g.quadraticCurveTo(rx * 0.58, by - 0.205, rx * 0.7, by - 0.15); g.lineTo(rx * 0.8, by); g.closePath(); };
      inkUnder(g, C, 0.6);
      g.beginPath(); C(); g.fillStyle = col; g.fill(); celBand(g, C, 0.04, 0.0, '#c8bccf');
      g.save(); g.beginPath(); C(); g.clip(); g.fillStyle = band; g.beginPath(); g.moveTo(-rx, by - 0.05); g.lineTo(rx, by - 0.058); g.lineTo(rx, by - 0.008); g.lineTo(-rx, by - 0.008); g.closePath(); g.fill(); g.restore();
      g.beginPath(); C(); inkS(g);
      brush(g, [-rx * 0.12, by - 0.17], [-rx * 0.06, by - 0.13], [-rx * 0.02, by - 0.11], 0.002, 0.007, 0.001);
      lens(sd * 0.03, rx * 1.42, 0.036, 0.03, true);
    } else if (L.hat === 'boater') {
      lens(sd * 0.02, rx * 1.34, 0.032, 0.012, false);
      const C = () => { g.moveTo(-rx * 0.74, by); g.lineTo(-rx * 0.66, by - 0.125); g.lineTo(rx * 0.66, by - 0.125); g.lineTo(rx * 0.74, by); g.closePath(); };
      inkUnder(g, C, 0.6);
      g.beginPath(); C(); g.fillStyle = col; g.fill(); g.save(); g.beginPath(); C(); g.clip(); g.fillStyle = band; g.fillRect(-rx, by - 0.062, rx * 2, 0.042);
      g.lineWidth = 0.004; g.strokeStyle = 'rgba(122,59,34,.45)'; for (let x = -rx * 0.7; x < rx * 0.7; x += 0.02) { g.beginPath(); g.moveTo(x, by - 0.125); g.lineTo(x + 0.01, by - 0.062); g.stroke(); } g.restore();
      g.beginPath(); C(); inkS(g); g.beginPath(); ell(g, 0, by - 0.125, rx * 0.66, 0.026); fillInk(g, col);
      lens(sd * 0.02, rx * 1.34, 0.032, 0.012, true);
    } else if (L.hat === 'cloche') {
      // bell pulled down on one side (asymmetric hem dipping toward the flower)
      const C = () => { g.moveTo(-rx * 1.12, by + 0.05); g.bezierCurveTo(-rx * 1.2, by - 0.24, rx * 1.14, by - 0.22, rx * 1.14, by + 0.09); g.lineTo(rx * 1.22, by + 0.13);
        g.quadraticCurveTo(rx * 0.3, by + 0.02, -rx * 1.0, by + 0.09); g.lineTo(-rx * 1.12, by + 0.05); g.closePath(); };
      inkUnder(g, C, 0.6);
      g.beginPath(); C(); g.fillStyle = col; g.fill(); celBand(g, C, 0.04, 0.02, '#c8bccf');
      g.save(); g.beginPath(); C(); g.clip(); g.beginPath(); g.moveTo(-rx * 1.2, by + 0.01); g.quadraticCurveTo(0, by - 0.06, rx * 1.2, by + 0.05); g.lineWidth = 0.035; g.strokeStyle = band; g.stroke(); g.restore();
      g.beginPath(); C(); inkS(g);
      const fx = sd ? -rx * 0.45 : rx * 0.62; // flower
      for (let i = 0; i < 5; i++) { const a = i * 1.2566; g.beginPath(); g.arc(fx + Math.cos(a) * 0.022, by - 0.04 + Math.sin(a) * 0.022, 0.019, 0, 7); fillInk(g, '#f2e3c0', 0.005); }
      g.beginPath(); g.arc(fx, by - 0.04, 0.014, 0, 7); fillInk(g, '#f2b234', 0.005);
    } else if (L.hat === 'cap') {
      // crown puffs forward over a pointed peak (side) / a shield-shaped peak (front)
      const C = sd ? () => { g.moveTo(-rx * 1.06, by + 0.02); g.bezierCurveTo(-rx * 1.2, by - 0.2, rx * 1.0, by - 0.23, rx * 1.22, by - 0.01); g.quadraticCurveTo(0, by + 0.05, -rx * 1.06, by + 0.02); g.closePath(); }
        : () => { g.moveTo(-rx * 1.08, by + 0.02); g.bezierCurveTo(-rx * 1.24, by - 0.17, rx * 1.1, by - 0.21, rx * 1.14, by - 0.0); g.quadraticCurveTo(0, by + 0.05, -rx * 1.08, by + 0.02); g.closePath(); };
      inkUnder(g, C, 0.6);
      g.beginPath(); C(); g.fillStyle = col; g.fill(); celBand(g, C, 0.04, 0.02, '#c8bccf');
      g.save(); g.beginPath(); C(); g.clip(); g.lineWidth = 0.004; g.strokeStyle = 'rgba(36,23,38,.35)';
      for (const a of [-0.6, -0.2, 0.2, 0.6]) { g.beginPath(); g.moveTo(sd * rx * 0.1, by - 0.13); g.lineTo(a * rx * 1.4, by + 0.03); g.stroke(); } g.restore();
      g.beginPath(); C(); inkS(g);
      g.beginPath(); g.arc(sd * rx * 0.1, by - 0.13, 0.016, 0, 7); fillInk(g, col, 0.006);
      g.beginPath();
      if (sd) { g.moveTo(rx * 0.2, by + 0.015); g.lineTo(rx * 1.5, by + 0.07); g.quadraticCurveTo(rx * 1.0, by + 0.075, rx * 0.25, by + 0.05); g.closePath(); }
      else { g.moveTo(-rx * 0.8, by + 0.02); g.quadraticCurveTo(0, by - 0.005, rx * 0.8, by + 0.02); g.lineTo(rx * 0.66, by + 0.06); g.quadraticCurveTo(0, by + 0.09, -rx * 0.66, by + 0.06); g.closePath(); }
      fillInk(g, col);
    } else newHat(g, L, view, rx, ry, by, col, band, lens);
  });
}
type Lens = (cx: number, hw: number, th: number, up: number, half: boolean) => void;
/** hats (same frame as hatTex: y down, `by` = brim line) */
function newHat(g: G, L: Look, view: View, rx: number, ry: number, by: number, col: string, band: string, lens: Lens) {
  const sd = view === 'side' ? 1 : 0, bk = view === 'back';
  const solid = (C: () => void, c: string, shadeCol = '#c8bccf', w = OUT) => { inkUnder(g, C, 0.6); g.beginPath(); C(); g.fillStyle = c; g.fill(); celBand(g, C, 0.04, 0.02, shadeCol); g.beginPath(); C(); inkS(g, w); };
  const lineP = (pts: Pt[], w: number, c: string) => { g.beginPath(); g.moveTo(...pts[0]); for (const p of pts.slice(1)) g.lineTo(...p); g.lineWidth = w; g.strokeStyle = c; g.stroke(); };
  switch (L.hat) {
    case 'flatcap': {
      const C = () => { g.moveTo(-rx * 1.07, by + 0.035); g.bezierCurveTo(-rx * 1.12, by - 0.16, rx * 0.7, by - 0.2, rx * 1.16, by - 0.02); g.quadraticCurveTo(rx * 1.1, by + 0.04, rx * 0.9, by + 0.045); g.quadraticCurveTo(0, by + 0.02, -rx * 1.07, by + 0.035); g.closePath(); };
      solid(C, col);
      g.save(); g.beginPath(); C(); g.clip(); for (const a of [-0.5, 0.0, 0.5]) lineP([[sd * rx * 0.2 + rx * 0.1, by - 0.15], [a * rx * 1.5, by + 0.04]], 0.004, 'rgba(36,23,38,.3)'); g.restore();
      if (!bk) { const C2 = sd ? () => { g.moveTo(rx * 0.3, by + 0.02); g.quadraticCurveTo(rx * 1.3, by + 0.0, rx * 1.55, by + 0.065); g.quadraticCurveTo(rx * 0.9, by + 0.09, rx * 0.3, by + 0.06); g.closePath(); }
          : () => { g.moveTo(-rx * 0.72, by + 0.035); g.quadraticCurveTo(0, by + 0.01, rx * 0.72, by + 0.035); g.lineTo(rx * 0.6, by + 0.075); g.quadraticCurveTo(0, by + 0.1, -rx * 0.6, by + 0.075); g.closePath(); };
        solid(C2, shade(col, -0.12)); }
      if (L.goggles && !bk) { // brass work goggles pushed up on the cap
        const gx = sd ? rx * 0.45 : rx * 0.05, gy = by - 0.075;
        lineP([[-rx * 1.0, gy + 0.02], [rx * 1.05, gy - 0.01]], 0.022, INK); lineP([[-rx * 1.0, gy + 0.02], [rx * 1.05, gy - 0.01]], 0.013, '#4a3a2c');
        for (const sx of sd ? [1] : [-1, 1]) { const x = gx + sx * 0.058; g.beginPath(); g.arc(x, gy, 0.042, 0, 7); fillInk(g, '#c8a040', 0.008); g.beginPath(); g.arc(x, gy, 0.027, 0, 7); fillInk(g, '#8fd0e8', 0.005);
          g.beginPath(); g.arc(x - 0.008, gy - 0.009, 0.008, 0, 7); g.fillStyle = '#fff'; g.fill(); }
        if (!sd) lineP([[gx - 0.016, gy], [gx + 0.016, gy]], 0.01, '#c8a040');
      }
      break;
    }
    case 'saturno': {
      // round priest hat: huge flat round brim + low dome crown + cord
      const hw = rx * 1.62;
      g.beginPath(); ell(g, sd * 0.02, by, hw, 0.05); fillInk(g, col);
      const C = () => { g.moveTo(-rx * 0.74, by); g.bezierCurveTo(-rx * 0.76, by - 0.2, rx * 0.76, by - 0.2, rx * 0.74, by); g.closePath(); };
      solid(C, col, '#9a90a8');
      g.save(); g.beginPath(); C(); g.clip(); g.beginPath(); ell(g, -rx * 0.25, by - 0.11, rx * 0.2, 0.03, -0.3); g.fillStyle = 'rgba(255,255,255,.16)'; g.fill(); g.restore();
      g.save(); g.beginPath(); C(); g.clip(); lineP([[-rx * 0.8, by - 0.03], [rx * 0.8, by - 0.03]], 0.026, band); g.restore();
      g.beginPath(); g.moveTo(sd * 0.02 - hw, by); g.quadraticCurveTo(sd * 0.02, by + 0.1, sd * 0.02 + hw, by); g.quadraticCurveTo(sd * 0.02, by + 0.035, sd * 0.02 - hw, by); g.closePath(); fillInk(g, col);
      g.beginPath(); ell(g, sd * 0.02 + hw * 0.4, by + 0.02, hw * 0.3, 0.008, 0.04); g.fillStyle = 'rgba(255,255,255,.14)'; g.fill();
      break;
    }
    case 'tricorn': {
      const crown = () => { g.moveTo(-rx * 0.62, by - 0.03); g.bezierCurveTo(-rx * 0.66, by - 0.22, rx * 0.66, by - 0.22, rx * 0.62, by - 0.03); g.closePath(); };
      solid(crown, shade(col, -0.1));
      const C = bk ? () => { g.moveTo(-rx * 1.36, by - 0.12); g.quadraticCurveTo(0, by + 0.06, rx * 1.36, by - 0.12); g.quadraticCurveTo(rx * 0.6, by - 0.08, 0, by - 0.16); g.quadraticCurveTo(-rx * 0.6, by - 0.08, -rx * 1.36, by - 0.12); g.closePath(); }
        : () => { g.moveTo(-rx * 1.4, by - 0.14); g.quadraticCurveTo(-rx * 0.6, by + 0.0, 0, by + 0.05); g.quadraticCurveTo(rx * 0.6, by + 0.0, rx * 1.4, by - 0.14); g.quadraticCurveTo(rx * 0.85, by - 0.1, rx * 0.4, by - 0.155); g.quadraticCurveTo(rx * 0.15, by - 0.1, 0, by - 0.06); g.quadraticCurveTo(-rx * 0.15, by - 0.1, -rx * 0.4, by - 0.155); g.quadraticCurveTo(-rx * 0.85, by - 0.1, -rx * 1.4, by - 0.14); g.closePath(); };
      solid(C, col);
      if (!bk) { lineP([[-rx * 1.38, by - 0.14], [-rx * 0.85, by - 0.1], [-rx * 0.4, by - 0.15]], 0.011, band); lineP([[rx * 0.4, by - 0.15], [rx * 0.85, by - 0.1], [rx * 1.38, by - 0.14]], 0.011, band);
        lineP([[-rx * 0.4, by - 0.15], [-rx * 0.15, by - 0.1], [0, by - 0.06]], 0.011, band); lineP([[0, by - 0.06], [rx * 0.15, by - 0.1], [rx * 0.4, by - 0.15]], 0.011, band);
        g.beginPath(); g.arc(-rx * 0.42, by - 0.11, 0.022, 0, 7); fillInk(g, band, 0.005); }   // cockade
      break;
    }
    case 'bonnet': {
      // mob cap: puffy cap + frilled edge + ribbon with a bow
      const C = () => { g.moveTo(-rx * 1.14, by + 0.07); g.bezierCurveTo(-rx * 1.3, by - 0.28, rx * 1.3, by - 0.3, rx * 1.14, by + 0.07); g.quadraticCurveTo(0, by - 0.02, -rx * 1.14, by + 0.07); g.closePath(); };
      solid(C, col, '#d8d2e0');
      g.save(); g.beginPath(); C(); g.clip(); for (const a of [-0.6, -0.2, 0.2, 0.6]) lineP([[a * rx * 0.4, by - 0.2], [a * rx * 1.4, by + 0.04]], 0.0035, 'rgba(36,23,38,.18)'); g.restore();
      if (!bk) { lineP([[-rx * 1.08, by + 0.03], [0, by - 0.035], [rx * 1.08, by + 0.03]], 0.02, INK); lineP([[-rx * 1.08, by + 0.03], [0, by - 0.035], [rx * 1.08, by + 0.03]], 0.012, band);
        const fr: [number, number, number][] = []; for (let i = 0; i <= 16; i++) { const t = i / 16, x = -rx * 1.12 + t * rx * 2.24, y = by + 0.055 - 0.07 * Math.sin(Math.PI * t); fr.push([x, y, 0.02]); }
        curls(g, fr, '#fffdf8', false, -0.05, 0.45);
        const bx = rx * 0.78, byy = by - 0.0; g.beginPath(); ell(g, bx - 0.026, byy, 0.028, 0.017, 0.4); fillInk(g, band, 0.005); g.beginPath(); ell(g, bx + 0.024, byy - 0.004, 0.026, 0.016, -0.4); fillInk(g, band, 0.005); g.beginPath(); g.arc(bx, byy, 0.01, 0, 7); fillInk(g, band, 0.004); }
      break;
    }
    case 'kerchief': {
      const C = () => { g.moveTo(-rx * 1.1, by + 0.08); g.bezierCurveTo(-rx * 1.24, by - 0.26, rx * 1.24, by - 0.27, rx * 1.1, by + 0.08); g.quadraticCurveTo(0, by + 0.0, -rx * 1.1, by + 0.08); g.closePath(); };
      solid(C, col);
      g.save(); g.beginPath(); C(); g.clip(); g.fillStyle = band; for (let x = -rx * 1.1; x < rx * 1.2; x += 0.05) for (let y = by - 0.24; y < by + 0.1; y += 0.05) { g.beginPath(); g.arc(x + ((y * 100) % 2) * 0.02, y, 0.007, 0, 7); g.fill(); } g.restore();
      if (!bk) { const kx = rx * 0.95; pathFill(g, [[kx, by + 0.02], [kx + 0.075, by - 0.02], [kx + 0.06, by + 0.04]], col, 0.007); pathFill(g, [[kx, by + 0.03], [kx + 0.05, by + 0.1], [kx + 0.015, by + 0.09]], shade(col, -0.15), 0.007); g.beginPath(); g.arc(kx, by + 0.025, 0.015, 0, 7); fillInk(g, col, 0.005); }
      break;
    }
    case 'cavalier': {
      // wide brim, left side cocked up, low rounded crown, sweeping ostrich plume
      const plume = L.plume ?? '#f4f0ea';
      lens(sd * 0.03, rx * 1.55, 0.04, 0.025, false);
      const C = () => { g.moveTo(-rx * 0.74, by); g.lineTo(-rx * 0.7, by - 0.13); g.quadraticCurveTo(0, by - 0.24, rx * 0.7, by - 0.13); g.lineTo(rx * 0.74, by); g.closePath(); };
      solid(C, col);
      lineP([[-rx * 0.73, by - 0.03], [rx * 0.73, by - 0.035]], 0.03, INK); lineP([[-rx * 0.73, by - 0.03], [rx * 0.73, by - 0.035]], 0.02, band);
      lens(sd * 0.03, rx * 1.55, 0.04, 0.025, true);
      if (!bk && !sd) { // cocked-up left brim
        const U = () => { g.moveTo(-rx * 1.55, by - 0.02); g.quadraticCurveTo(-rx * 1.5, by - 0.2, -rx * 0.75, by - 0.16); g.lineTo(-rx * 0.62, by - 0.01); g.quadraticCurveTo(-rx * 1.1, by + 0.02, -rx * 1.55, by - 0.02); g.closePath(); };
        solid(U, shade(col, 0.06)); }
      // plume: wide tapered brush (ink then colour) + barbs ('' = plume shot off: a stub)
      if (L.plume === '') { g.beginPath(); g.moveTo(rx * 0.4, by - 0.13); g.lineTo(rx * 0.3, by - 0.2); g.lineTo(rx * 0.5, by - 0.17); g.closePath(); fillInk(g, '#d8d0c8', 0.006); break; }
      const p0: Pt = [rx * 0.45, by - 0.14], c: Pt = [-rx * 0.3, by - 0.42], p1: Pt = [-rx * 1.5, by - 0.05];
      brush(g, p0, c, p1, 0.06, 0.1, 0.03, INK); brush(g, p0, c, p1, 0.045, 0.082, 0.016, plume);
      for (let i = 1; i < 9; i++) { const t = i / 9, x = (1 - t) * (1 - t) * p0[0] + 2 * t * (1 - t) * c[0] + t * t * p1[0], y = (1 - t) * (1 - t) * p0[1] + 2 * t * (1 - t) * c[1] + t * t * p1[1];
        lineP([[x, y], [x - 0.02, y + 0.03]], 0.004, shade(plume, -0.25)); }
      break;
    }
    case 'crown': {
      const y0 = by - ry * 0.42;   // sits high on the wig
      const cap = () => { g.moveTo(-rx * 0.56, y0); g.bezierCurveTo(-rx * 0.58, y0 - 0.2, rx * 0.58, y0 - 0.2, rx * 0.56, y0); g.closePath(); };
      solid(cap, band, '#b8a8c8');
      g.beginPath(); g.arc(0, y0 - 0.17, 0.022, 0, 7); fillInk(g, col, 0.006); lineP([[0, y0 - 0.19], [0, y0 - 0.235]], 0.012, INK); lineP([[-0.016, y0 - 0.215], [0.016, y0 - 0.215]], 0.012, INK); lineP([[0, y0 - 0.19], [0, y0 - 0.235]], 0.006, col); lineP([[-0.016, y0 - 0.215], [0.016, y0 - 0.215]], 0.006, col);
      const B = () => { const N = 5; g.moveTo(-rx * 0.62, y0 + 0.03); g.lineTo(-rx * 0.64, y0 - 0.04);
        for (let i = 0; i < N; i++) { const x0 = -rx * 0.64 + (i / N) * rx * 1.28, x1 = x0 + rx * 1.28 / N, xm = (x0 + x1) / 2, tall = i % 2 === 0 ? 0.11 : 0.075;
          g.lineTo(xm - 0.012, y0 - 0.05); g.lineTo(xm, y0 - 0.04 - tall); g.lineTo(xm + 0.012, y0 - 0.05); g.lineTo(x1, y0 - 0.04); }
        g.lineTo(rx * 0.62, y0 + 0.03); g.quadraticCurveTo(0, y0 + 0.05, -rx * 0.62, y0 + 0.03); g.closePath(); };
      solid(B, col, '#d8b890', 0.011);
      for (let i = 0; i < 5; i++) { const x0 = -rx * 0.64 + (i / 5) * rx * 1.28 + rx * 0.128, tall = i % 2 === 0 ? 0.11 : 0.075; g.beginPath(); g.arc(x0, y0 - 0.045 - tall, 0.011, 0, 7); fillInk(g, '#fffaf0', 0.004); }
      for (const [x, c2] of [[-rx * 0.4, '#2f5fa8'], [0, '#c8202c'], [rx * 0.4, '#2f8a4a']] as [number, string][]) { g.beginPath(); ell(g, x, y0 - 0.005, 0.02, 0.015); fillInk(g, c2, 0.005); g.beginPath(); g.arc(x - 0.006, y0 - 0.01, 0.004, 0, 7); g.fillStyle = '#fff'; g.fill(); }
      break;
    }
    case 'jester': {
      // three-point belled fool's cap: band + floppy horns alternating colours, gold bells on the tips
      const horn = (x0: number, x1: number, tip: Pt, c: Pt, colr: string) => { const P = () => { g.moveTo(x0, by + 0.0); g.quadraticCurveTo(c[0], c[1], tip[0], tip[1]); g.quadraticCurveTo(c[0] + (x1 - x0) * 0.35, c[1] + 0.05, x1, by + 0.0); g.closePath(); }; solid(P, colr); g.beginPath(); g.arc(tip[0], tip[1] + 0.015, 0.026, 0, 7); fillInk(g, '#e8c040', 0.007); g.beginPath(); g.arc(tip[0] - 0.007, tip[1] + 0.008, 0.007, 0, 7); g.fillStyle = '#fff8d0'; g.fill(); };
      horn(-rx * 0.85, -rx * 0.15, [-rx * 1.55, by + 0.02], [-rx * 1.0, by - 0.32], col);
      horn(rx * 0.15, rx * 0.85, [rx * 1.55, by + 0.02], [rx * 1.0, by - 0.32], col);
      horn(-rx * 0.45, rx * 0.45, [rx * 0.12, by - 0.4], [-rx * 0.2, by - 0.32], band);
      const B = () => { g.moveTo(-rx * 1.05, by + 0.06); g.quadraticCurveTo(0, by - 0.06, rx * 1.05, by + 0.06); g.lineTo(rx * 1.0, by + 0.0); g.quadraticCurveTo(0, by - 0.12, -rx * 1.0, by + 0.0); g.closePath(); };
      solid(B, band);
      break;
    }
    case 'furhat': case 'turban': {
      if (L.hat === 'furhat') {   // tall fur cap: flared cylinder, fur edge, jewel brooch + aigrette feather
        const C = () => { g.moveTo(-rx * 0.86, by + 0.02); g.lineTo(-rx * 0.96, by - 0.3); g.quadraticCurveTo(0, by - 0.36, rx * 0.96, by - 0.3); g.lineTo(rx * 0.86, by + 0.02); g.closePath(); };
        solid(C, shade(col, 0.1), '#c8b8b0');
        g.save(); g.beginPath(); C(); g.clip(); for (let i = 0; i < 26; i++) { const x = -rx * 0.95 + i * rx * 0.075, y = by - 0.3 + ((i * 7) % 5) * 0.06; lineP([[x, y], [x + 0.008, y + 0.035]], 0.004, shade(col, -0.35)); } g.restore();
        const cs: [number, number, number][] = []; for (let i = 0; i <= 16; i++) { const t = i / 16; cs.push([-rx * 1.0 + t * rx * 2.0, by + 0.0 - 0.025 * Math.sin(Math.PI * t), 0.034]); }
        curls(g, cs, col, true, -0.25, 0.5);
      } else {   // turban: wrapped dome with diagonal folds
        const C = () => { g.moveTo(-rx * 1.0, by + 0.04); g.bezierCurveTo(-rx * 1.18, by - 0.34, rx * 1.18, by - 0.34, rx * 1.0, by + 0.04); g.quadraticCurveTo(0, by + 0.0, -rx * 1.0, by + 0.04); g.closePath(); };
        solid(C, col, '#d8ccd8');
        g.save(); g.beginPath(); C(); g.clip(); for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(-rx * 1.1, by + 0.0 - i * 0.055); g.quadraticCurveTo(0, by - 0.1 - i * 0.05, rx * 1.1, by - 0.07 - i * 0.06); g.lineWidth = 0.006; g.strokeStyle = shade(col, -0.3); g.stroke(); } g.restore();
      }
      const jx = sd ? rx * 0.5 : 0, jy = by - 0.11, pl = L.plume ?? '#f8f4ea';
      if (pl) { brush(g, [jx, jy], [jx - 0.04, jy - 0.16], [jx + 0.03, jy - 0.3], 0.03, 0.05, 0.01, INK); brush(g, [jx, jy], [jx - 0.04, jy - 0.16], [jx + 0.03, jy - 0.3], 0.018, 0.036, 0.004, pl); }
      g.beginPath(); ell(g, jx, jy, 0.03, 0.036); fillInk(g, band, 0.007); g.beginPath(); g.arc(jx - 0.008, jy - 0.01, 0.008, 0, 7); g.fillStyle = '#fff'; g.fill();
      for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; g.beginPath(); g.arc(jx + Math.cos(a) * 0.04, jy + Math.sin(a) * 0.046, 0.007, 0, 7); fillInk(g, '#fff8e8', 0.003); }
      break;
    }
    case 'morion': {
      // Spanish morion: steel dome, half-moon crest, boat brim with up-turned points, rivets, red plume tuft
      const crest = () => { g.moveTo(-rx * 0.42, by - 0.13); g.quadraticCurveTo(0, by - 0.42, rx * 0.42, by - 0.13); g.closePath(); };
      solid(crest, shade(col, -0.05), '#a8a8bc', 0.011);
      const dome = () => { g.moveTo(-rx * 0.84, by + 0.0); g.bezierCurveTo(-rx * 0.86, by - 0.23, rx * 0.86, by - 0.23, rx * 0.84, by + 0.0); g.closePath(); };
      solid(dome, col, '#a8a8bc');
      g.save(); g.beginPath(); dome(); g.clip(); g.beginPath(); ell(g, -rx * 0.3, by - 0.1, rx * 0.12, 0.06, -0.5); g.fillStyle = 'rgba(255,255,255,.6)'; g.fill(); g.restore();
      g.beginPath(); ell(g, -rx * 0.12, by - 0.25, 0.018, 0.04, -0.3); g.fillStyle = 'rgba(255,255,255,.5)'; g.fill();
      const brim = () => { g.moveTo(-rx * 1.5, by - 0.13); g.quadraticCurveTo(-rx * 0.8, by + 0.06, 0, by + 0.045); g.quadraticCurveTo(rx * 0.8, by + 0.06, rx * 1.5, by - 0.13); g.quadraticCurveTo(rx * 0.85, by - 0.02, 0, by - 0.005); g.quadraticCurveTo(-rx * 0.85, by - 0.02, -rx * 1.5, by - 0.13); g.closePath(); };
      solid(brim, col, '#a8a8bc');
      for (let i = -3; i <= 3; i++) { g.beginPath(); g.arc(i * rx * 0.22, by - 0.012 + Math.abs(i) * 0.004, 0.0075, 0, 7); fillInk(g, '#eef0f4', 0.003); }
      const px = rx * 0.7, py = by - 0.12; brush(g, [px, py], [px + 0.06, py - 0.1], [px + 0.12, py - 0.14], 0.05, 0.06, 0.012, INK); brush(g, [px, py], [px + 0.06, py - 0.1], [px + 0.12, py - 0.14], 0.035, 0.045, 0.006, band);
      break;
    }
  }
}

// ---------- face layers (shared by everybody; anchor = their own centre) ----------
export type Expr = 'neutral' | 'happy' | 'fake' | 'sad' | 'smirk' | 'worried' | 'surprised' | 'closed' | 'wink' | 'angry' | 'smug' | 'tired' | 'proud'
  | 'rage' | 'grin' | 'shock'   // FACES: peak-only expressions (teeth grid / big open mouth) - the defaults are small asymmetric mouths
  // acting set (reference sheet numbers in brackets)
  | 'sneer' | 'terrified' | 'horrified' | 'dumbstruck' | 'sheepish' | 'calm' | 'triumph' | 'laugh' | 'cryLaugh' | 'cackle' | 'yell' | 'stern'
  | 'unimpressed' | 'evilGrin' | 'nervousGrin' | 'strained' | 'paleShock' | 'startled' | 'suspicious' | 'beaming' | 'annoyed' | 'fury' | 'furyRed'
  | 'dazed' | 'zapped' | 'zappedDazed' | 'gasp' | 'smugSide' | 'jawDrop' | 'crying' | 'scheming' | 'indignant' | 'deadpan' | 'scared' | 'blushing';
export type EyeK = 'dot' | 'happy' | 'wide' | 'half' | 'closed' | 'wink' | 'tired' | 'blink' | 'lid'
  | 'white' | 'tiny' | 'ring' | 'squeeze' | 'lines' | 'tall' | 'spiral' | 'lidLow' | 'blinkHalf' | 'x';
export type BrowK = 'flat' | 'up' | 'high' | 'worried' | 'angry' | 'smirk' | 'furious' | 'knit' | 'relaxed' | 'none';
export type MouthK = 'line' | 'smile' | 'grin' | 'teeth' | 'frown' | 'smirk' | 'o' | 'wavy' | 'pant' | 'grit'
  | 'flat' | 'calm' | 'sneer' | 'bigGrin' | 'gapGrin' | 'cackle' | 'yell' | 'gape' | 'grimace' | 'tiny' | 'sheep' | 'wail' | 'frownBig';
/** per-expression emotion layers (the rig times them from the moment the expression switches in) */
export type ExprFx = {blush?: number; tears?: 'cry' | 'laugh'; sweat?: number; pale?: boolean; green?: boolean; flood?: string; steam?: boolean;
  shake?: number; vein?: boolean; soot?: boolean; spikes?: boolean; tickPop?: boolean; laughMouth?: boolean};
type ExprDef = {e: EyeK; b: BrowK; m: MouthK; fx?: ExprFx};
// FACES: RC default = lidded deadpan eye + thick angled brow + small (10-15 % HW) asymmetric mouth; teeth grids only for peaks
export const EXPR: Record<Expr, ExprDef> = {
  neutral: {e: 'lid', b: 'flat', m: 'line'}, happy: {e: 'happy', b: 'up', m: 'smile'}, fake: {e: 'wide', b: 'high', m: 'teeth'},
  sad: {e: 'dot', b: 'worried', m: 'frown'}, smirk: {e: 'half', b: 'smirk', m: 'smirk'}, worried: {e: 'wide', b: 'worried', m: 'wavy'},
  surprised: {e: 'wide', b: 'high', m: 'o'}, closed: {e: 'closed', b: 'flat', m: 'smile'}, wink: {e: 'wink', b: 'smirk', m: 'smirk'},
  angry: {e: 'lid', b: 'angry', m: 'frown'}, smug: {e: 'lidLow', b: 'smirk', m: 'smirk'}, tired: {e: 'tired', b: 'worried', m: 'pant'}, proud: {e: 'tall', b: 'up', m: 'calm'},
  rage: {e: 'dot', b: 'angry', m: 'grit'}, grin: {e: 'wide', b: 'up', m: 'grin'}, shock: {e: 'wide', b: 'high', m: 'teeth'},
  // ---- ----
  sneer: {e: 'half', b: 'smirk', m: 'sneer'},                                   // scornful (priest at the rod)
  terrified: {e: 'tiny', b: 'worried', m: 'grimace', fx: {sweat: 2, shake: 1, green: true}},   // [18]
  horrified: {e: 'ring', b: 'high', m: 'gape', fx: {pale: true, sweat: 1}},       // [19] pale hollow eyes, jaw dropped
  dumbstruck: {e: 'white', b: 'high', m: 'tiny'},                                // [8] blank stare
  sheepish: {e: 'lid', b: 'worried', m: 'sheep', fx: {blush: 0.65, sweat: 1}},   // caught out, nervous smile
  calm: {e: 'lid', b: 'relaxed', m: 'calm'},                                     // hero: quiet confidence
  triumph: {e: 'closed', b: 'relaxed', m: 'calm'},                               // triumphant calm smile, eyes shut
  laugh: {e: 'happy', b: 'up', m: 'gapGrin', fx: {blush: 0.6, laughMouth: true}},            // [26]
  cryLaugh: {e: 'squeeze', b: 'worried', m: 'gapGrin', fx: {blush: 0.7, tears: 'laugh', laughMouth: true}},   // [27]
  cackle: {e: 'squeeze', b: 'angry', m: 'cackle', fx: {laughMouth: true}},       // [36]
  yell: {e: 'white', b: 'angry', m: 'yell', fx: {blush: 0.45, tickPop: true}},     // [14]
  stern: {e: 'lines', b: 'flat', m: 'frownBig'},                                 // [25]
  unimpressed: {e: 'lines', b: 'flat', m: 'flat'},                               // [15]
  evilGrin: {e: 'lidLow', b: 'angry', m: 'bigGrin'},                             // [28]
  nervousGrin: {e: 'white', b: 'worried', m: 'grimace', fx: {sweat: 2}},          // [24]
  strained: {e: 'squeeze', b: 'knit', m: 'grimace', fx: {sweat: 1}},             // [35]
  paleShock: {e: 'ring', b: 'high', m: 'o', fx: {pale: true, sweat: 1}},         // [19]
  startled: {e: 'white', b: 'high', m: 'tiny'},                                  // [23]
  suspicious: {e: 'half', b: 'knit', m: 'flat'},                                 // [9]
  beaming: {e: 'happy', b: 'up', m: 'bigGrin', fx: {blush: 0.4}},                // [1]
  annoyed: {e: 'lidLow', b: 'flat', m: 'frown'},                                 // [29]
  fury: {e: 'lid', b: 'furious', m: 'grit', fx: {flood: '#7a4fc4', steam: true, vein: true}},   // [11-13] purple flood + steam
  furyRed: {e: 'lid', b: 'furious', m: 'grit', fx: {flood: '#d4403a', steam: true, vein: true}},
  dazed: {e: 'spiral', b: 'worried', m: 'wavy'},
  zapped: {e: 'white', b: 'high', m: 'gape', fx: {soot: true}},                  // struck by lightning: singe smudges (face stays white), frizzled smoking hair
  zappedDazed: {e: 'spiral', b: 'worried', m: 'wavy', fx: {soot: true}},          // same + dazed spiral eyes
  gasp: {e: 'white', b: 'high', m: 'o'},
  smugSide: {e: 'lidLow', b: 'smirk', m: 'smirk'},                               // [5]
  jawDrop: {e: 'white', b: 'high', m: 'gape'},
  crying: {e: 'closed', b: 'worried', m: 'wail', fx: {tears: 'cry', blush: 0.4}},
  scheming: {e: 'half', b: 'smirk', m: 'calm'},                                  // [22]
  indignant: {e: 'white', b: 'angry', m: 'gape', fx: {tickPop: true}},             // [17]
  deadpan: {e: 'lid', b: 'flat', m: 'flat'},                                     // [4]
  scared: {e: 'white', b: 'worried', m: 'wavy', fx: {sweat: 1, spikes: true}},  // hair on end
  blushing: {e: 'happy', b: 'worried', m: 'sheep', fx: {blush: 0.7}},
};
const EX = 0.075;   // eye half spacing
/** q = pupil offset step (-2..2, toward the gaze target) for eyes that have whites; black-oval eyes move as a whole (rig) */
export function eyesTex(k: EyeK, q = 0): PartTex {
  q = Math.max(-2, Math.min(2, Math.round(q))); const px = q * 0.0085;
  return mk(`eyes2:${k}:${q}`, 0.36, 0.18, 0.18, 0.09, 1300, (g) => {
    for (const s of [-1, 1]) {
      const x = s * EX; let kk = k;
      if (k === 'wink') kk = s > 0 ? 'happy' : 'dot';
      g.beginPath();
      if (kk === 'dot') { ell(g, x, 0, 0.019, 0.027); g.fillStyle = INK; g.fill(); g.beginPath(); g.arc(x - 0.006, -0.01, 0.0055, 0, 7); g.fillStyle = '#fff'; g.fill(); }
      else if (kk === 'tall') { ell(g, x, -0.002, 0.021, 0.033); g.fillStyle = INK; g.fill(); g.beginPath(); g.arc(x - 0.007, -0.014, 0.0068, 0, 7); g.fillStyle = '#fff'; g.fill(); g.beginPath(); g.arc(x + 0.006, 0.012, 0.003, 0, 7); g.fill(); }
      else if (kk === 'wide') { ell(g, x, 0, 0.034, 0.038); fillInk(g, '#fff', 0.008); g.beginPath(); g.arc(x + px, 0.004, 0.014, 0, 7); g.fillStyle = INK; g.fill(); g.beginPath(); g.arc(x + px - 0.004, -0.001, 0.004, 0, 7); g.fillStyle = '#fff'; g.fill(); }
      else if (kk === 'white') { ell(g, x, -0.002, 0.037, 0.042); fillInk(g, '#fff', 0.0095); g.beginPath(); g.arc(x + px * 1.2, 0.004, 0.0115, 0, 7); g.fillStyle = INK; g.fill(); }
      else if (kk === 'tiny') { ell(g, x, -0.004, 0.04, 0.046); fillInk(g, '#fff', 0.0095); g.beginPath(); g.arc(x + px * 1.4 + s * 0.004, 0.002, 0.0062, 0, 7); g.fillStyle = INK; g.fill(); }
      else if (kk === 'ring') { g.arc(x, -0.002, 0.03, 0, 7); g.lineWidth = 0.0115; g.strokeStyle = '#8c8794'; rawInk++; g.stroke(); rawInk--; }
      else if (kk === 'squeeze') { brush(g, [x - s * 0.03, -0.022], [x + s * 0.008, -0.004], [x + s * 0.024, 0.0], 0.004, 0.013, 0.008); brush(g, [x + s * 0.024, 0.0], [x + s * 0.008, 0.006], [x - s * 0.03, 0.022], 0.008, 0.013, 0.004); }
      else if (kk === 'lines') brush(g, [x - 0.03, 0.002 + s * 0.002], [x, 0.004], [x + 0.03, 0.002 - s * 0.002], 0.006, 0.013, 0.006);
      else if (kk === 'spiral') { g.moveTo(x, 0); for (let a = 0; a < 12.5; a += 0.25) g.lineTo(x + Math.cos(a * s) * a * 0.0026, Math.sin(a * s) * a * 0.0026); g.lineWidth = 0.0055; g.strokeStyle = INK; rawInk++; g.stroke(); rawInk--; }
      else if (kk === 'x') { for (const d of [-1, 1]) brush(g, [x - 0.022, -0.022 * d], [x, 0], [x + 0.022, 0.022 * d], 0.008, 0.011, 0.008); }
      else if (kk === 'lid' || kk === 'lidLow' || kk === 'blinkHalf') { // FACES: RC deadpan - tall black oval, flat upper lid cutting across the top third, lid bar tilts down toward the nose
        const ly = kk === 'lid' ? -0.006 : kk === 'lidLow' ? 0.006 : 0.012;
        g.save(); g.beginPath(); g.moveTo(x - 0.05, ly + s * 0.002); g.lineTo(x + 0.05, ly - s * 0.002); g.lineTo(x + 0.05, 0.06); g.lineTo(x - 0.05, 0.06); g.closePath(); g.clip();
        g.beginPath(); ell(g, x, 0.004, 0.0205, 0.03); g.fillStyle = INK; g.fill(); g.restore();
        brush(g, [x - s * 0.031, ly - 0.0015 - 0.0005], [x, ly - 0.0015], [x + s * 0.031, ly + 0.0005], 0.009, 0.0095, 0.004); }
      else if (kk === 'happy') brush(g, [x - 0.026, 0.0075], [x, -0.0315], [x + 0.026, 0.0075], 0.004, 0.013, 0.004);   // SHAPE: tapered arcs
      else if (kk === 'closed') brush(g, [x - 0.0224, -0.003], [x, 0.027], [x + 0.0224, -0.003], 0.004, 0.012, 0.004);
      else if (kk === 'blink') { brush(g, [x - 0.026, 0.006], [x, 0.012], [x + 0.026, 0.004], 0.006, 0.012, 0.005); }
      else if (kk === 'half' || kk === 'tired') {
        g.ellipse(x, 0, 0.02, 0.026, 0, 0, Math.PI); g.closePath(); g.fillStyle = INK; g.fill();
        g.beginPath(); g.moveTo(x - 0.03, -0.001); g.lineTo(x + 0.03, -0.001); g.lineWidth = 0.009; g.strokeStyle = INK; g.stroke();
        if (kk === 'tired') { g.beginPath(); g.arc(x, 0.012, 0.026, Math.PI * 0.2, Math.PI * 0.8); g.lineWidth = 0.004; g.strokeStyle = 'rgba(36,23,38,.6)'; g.stroke(); }
      }
    }
  });
}
/** SHAPE: brows are wedges - thick blunt inner end (24 mm), tapering to a point outside (was a uniform 15 mm stroke) */
export function browsTex(k: BrowK): PartTex {
  return mk(`brows3:${k}`, 0.36, 0.15, 0.18, 0.075, 1300, (g) => {
    if (k === 'none') return;
    for (const s of [-1, 1]) {
      // FACES: RC brows are blunt dark slabs 4-6 % HW thick, ~23 % HW long, close to the eyes, always tilted
      const i = s * 0.022, o = s * 0.134, W0 = 0.029, WM = 0.026, W1 = 0.011;
      const b = (y0: number, cy: number, y1: number, w0 = W0, ii = i) => brush(g, [ii, y0], [(ii + o) / 2, cy], [o, y1], w0, WM, W1);
      if (k === 'flat') b(0.01, -0.004, -0.004);
      else if (k === 'up') b(0.002, -0.026, -0.002);
      else if (k === 'high') b(-0.016, -0.044, -0.018);
      else if (k === 'worried') b(-0.024, -0.008, 0.012);
      else if (k === 'angry') b(0.022, 0.002, -0.014, 0.028);
      else if (k === 'furious') b(0.034, 0.008, -0.026, 0.031, s * 0.016);
      else if (k === 'knit') b(-0.002, 0.004, 0.012, 0.03, s * 0.014);
      else if (k === 'relaxed') b(0.004, -0.018, 0.006);
      else if (k === 'smirk') { if (s > 0) b(-0.012, -0.042, -0.014); else b(0.012, 0.008, 0.004); }
    }
  });
}
/** talking-mouth family of a resting mouth: the visemes are drawn in that family's style */
type Fam = 'flat' | 'smile' | 'frown' | 'yell';
const FAM: Record<MouthK, Fam> = {line: 'flat', smile: 'smile', grin: 'smile', teeth: 'smile', frown: 'frown', smirk: 'smile', o: 'flat', wavy: 'flat', pant: 'flat', grit: 'yell',
  flat: 'flat', calm: 'smile', sneer: 'smile', bigGrin: 'smile', gapGrin: 'smile', cackle: 'smile', yell: 'yell', gape: 'yell', grimace: 'yell', tiny: 'flat', sheep: 'smile', wail: 'frown', frownBig: 'frown'};
const LEGACY: Record<string, string> = {M: 'rest', A: 'A', E: 'E', O: 'O'};
const MOUTH_IN = '#6a1e2a', TONGUE = '#e8737a';
/** m = resting mouth of the expression; v = viseme ('rest' draws m); k = size (0.72 in-between, 1, 1.08 stressed) */
export function mouthTex(m: MouthK, v: string = 'rest', k = 1): PartTex {
  v = LEGACY[v] ?? v; const fam = FAM[m] ?? 'flat', kq = Math.round(k * 20) / 20;
  return mk(`mouth3:${m}:${v}:${kq}`, 0.36, 0.28, 0.18, 0.09, 1300, (g) => {
    const L = 0.0095; g.strokeStyle = INK; g.lineWidth = L;
    const y0 = -0.012;
    /** D mouth: top edge (corners lifted by `cu`), round bottom of depth h; teeth band = tf of h; tongue */
    const openD = (w: number, h: number, tf = 0.25, tongue = 0.55, cu = 0, bottomTeeth = 0) => {
      const P = () => { g.moveTo(-w, y0 - cu); g.quadraticCurveTo(0, y0 - 0.008 + cu * 0.3, w, y0 - cu * 0.8); g.bezierCurveTo(w * 1.0, y0 + h * 0.75, w * 0.55, y0 + h, 0, y0 + h); g.bezierCurveTo(-w * 0.55, y0 + h, -w * 1.0, y0 + h * 0.75, -w, y0 - cu); g.closePath(); };
      g.beginPath(); P(); g.fillStyle = MOUTH_IN; g.fill();
      g.save(); g.beginPath(); P(); g.clip();
      if (tongue > 0) { g.beginPath(); ell(g, w * 0.08, y0 + h * 1.02, w * 0.62 * tongue + 0.012, h * 0.42 * tongue + 0.006); g.fillStyle = TONGUE; g.fill(); }
      if (tf > 0) { g.beginPath(); g.moveTo(-w * 1.1, y0 - 0.03); g.lineTo(w * 1.1, y0 - 0.03); g.lineTo(w * 1.1, y0 + h * tf - cu * 0.5); g.quadraticCurveTo(0, y0 + h * tf + 0.004, -w * 1.1, y0 + h * tf - cu * 0.5); g.closePath(); g.fillStyle = '#fff'; g.fill();
        g.beginPath(); g.moveTo(-w * 1.1, y0 + h * tf - cu * 0.5); g.quadraticCurveTo(0, y0 + h * tf + 0.004, w * 1.1, y0 + h * tf - cu * 0.5); g.lineWidth = 0.0045; g.strokeStyle = 'rgba(36,23,38,.55)'; g.stroke(); }
      if (bottomTeeth > 0) { g.beginPath(); g.moveTo(-w, y0 + h); g.lineTo(w, y0 + h); g.lineTo(w, y0 + h * (1 - bottomTeeth)); g.quadraticCurveTo(0, y0 + h * (1 - bottomTeeth) - 0.006, -w, y0 + h * (1 - bottomTeeth)); g.closePath(); g.fillStyle = '#fff'; g.fill(); }
      g.restore(); g.beginPath(); P(); inkS(g, L);
    };
    const oval = (w: number, h: number, tongue = true) => {
      const P = () => ell(g, 0.003, y0 + h / 2, w, h / 2);
      g.beginPath(); P(); g.fillStyle = MOUTH_IN; g.fill();
      if (tongue) { g.save(); g.beginPath(); P(); g.clip(); g.beginPath(); ell(g, 0.003, y0 + h * 0.98, w * 0.7, h * 0.3); g.fillStyle = TONGUE; g.fill(); g.restore(); }
      g.beginPath(); P(); inkS(g, L);
    };
    const teethBox = (w: number, h: number, gap: number, cy = 0.006, cu = 0) => { // rounded box of teeth (reference "grin" / grid G)
      const P = () => { const r = Math.min(h / 2, 0.02), t = cy - h / 2, b = cy + h / 2; g.moveTo(-w + r, t - cu); g.quadraticCurveTo(0, t + cu * 0.2, w - r, t - cu); g.quadraticCurveTo(w, t - cu, w, t + r - cu); g.lineTo(w, b - r); g.quadraticCurveTo(w, b, w - r, b); g.quadraticCurveTo(0, b + cu * 0.5, -w + r, b); g.quadraticCurveTo(-w, b, -w, b - r); g.lineTo(-w, t + r - cu); g.quadraticCurveTo(-w, t - cu, -w + r, t - cu); g.closePath(); };
      g.beginPath(); P(); g.fillStyle = gap > 0 ? MOUTH_IN : '#fff'; g.fill();
      g.save(); g.beginPath(); P(); g.clip(); g.fillStyle = '#fff';
      if (gap > 0) { g.fillRect(-w, cy - h / 2 - 0.02, w * 2, (h - gap) / 2 + 0.02); g.fillRect(-w, cy + gap / 2, w * 2, (h - gap) / 2 + 0.02); }
      g.lineWidth = 0.005; g.strokeStyle = INK; const n = Math.max(2, Math.round(w / 0.019));
      for (let i = -n + 1; i < n; i++) { g.beginPath(); g.moveTo(i * (w / n), cy - h / 2 - 0.02); g.lineTo(i * (w / n), cy + h / 2 + 0.02); g.stroke(); }
      g.beginPath(); g.moveTo(-w, gap > 0 ? cy - gap / 2 : cy); g.lineTo(w, gap > 0 ? cy - gap / 2 : cy); if (gap > 0) { g.moveTo(-w, cy + gap / 2); g.lineTo(w, cy + gap / 2); } g.stroke();
      g.restore(); g.beginPath(); P(); inkS(g, L);
    };
    // ---------------- talking visemes (measured: open 28-35 % HW = 0.145-0.18 m wide) ----------------
    if (v !== 'rest') {
      const Y = fam === 'yell' ? 1.14 : 1, s = kq * Y, cu = fam === 'smile' ? 0.016 : fam === 'frown' ? -0.012 : fam === 'yell' ? -0.018 : 0.0;   // yelling: corners pulled DOWN (a flat-top D read as a grin)
      if (v === 'G') { teethBox(0.06 * Math.min(1.1, s), 0.044, 0, 0.008, cu * 0.6); return; }
      if (v === 'S' || v === 'F') { openD(0.074 * s, 0.032, 0.62, 0, cu); if (v === 'F') { g.beginPath(); g.moveTo(-0.05 * s, y0 + 0.03); g.quadraticCurveTo(0, y0 + 0.018, 0.05 * s, y0 + 0.03); g.lineWidth = 0.007; g.strokeStyle = INK; g.stroke(); } return; }
      if (v === 'E') { openD(0.08 * s, 0.056 * s, 0.32, 0.5, cu); return; }
      if (v === 'A') { openD(0.076 * s, (fam === 'yell' ? 0.104 : 0.09) * s, 0.22, 0.75, cu * 0.7); return; }
      if (v === 'O') { oval(0.05 * s, 0.072 * s); return; }
      if (v === 'o') { oval(0.032 * s, 0.042 * s); return; }
    }
    // ---------------- resting mouths (8-14 % HW) + peak shapes ----------------
    g.beginPath();
    // FACES: RC mouths are SMALL (10-15 % HW = 50-75 mm) and asymmetric - one corner higher / off-centre
    if (m === 'line') brush(g, [-0.024, 0.005], [0.004, 0.008], [0.03, -0.005], 0.004, 0.0105, 0.005);
    else if (m === 'flat') brush(g, [-0.034, 0.004], [0.0, 0.006], [0.036, 0.0], 0.005, 0.011, 0.005);
    else if (m === 'smile') brush(g, [-0.03, -0.002], [0.0, 0.024], [0.036, -0.016], 0.004, 0.0115, 0.005);
    else if (m === 'calm') { brush(g, [-0.036, -0.004], [0.0, 0.02], [0.04, -0.014], 0.004, 0.0115, 0.005); g.beginPath(); g.moveTo(0.037, -0.021); g.quadraticCurveTo(0.047, -0.013, 0.043, -0.006); g.lineWidth = 0.005; g.stroke(); }
    else if (m === 'grin') openD(0.058, 0.065, 0.3, 0.6, 0.014);
    else if (m === 'bigGrin') openD(0.096, 0.064, 0.62, 0.4, 0.024);
    else if (m === 'gapGrin') { // laugh: open D with separate gap teeth 
      openD(0.086, 0.088, 0, 0.7, 0.02);
      for (const [x, w, h] of [[-0.036, 0.022, 0.024], [0.004, 0.02, 0.02], [0.044, 0.018, 0.017]] as [number, number, number][]) { g.beginPath(); g.moveTo(x - w / 2, y0 - 0.006); g.lineTo(x + w / 2, y0 - 0.006); g.lineTo(x + w / 2, y0 + h - 0.004); g.quadraticCurveTo(x, y0 + h + 0.003, x - w / 2, y0 + h - 0.004); g.closePath(); fillInk(g, '#fff', 0.0045); }
      g.beginPath(); g.moveTo(0.03, y0 + 0.08); g.lineTo(0.046, y0 + 0.08); g.lineTo(0.046, y0 + 0.064); g.lineTo(0.03, y0 + 0.064); g.closePath(); fillInk(g, '#fff', 0.004);
    }
    else if (m === 'cackle') openD(0.092, 0.08, 0.26, 0.55, 0.026, 0.22);
    else if (m === 'yell') openD(0.084, 0.112, 0.2, 0.8, -0.004);
    else if (m === 'gape') oval(0.046, 0.13);
    else if (m === 'grimace') teethBox(0.088, 0.052, 0, 0.012, -0.006);
    else if (m === 'teeth' || m === 'grit') {
      const w = m === 'teeth' ? 0.06 : 0.05;
      teethBox(w, m === 'grit' ? 0.044 : 0.042, 0);
      if (m === 'teeth') { g.beginPath(); g.moveTo(-w - 0.012, -0.016); g.quadraticCurveTo(-w - 0.004, -0.004, -w, 0.0); g.moveTo(w + 0.012, -0.016); g.quadraticCurveTo(w + 0.004, -0.004, w, 0.0); g.lineWidth = 0.007; g.strokeStyle = INK; g.stroke(); }
    }
    else if (m === 'sneer') { // one corner pulled up, showing teeth on that side
      brush(g, [-0.036, 0.01], [-0.004, 0.012], [0.012, 0.002], 0.004, 0.011, 0.008);
      const P = () => { g.moveTo(0.006, 0.004); g.quadraticCurveTo(0.03, -0.006, 0.046, -0.026); g.quadraticCurveTo(0.044, 0.0, 0.03, 0.014); g.quadraticCurveTo(0.016, 0.012, 0.006, 0.004); g.closePath(); };
      g.beginPath(); P(); g.fillStyle = MOUTH_IN; g.fill(); g.save(); g.beginPath(); P(); g.clip(); g.fillStyle = '#fff'; g.fillRect(0, -0.04, 0.06, 0.042); g.fillRect(0.0, -0.04, 0.06, 0.0); g.restore();
      g.save(); g.beginPath(); P(); g.clip(); g.lineWidth = 0.003; g.strokeStyle = INK; for (const x of [0.022, 0.034]) { g.beginPath(); g.moveTo(x, -0.03); g.lineTo(x, 0.004); g.stroke(); } g.restore();
      g.beginPath(); P(); inkS(g, 0.008);
    }
    else if (m === 'frown') brush(g, [-0.03, 0.01], [-0.004, -0.012], [0.028, 0.018], 0.005, 0.011, 0.004);
    else if (m === 'frownBig') brush(g, [-0.05, 0.026], [-0.002, -0.034], [0.048, 0.024], 0.006, 0.0135, 0.005);
    else if (m === 'wail') openD(0.07, 0.07, 0.18, 0.6, -0.022);
    else if (m === 'smirk') { brush(g, [-0.026, 0.008], [0.008, 0.014], [0.036, -0.012], 0.004, 0.0105, 0.006); g.beginPath(); g.moveTo(0.032, -0.02); g.quadraticCurveTo(0.043, -0.011, 0.038, -0.003); g.lineWidth = 0.0055; g.stroke(); }
    else if (m === 'o') oval(0.017, 0.042, false);
    else if (m === 'tiny') oval(0.011, 0.022, false);
    else if (m === 'sheep') { g.moveTo(-0.034, -0.004); for (let i = 1; i <= 6; i++) g.lineTo(-0.034 + i * 0.012, 0.006 - (i % 2 ? 0.0 : 0.009) - (i === 6 ? 0.012 : 0) + (i === 3 ? 0.006 : 0)); g.lineWidth = 0.0075; g.stroke(); }
    else if (m === 'wavy') { g.moveTo(-0.03, 0.006); for (let i = 1; i <= 5; i++) g.lineTo(-0.03 + i * 0.0125, (i % 2 ? -0.005 : 0.005) - i * 0.0015); g.lineWidth = 0.0075; g.stroke(); }
    else if (m === 'pant') { ell(g, 0, 0.012, 0.03, 0.026); g.fillStyle = MOUTH_IN; g.fill(); g.save(); g.clip(); g.beginPath(); ell(g, 0, 0.034, 0.02, 0.014); g.fillStyle = TONGUE; g.fill(); g.restore(); g.beginPath(); ell(g, 0, 0.012, 0.03, 0.026); inkS(g, L); }
  });
}
/** per-character face accessories that move with the face: glasses, mustache, faint blush (anchor = head centre) */
export function accTex(who: Who): PartTex {
  const L = LOOKS[who], st = L.stache ?? (L.mustache ? 'brush' : undefined);
  return mk(`acc3:${who}`, 0.44, 0.32, 0.22, 0.16, 1200, (g) => {
    g.fillStyle = 'rgba(232,110,100,.14)'; for (const s of [-1, 1]) { g.beginPath(); ell(g, s * 0.128, 0.058, 0.03, 0.018); g.fill(); }
    const hc = L.hair === '#dedbe4' ? '#bfbac6' : L.hairStyle === 'powder' ? '#8a7a6a' : L.hair;
    if (st === 'brush') { const P = () => { g.moveTo(0, 0.045); g.bezierCurveTo(-0.02, 0.03, -0.065, 0.03, -0.07, 0.065); g.quadraticCurveTo(-0.035, 0.062, 0, 0.07); g.quadraticCurveTo(0.035, 0.062, 0.07, 0.065); g.bezierCurveTo(0.065, 0.03, 0.02, 0.03, 0, 0.045); g.closePath(); };
      g.beginPath(); P(); fillInk(g, hc, 0.007); }
    if (st === 'pencil') { for (const s of [-1, 1]) brush(g, [s * 0.006, 0.07], [s * 0.035, 0.06], [s * 0.058, 0.07], 0.007, 0.009, 0.002, hc); }
    if (st === 'thin') { for (const s of [-1, 1]) brush(g, [s * 0.006, 0.072], [s * 0.04, 0.066], [s * 0.066, 0.048], 0.006, 0.007, 0.002, hc); }
    if (st === 'handlebar') { const P = (s: number) => { g.moveTo(0, 0.05); g.bezierCurveTo(s * 0.03, 0.035, s * 0.07, 0.05, s * 0.085, 0.06); g.quadraticCurveTo(s * 0.11, 0.06, s * 0.112, 0.035); g.quadraticCurveTo(s * 0.122, 0.07, s * 0.085, 0.078); g.quadraticCurveTo(s * 0.04, 0.08, 0, 0.074); g.closePath(); };
      for (const s of [-1, 1]) { g.beginPath(); P(s); fillInk(g, hc, 0.007); } }
    if (L.glasses) { for (const s of [-1, 1]) { g.beginPath(); g.arc(s * EX, 0.006, 0.043, 0, 7); g.lineWidth = 0.0075; g.strokeStyle = INK; g.stroke(); g.fillStyle = 'rgba(255,255,255,.12)'; g.fill(); }
      g.beginPath(); g.moveTo(-EX + 0.043, 0.001); g.quadraticCurveTo(0, -0.011, EX - 0.043, 0.001); g.lineWidth = 0.0065; g.stroke(); }
  });
}
// ---------- props ----------
/** wicker basket hanging from the hand (anchor = top of the handle) */
export function basketTex(): PartTex {
  return mk('basket', 0.4, 0.36, 0.2, 0.03, 900, (g) => {
    g.beginPath(); g.arc(0, 0.13, 0.12, Math.PI * 1.05, Math.PI * 1.95); g.lineWidth = 0.026; g.strokeStyle = INK; g.stroke(); g.lineWidth = 0.012; g.strokeStyle = '#a8703a'; g.stroke();
    for (const [x, y, r, c] of [[-0.07, 0.115, 0.045, '#e8483a'], [0.05, 0.1, 0.05, '#f2b234'], [-0.01, 0.1, 0.04, '#7aa04a'], [0.1, 0.12, 0.035, '#d0532f']] as [number, number, number, string][]) { g.beginPath(); g.arc(x, y, r, 0, 7); fillInk(g, c, 0.008); }
    g.beginPath(); g.moveTo(-0.07, 0.07); g.lineTo(-0.06, 0.045); g.lineWidth = 0.008; g.strokeStyle = INK; g.stroke();
    const P = () => { g.moveTo(-0.16, 0.13); g.lineTo(0.16, 0.13); g.lineTo(0.13, 0.3); g.quadraticCurveTo(0, 0.315, -0.13, 0.3); g.closePath(); };
    g.beginPath(); P(); g.fillStyle = '#c8914a'; g.fill();
    g.save(); g.beginPath(); P(); g.clip(); g.lineWidth = 0.006; g.strokeStyle = 'rgba(36,23,38,.45)';
    for (let y = 0.15; y < 0.31; y += 0.03) { g.beginPath(); for (let x = -0.16; x <= 0.16; x += 0.02) g.lineTo(x, y + Math.sin(x * 160) * 0.006); g.stroke(); }
    for (let x = -0.15; x < 0.16; x += 0.04) { g.beginPath(); g.moveTo(x, 0.13); g.lineTo(x * 0.85, 0.31); g.stroke(); } g.restore();
    celBand(g, P, 0.03, -0.01);
    g.beginPath(); P(); inkS(g, 0.01);
    g.beginPath(); g.rect(-0.17, 0.12, 0.34, 0.03); fillInk(g, '#a8703a', 0.008);
  });
}
export function sweatTex(): PartTex {
  return mk('sweat', 0.07, 0.1, 0.035, 0.02, 900, (g) => {
    g.beginPath(); g.moveTo(0, -0.008); g.quadraticCurveTo(0.03, 0.035, 0.018, 0.055); g.quadraticCurveTo(0, 0.07, -0.018, 0.055); g.quadraticCurveTo(-0.03, 0.035, 0, -0.008); g.closePath(); fillInk(g, '#9fd8f0', 0.007);
    g.beginPath(); ell(g, -0.007, 0.042, 0.005, 0.009); g.fillStyle = '#fff'; g.fill();
  });
}

// =====================================================================================================================
// COSTUMES (1700s Italy + 1660s court). Inside-the-sack details (clipped) in costume(), pieces that sit on top of the
// silhouette (aprons below the hem, shawls, capes, collars, sashes) in costumeOver(). Front view is the hero view; side/back simplified.
// =====================================================================================================================
type LineP = (pts: [number, number][], w?: number, col?: string) => void;
const shade = (hex: string, k: number) => { const n = parseInt(hex.slice(1), 16), f = (v: number) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
function pathFill(g: G, pts: Pt[], col: string, w = 0.0075, closed = true) { g.beginPath(); g.moveTo(...pts[0]); for (const p of pts.slice(1)) g.lineTo(...p); if (closed) g.closePath(); fillInk(g, col, w); }
function smoothFill(g: G, pts: Pt[], col: string, w = 0.0075) {   // closed Catmull-Rom-ish through points (quadratic midpoints)
  g.beginPath(); const n = pts.length, mid = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  g.moveTo(...mid(pts[n - 1], pts[0])); for (let i = 0; i < n; i++) { const m = mid(pts[i], pts[(i + 1) % n]); g.quadraticCurveTo(pts[i][0], pts[i][1], m[0], m[1]); }
  g.closePath(); fillInk(g, col, w);
}
function costume(g: G, L: Look, view: View, top: number, bot: number, lineP: LineP, band: (y0: number, y1: number, col: string) => void) {
  const side = view === 'side', back = view === 'back', fx = side ? 0.085 : 0, thin = 0.0075;
  const btn = (x: number, y: number, col: string, r = 0.0095) => { g.beginPath(); g.arc(x, y, r, 0, 7); fillInk(g, col, 0.004); };
  const folds = (xs: number[], y0: number, col = 'rgba(36,23,38,.28)') => { for (const x of xs) lineP([[x * 0.7, y0], [x * 1.12, bot - 0.015]], 0.0045, col); };
  switch (L.outfit) {
    case 'apron': {
      band(-0.07, bot + 0.1, L.pants!);
      if (!back) { // open shirt collar
        const cx = fx; pathFill(g, [[cx - 0.08, top + 0.01], [cx - 0.008, top + 0.075], [cx - 0.055, top + 0.1]], '#fbf4e4', 0.006);
        if (!side) pathFill(g, [[cx + 0.08, top + 0.01], [cx + 0.008, top + 0.075], [cx + 0.055, top + 0.1]], '#fbf4e4', 0.006);
        g.beginPath(); g.moveTo(cx - 0.01, top + 0.02); g.lineTo(cx, top + 0.085); g.lineTo(cx + 0.01, top + 0.02); g.closePath(); g.fillStyle = shade(L.main, -0.25); g.fill();
      } else { lineP([[-0.14, top + 0.02], [0.08, -0.19]], 0.016, L.second); lineP([[0.14, top + 0.02], [-0.08, -0.19]], 0.016, L.second); }
      lineP([[-0.5, -0.19], [0.5, -0.19]], 0.012, shade(L.second, -0.2));   // apron waist tie around the body
      break;
    }
    case 'cassock': {
      // long black robe: column of red buttons, sash over the belly, deep pleats under it
      folds([-0.12, -0.05, 0.05, 0.12], -0.02, 'rgba(255,255,255,.07)');
      if (!back) { for (let y = top + 0.07; y < bot - 0.02; y += 0.046) btn(fx + (side ? 0.03 : 0), y, L.accent, 0.0085); }
      else lineP([[0, top + 0.05], [0, bot - 0.02]], 0.005, 'rgba(255,255,255,.12)');
      // sash (fascia) following the belly curve, tails hanging on the left
      g.beginPath(); g.moveTo(-0.5, -0.11); g.quadraticCurveTo(0, -0.075, 0.5, -0.11); g.lineTo(0.5, -0.05); g.quadraticCurveTo(0, -0.015, -0.5, -0.05); g.closePath(); fillInk(g, L.accent, 0.006);
      if (!back && !side) { pathFill(g, [[-0.13, -0.06], [-0.1, -0.06], [-0.085, 0.16], [-0.12, 0.17]], L.accent, 0.005); pathFill(g, [[-0.1, -0.06], [-0.07, -0.06], [-0.045, 0.13], [-0.078, 0.14]], shade(L.accent, -0.18), 0.005);
        for (const [x, y] of [[-0.103, 0.165], [-0.062, 0.135]] as Pt[]) for (let i = -2; i <= 2; i++) lineP([[x + i * 0.006, y], [x + i * 0.007, y + 0.022]], 0.003, L.accent); }
      // belly highlight
      { const gr = g.createRadialGradient(0.07, -0.22, 0, 0.07, -0.22, 0.13); gr.addColorStop(0, 'rgba(255,255,255,.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(-0.1, -0.4, 0.35, 0.35); }
      break;
    }
    case 'robe': {
      folds([-0.1, -0.03, 0.04, 0.11], -0.1, 'rgba(36,23,38,.3)');
      // patch
      if (!back && !side) { g.beginPath(); g.rect(-0.12, 0.02, 0.07, 0.065); fillInk(g, shade(L.main, 0.22), 0.005); for (let i = 0; i < 4; i++) lineP([[-0.118 + i * 0.022, 0.016], [-0.112 + i * 0.022, 0.026]], 0.003, INK); }
      // rope belt
      g.beginPath(); g.moveTo(-0.5, -0.15); g.quadraticCurveTo(0, -0.13, 0.5, -0.15); g.lineWidth = 0.024; g.strokeStyle = INK; rawInk++; g.stroke(); g.lineWidth = 0.015; g.strokeStyle = L.accent; g.stroke(); rawInk--;
      for (let x = -0.3; x < 0.3; x += 0.018) lineP([[x, -0.155], [x + 0.008, -0.13]], 0.0025, 'rgba(36,23,38,.45)');
      break;
    }
    case 'gown': {
      // bodice + skirt: skirt from the pointed waist down, folds
      g.beginPath(); g.moveTo(-0.5, -0.17); g.lineTo(-0.08, -0.17); g.lineTo(0, -0.11); g.lineTo(0.08, -0.17); g.lineTo(0.5, -0.17); g.lineTo(0.5, bot + 0.1); g.lineTo(-0.5, bot + 0.1); g.closePath();
      g.fillStyle = shade(L.main, -0.08); g.fill(); g.lineWidth = thin; g.strokeStyle = INK; g.stroke();
      folds([-0.16, -0.08, 0.0, 0.08, 0.16], -0.1);
      if (L.apron && !back) { const ax = fx; g.beginPath(); g.moveTo(ax - 0.12, -0.15); g.lineTo(ax + 0.12, -0.15); g.lineTo(ax + 0.16, bot - 0.02); g.quadraticCurveTo(ax, bot + 0.0, ax - 0.16, bot - 0.02); g.closePath(); fillInk(g, '#fbf7ee', thin);
        lineP([[ax - 0.06, -0.12], [ax - 0.08, bot - 0.04]], 0.004, 'rgba(36,23,38,.2)'); lineP([[ax + 0.05, -0.12], [ax + 0.07, bot - 0.04]], 0.004, 'rgba(36,23,38,.2)'); }
      if (!back) {
        // chemise neckline + laced stomacher
        const cx = fx; g.beginPath(); g.moveTo(cx - 0.13, top + 0.0); g.quadraticCurveTo(cx, top + 0.13, cx + 0.13, top + 0.0); g.lineTo(cx + 0.13, top - 0.05); g.lineTo(cx - 0.13, top - 0.05); g.closePath(); fillInk(g, L.second, 0.006);
        if (!side) { g.beginPath(); g.moveTo(cx - 0.065, top + 0.085); g.lineTo(cx + 0.065, top + 0.085); g.lineTo(cx, -0.115); g.closePath(); fillInk(g, L.lace ? L.accent : L.second, 0.006);
          for (let i = 0; i < 5; i++) { const y = top + 0.11 + i * 0.05, w = 0.05 * (1 - (y - top - 0.085) / (-0.115 - top - 0.085)); lineP([[cx - w, y], [cx + w, y + 0.03]], 0.004, L.lace ? '#fff8e0' : L.accent); lineP([[cx + w, y], [cx - w, y + 0.03]], 0.004, L.lace ? '#fff8e0' : L.accent); } }
      }
      break;
    }
    case 'waistcoat': {
      g.fillStyle = L.second; g.fillRect(-0.5, top - 0.1, 1, 0.9);
      band(-0.03, bot + 0.1, L.pants!);
      const cx = fx;
      g.beginPath();
      if (back) g.rect(-0.5, top + 0.05, 1, 0.53);
      else if (side) { g.moveTo(-0.5, top + 0.05); g.lineTo(cx - 0.02, top + 0.05); g.lineTo(cx + 0.05, top + 0.2); g.lineTo(0.5, top + 0.2); g.lineTo(0.5, 0.0); g.lineTo(-0.5, 0.0); g.closePath(); }
      else { g.moveTo(-0.5, top + 0.05); g.lineTo(-0.075, top + 0.035); g.lineTo(0, top + 0.19); g.lineTo(0.075, top + 0.035); g.lineTo(0.5, top + 0.05); g.lineTo(0.5, -0.03); g.lineTo(0.06, -0.03); g.lineTo(0, 0.02); g.lineTo(-0.06, -0.03); g.lineTo(-0.5, -0.03); g.closePath(); }
      g.fillStyle = L.main; g.fill(); g.lineWidth = thin; g.strokeStyle = INK; g.stroke();
      if (!back) {
        for (let y = top + 0.22; y < -0.04; y += 0.055) btn(side ? cx + 0.05 : 0.004, y, L.accent);
        if (!side) for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(sx * 0.05, -0.12); g.quadraticCurveTo(sx * 0.1, -0.135, sx * 0.135, -0.115); g.lineTo(sx * 0.13, -0.1); g.quadraticCurveTo(sx * 0.1, -0.115, sx * 0.055, -0.105); g.closePath(); fillInk(g, shade(L.main, -0.2), 0.005); }
        // neck stock + knot
        g.beginPath(); g.rect(cx - 0.05, top + 0.005, 0.1, 0.03); fillInk(g, '#fbf7ee', 0.005);
        pathFill(g, [[cx - 0.006, top + 0.03], [cx + 0.006, top + 0.03], [cx + 0.02, top + 0.09], [cx - 0.018, top + 0.085]], '#fbf7ee', 0.005);
      }
      break;
    }
    case 'buffcoat': case 'frock': case 'livery': {
      const coat = L.outfit !== 'buffcoat', cx = fx;
      folds([-0.13, 0.13], -0.05, 'rgba(36,23,38,.25)');
      if (!back) {
        if (coat) { // waistcoat panel + gold edges + jabot handled in costumeOver
          g.beginPath(); g.moveTo(cx - 0.065, top + 0.06); g.lineTo(cx + 0.065, top + 0.06); g.lineTo(cx + 0.075, 0.0); g.lineTo(cx, 0.03); g.lineTo(cx - 0.075, 0.0); g.closePath(); fillInk(g, '#efdca6', thin);
          for (let y = top + 0.14; y < -0.01; y += 0.05) btn(cx + 0.003, y, L.accent, 0.008);
          for (const sx of side ? [1] : [-1, 1]) lineP([[cx + sx * 0.068, top + 0.06], [cx + sx * 0.078, 0.0], [cx + sx * 0.02, bot - 0.01]], 0.012, L.accent);
          lineP([[-0.5, bot - 0.025], [0.5, bot - 0.025]], 0.012, L.accent);
          if (!side) for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(sx * 0.1, -0.05); g.quadraticCurveTo(sx * 0.15, -0.065, sx * 0.19, -0.045); g.lineTo(sx * 0.185, -0.02); g.quadraticCurveTo(sx * 0.15, -0.035, sx * 0.105, -0.025); g.closePath(); fillInk(g, L.main, 0.005); lineP([[sx * 0.1, -0.045], [sx * 0.185, -0.04]], 0.006, L.accent); btn(sx * 0.145, -0.03, L.accent, 0.007); }
        } else { // buff coat: closure with ties, split skirts
          lineP([[cx, top + 0.1], [cx, bot]], 0.006, 'rgba(36,23,38,.6)');
          for (let y = top + 0.16; y < -0.04; y += 0.06) lineP([[cx - 0.018, y], [cx + 0.018, y + 0.004]], 0.008, shade(L.main, -0.45));
          lineP([[-0.5, -0.04], [0.5, -0.04]], 0.018, shade(L.main, -0.3));     // belt
          g.beginPath(); g.rect(cx - 0.025, -0.055, 0.05, 0.032); fillInk(g, '#d8b040', 0.005);
        }
      } else lineP([[0, -0.02], [0, bot]], 0.006, 'rgba(36,23,38,.5)');
      break;
    }
    case 'royal': {
      folds([-0.14, -0.06, 0.06, 0.14], -0.05, 'rgba(36,23,38,.22)');
      // velvet sheen
      g.beginPath(); ell(g, 0.08, -0.05, 0.06, 0.25, 0.1); g.fillStyle = 'rgba(255,255,255,.07)'; g.fill();
      if (!back) { // ermine strips down the front opening + hem band
        for (const sx of side ? [1] : [-1, 1]) { g.beginPath(); g.rect(fx + sx * 0.012 - (sx < 0 ? 0.05 : 0), top + 0.1, 0.05, bot - top); fillInk(g, L.second, 0.005); }
      }
      g.beginPath(); g.rect(-0.5, bot - 0.05, 1, 0.1); fillInk(g, L.second, 0.005);
      for (let x = -0.3; x < 0.3; x += 0.05) ermineSpot(g, x + 0.012, bot - 0.025);
      if (!back) for (let y = top + 0.26; y < bot - 0.06; y += 0.06) for (const sx of side ? [1] : [-1, 1]) ermineSpot(g, fx + sx * 0.037, y);
      break;
    }
    case 'motley': {
      // two-colour split tunic (harlequin halves + diamonds), zigzag hem with bells, tights
      band(bot - 0.05, bot + 0.1, L.pants!);
      if (!back) { g.fillStyle = L.second; g.fillRect(side ? 0.04 : 0, top - 0.1, 0.5, bot - top + 0.05); }
      g.save(); g.globalAlpha = 0.85; let r = 0; for (let y = top + 0.12; y < bot - 0.08; y += 0.09, r++) for (let x = -0.3 + (r % 2) * 0.045; x < 0.3; x += 0.09) { g.beginPath(); g.moveTo(x, y - 0.03); g.lineTo(x + 0.022, y); g.lineTo(x, y + 0.03); g.lineTo(x - 0.022, y); g.closePath(); g.fillStyle = x < 0 ? L.second : L.main; g.fill(); } g.restore();
      lineP([[0, top], [0, bot - 0.05]], 0.006, INK);
      lineP([[-0.5, -0.12], [0.5, -0.12]], 0.02, '#4a3020');
      break;
    }
    case 'kaftan': {
      // brocade robe: gold lattice, fur-trimmed front opening + hem (fur drawn in costumeOver)
      g.save(); g.strokeStyle = 'rgba(224,176,64,.55)'; g.lineWidth = 0.004; rawInk++;
      for (let x = -0.4; x < 0.4; x += 0.06) { g.beginPath(); g.moveTo(x, top); g.lineTo(x + 0.4, bot); g.stroke(); g.beginPath(); g.moveTo(x, top); g.lineTo(x - 0.4, bot); g.stroke(); }
      rawInk--; g.restore();
      g.fillStyle = L.accent; let r = 0; for (let y = top + 0.04; y < bot; y += 0.06, r++) for (let x = -0.33 + (r % 2) * 0.03; x < 0.34; x += 0.06) { g.beginPath(); g.arc(x, y, 0.006, 0, 7); g.fill(); }
      if (!back) { g.beginPath(); g.moveTo(fx - 0.06, top + 0.08); g.lineTo(fx + 0.06, top + 0.08); g.lineTo(fx + 0.05, -0.12); g.lineTo(fx - 0.05, -0.12); g.closePath(); fillInk(g, '#e8d8a8', 0.006); for (let y = top + 0.12; y < -0.13; y += 0.05) { g.beginPath(); g.arc(fx, y, 0.009, 0, 7); fillInk(g, L.accent, 0.003); } }
      g.beginPath(); g.moveTo(-0.5, -0.12); g.quadraticCurveTo(0, -0.1, 0.5, -0.12); g.lineTo(0.5, -0.07); g.quadraticCurveTo(0, -0.05, -0.5, -0.07); g.closePath(); fillInk(g, L.sash ?? L.accent, 0.006);
      break;
    }
    case 'armor': {
      // buff coat under; breeches below
      band(-0.0, bot + 0.1, L.pants!);
      break;
    }
  }
}
function ermineSpot(g: G, x: number, y: number) { g.beginPath(); g.moveTo(x, y - 0.012); g.quadraticCurveTo(x + 0.007, y, x, y + 0.011); g.quadraticCurveTo(x - 0.007, y, x, y - 0.012); g.closePath(); g.fillStyle = INK; g.fill(); }
/** costume pieces on top of the body silhouette (own outline) */
function costumeOver(g: G, L: Look, view: View, top: number, bot: number) {
  const side = view === 'side', back = view === 'back', fx = side ? 0.085 : 0, thin = 0.0075;
  const lineP = (pts: Pt[], w = thin, col = INK) => { g.beginPath(); g.moveTo(...pts[0]); for (const p of pts.slice(1)) g.lineTo(...p); g.lineWidth = w; g.strokeStyle = col; g.stroke(); };
  const sashD = (col: string, x0: number, y0: number, x1: number, y1: number, w = 0.055, bow = true) => {
    const d = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / d * w / 2, ny = (x1 - x0) / d * w / 2;
    pathFill(g, [[x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny], [x0 - nx, y0 - ny]], col, 0.006);
    lineP([[x0 + nx * 0.2, y0 + ny * 0.2], [x1 + nx * 0.2, y1 + ny * 0.2]], 0.0035, 'rgba(255,255,255,.3)');
    if (bow) { g.beginPath(); ell(g, x1 - 0.028, y1, 0.03, 0.02, 0.5); fillInk(g, col, 0.005); g.beginPath(); ell(g, x1 + 0.024, y1 + 0.006, 0.028, 0.019, -0.5); fillInk(g, col, 0.005);
      pathFill(g, [[x1 - 0.01, y1], [x1 + 0.006, y1], [x1 + 0.02, y1 + 0.11], [x1 - 0.004, y1 + 0.115]], col, 0.005); pathFill(g, [[x1 - 0.004, y1], [x1 - 0.018, y1], [x1 - 0.045, y1 + 0.09], [x1 - 0.026, y1 + 0.1]], shade(col, -0.18), 0.005);
      g.beginPath(); g.arc(x1 - 0.002, y1 + 0.002, 0.012, 0, 7); fillInk(g, shade(col, -0.1), 0.004); }
  };
  if (L.outfit === 'apron' && !back) {
    // leather work apron: bib, neck straps, pocket with tools, hangs past the shirt to the knee
    const ax = side ? 0.06 : 0, hw = side ? 0.09 : 0.155, yb = bot + 0.085;
    lineP([[ax - 0.06, top + 0.17], [ax - 0.075, top + 0.01]], 0.014, shade(L.second, -0.25)); if (!side) lineP([[ax + 0.06, top + 0.17], [ax + 0.075, top + 0.01]], 0.014, shade(L.second, -0.25));
    const P = () => { g.moveTo(ax - 0.072, top + 0.16); g.lineTo(ax + 0.072, top + 0.16); g.quadraticCurveTo(ax + 0.08, -0.22, ax + hw, -0.19); g.lineTo(ax + hw + 0.012, yb - 0.02); g.quadraticCurveTo(ax + hw, yb, ax + hw - 0.03, yb); g.lineTo(ax - hw + 0.03, yb); g.quadraticCurveTo(ax - hw, yb, ax - hw - 0.012, yb - 0.02); g.lineTo(ax - hw, -0.19); g.quadraticCurveTo(ax - 0.08, -0.22, ax - 0.072, top + 0.16); g.closePath(); };
    inkUnder(g, P, 0.7); g.beginPath(); P(); g.fillStyle = L.second; g.fill(); celBand(g, P, 0.03, -0.01, '#c9b8b0');
    g.save(); g.beginPath(); P(); g.clip();
    for (const [x0, y0, x1, y1] of [[-0.09, -0.05, -0.05, 0.02], [0.08, 0.06, 0.11, 0.1], [-0.02, -0.25, 0.01, -0.23]]) lineP([[ax + x0, y0], [ax + x1, y1]], 0.0035, 'rgba(36,23,38,.3)');
    g.setLineDash([0.008, 0.007]); lineP([[ax - hw + 0.015, -0.17], [ax - hw + 0.025, yb - 0.015], [ax + hw - 0.025, yb - 0.015], [ax + hw - 0.015, -0.17]], 0.004, '#e8c890'); g.setLineDash([]);
    g.restore(); g.beginPath(); P(); inkS(g, 0.01);
    // pocket with a wrench + pencil
    const px = ax + (side ? 0.02 : 0.02);
    pathFill(g, [[px - 0.03, top + 0.22], [px + 0.008, top + 0.215], [px + 0.012, top + 0.2]], '#c8c4c0', 0.004);
    lineP([[px + 0.035, top + 0.235], [px + 0.045, top + 0.18]], 0.009, '#d8b040');
    g.beginPath(); g.rect(px - 0.055, top + 0.225, 0.11, 0.075); fillInk(g, shade(L.second, -0.12), 0.006);
    g.beginPath(); g.arc(px - 0.012, top + 0.2, 0.017, 0.4, 5.8); g.lineWidth = 0.009; g.strokeStyle = '#a8aeb8'; rawInk++; g.stroke(); rawInk--;
    // brass rivets
    for (const sx of side ? [1] : [-1, 1]) { g.beginPath(); g.arc(ax + sx * 0.06, top + 0.172, 0.008, 0, 7); fillInk(g, '#d8b040', 0.003); }
  }
  if (L.outfit === 'robe' && L.hood && !side) {
    // hood: thick fold around the neck (front) / hanging hood (back)
    if (back) { const P = () => { g.moveTo(-0.13, top + 0.0); g.quadraticCurveTo(-0.16, top + 0.2, 0, top + 0.24); g.quadraticCurveTo(0.16, top + 0.2, 0.13, top + 0.0); g.closePath(); }; inkUnder(g, P, 0.6); g.beginPath(); P(); g.fillStyle = L.second; g.fill(); g.beginPath(); P(); inkS(g, 0.009); }
    else { g.beginPath(); g.moveTo(-0.15, top + 0.015); g.quadraticCurveTo(0, top + 0.12, 0.15, top + 0.015); g.quadraticCurveTo(0.17, top - 0.03, 0.1, top - 0.02); g.quadraticCurveTo(0, top + 0.05, -0.1, top - 0.02); g.quadraticCurveTo(-0.17, top - 0.03, -0.15, top + 0.015); g.closePath(); fillInk(g, L.second, 0.009); }
    // rope knot + hanging cords
    if (!back) { lineP([[0.04, -0.14], [0.055, 0.02], [0.05, 0.1]], 0.016, INK); lineP([[0.04, -0.14], [0.055, 0.02], [0.05, 0.1]], 0.009, L.accent);
      lineP([[0.03, -0.14], [0.01, 0.05]], 0.016, INK); lineP([[0.03, -0.14], [0.01, 0.05]], 0.009, L.accent);
      for (const [x, y] of [[0.05, 0.1], [0.01, 0.05]] as Pt[]) { g.beginPath(); g.arc(x, y, 0.014, 0, 7); fillInk(g, L.accent, 0.005); }
      g.beginPath(); g.arc(0.035, -0.142, 0.018, 0, 7); fillInk(g, L.accent, 0.005); }
  }
  if (L.shawl && !side) {
    // triangle shawl over the shoulders, crossed + knotted at the chest, fringe
    if (back) { pathFill(g, [[-0.19, top + 0.02], [0.19, top + 0.02], [0, top + 0.33]], L.shawl, 0.009); for (let i = 0; i < 7; i++) { const t = i / 6; lineP([[-0.17 + 0.17 * t, top + 0.05 + 0.27 * t], [-0.175 + 0.17 * t, top + 0.08 + 0.27 * t]], 0.004, L.shawl); } }
    else {
      const P = () => { g.moveTo(-0.205, top + 0.06); g.quadraticCurveTo(-0.17, top - 0.03, 0, top + 0.0); g.quadraticCurveTo(0.17, top - 0.03, 0.205, top + 0.06); g.lineTo(0.19, top + 0.13); g.quadraticCurveTo(0.08, top + 0.15, 0.02, top + 0.24); g.lineTo(-0.02, top + 0.24); g.quadraticCurveTo(-0.08, top + 0.15, -0.19, top + 0.13); g.closePath(); };
      inkUnder(g, P, 0.7); g.beginPath(); P(); g.fillStyle = L.shawl; g.fill(); celBand(g, P, 0.03, -0.015); g.beginPath(); P(); inkS(g, 0.009);
      g.beginPath(); g.moveTo(-0.13, top + 0.035); g.quadraticCurveTo(0, top + 0.12, 0.13, top + 0.035); g.lineWidth = 0.005; g.strokeStyle = 'rgba(36,23,38,.35)'; g.stroke();
      g.beginPath(); ell(g, 0, top + 0.215, 0.028, 0.022); fillInk(g, shade(L.shawl, -0.15), 0.006);
      pathFill(g, [[-0.012, top + 0.23], [0.012, top + 0.23], [0.03, top + 0.33], [0.002, top + 0.32]], L.shawl, 0.006);
      pathFill(g, [[-0.008, top + 0.23], [-0.03, top + 0.3], [-0.05, top + 0.29], [-0.016, top + 0.225]], shade(L.shawl, -0.12), 0.006);
      for (let i = 0; i < 5; i++) lineP([[0.004 + i * 0.006, top + 0.325], [0.006 + i * 0.006, top + 0.35]], 0.0035, L.shawl);
    }
  }
  if (L.outfit === 'gown' && L.lace && !back) {
    // court lady: wide off-shoulder lace band + pearls
    const cx = fx, P = () => { g.moveTo(-0.2, top + 0.03); g.quadraticCurveTo(cx, top + 0.075, 0.2, top + 0.03); g.lineTo(0.2, top + 0.09); for (let i = 0; i <= 10; i++) { const x = 0.2 - 0.04 * i, y = top + 0.11 + (Math.abs(x - cx) < 0.12 ? 0.02 : 0); g.quadraticCurveTo(x - 0.02, y + 0.02, x - 0.04, y - 0.004); } g.lineTo(-0.2, top + 0.03); g.closePath(); };
    inkUnder(g, P, 0.5); g.beginPath(); P(); g.fillStyle = L.second; g.fill(); g.beginPath(); P(); inkS(g, 0.0075);
    for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(-0.16 + i * 0.04, top + 0.085, 0.006, 0, 7); g.lineWidth = 0.003; g.strokeStyle = 'rgba(36,23,38,.35)'; g.stroke(); }
    for (let i = 0; i < 9; i++) { const t = (i - 4) / 4, x = cx + t * 0.07, y = top + 0.06 + 0.028 * (1 - t * t); g.beginPath(); g.arc(x, y, 0.0085, 0, 7); fillInk(g, '#fffaf0', 0.003); }
  }
  if (L.outfit === 'buffcoat') {
    // falling lace collar (square, scalloped), sash shoulder -> hip with a big bow
    if (!back) { const cx = fx, P = () => { g.moveTo(-0.17, top + 0.0); g.lineTo(0.17, top + 0.0); g.lineTo(0.175, top + 0.1); for (let i = 0; i <= 8; i++) { const x = 0.175 - 0.04375 * i; g.quadraticCurveTo(x - 0.022, top + 0.135, x - 0.044, top + 0.1); } g.closePath(); };
      g.save(); g.translate(cx * 0.4, 0); inkUnder(g, P, 0.5); g.beginPath(); P(); g.fillStyle = L.second; g.fill(); g.beginPath(); P(); inkS(g, 0.008);
      lineP([[0, top + 0.005], [0, top + 0.1]], 0.004, 'rgba(36,23,38,.4)'); for (let i = 0; i < 8; i++) { g.beginPath(); g.arc(-0.153 + i * 0.044, top + 0.1, 0.009, 0, Math.PI); g.lineWidth = 0.0025; g.strokeStyle = 'rgba(36,23,38,.3)'; g.stroke(); } g.restore();
      // tassel strings
      lineP([[-0.01, top + 0.03], [-0.02, top + 0.09]], 0.004, INK); lineP([[0.01, top + 0.03], [0.02, top + 0.09]], 0.004, INK);
    }
    if (L.sash && !side) sashD(L.sash, back ? -0.15 : 0.15, top + 0.11, back ? 0.13 : -0.14, -0.02);
  }
  if (L.outfit === 'kaftan') {
    const fur = (pts: Pt[], r: number) => { const cs: [number, number, number][] = []; for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / (r * 1.1))); for (let j = 0; j < n; j++) cs.push([a[0] + (b[0] - a[0]) * j / n + (j % 2 ? 0.003 : -0.003), a[1] + (b[1] - a[1]) * j / n, r * (0.85 + 0.3 * ((j * 7) % 3) / 3)]); } curls(g, cs, L.second, true, -0.25, 0.45); };
    if (!back) { fur([[-0.07, top + 0.0], [-0.06, top + 0.2], [-0.05, bot - 0.03]], 0.022); fur([[0.07, top + 0.0], [0.06, top + 0.2], [0.05, bot - 0.03]], 0.022); }
    fur([[-0.2, top + 0.03], [-0.1, top - 0.01], [0, top + 0.01], [0.1, top - 0.01], [0.2, top + 0.03]], 0.03);
    fur([[-0.31, bot - 0.012], [0.31, bot - 0.012]], 0.024);
  }
  if (L.outfit === 'livery' && !back) {
    // gold braid frogging across the chest + white stock
    for (let i = 0; i < 5; i++) { const y = top + 0.1 + i * 0.065; for (const sx of side ? [1] : [-1, 1]) { g.beginPath(); g.moveTo(fx + sx * 0.012, y); g.lineTo(fx + sx * 0.1, y - 0.006); g.lineWidth = 0.016; g.strokeStyle = INK; g.stroke(); g.lineWidth = 0.009; g.strokeStyle = L.accent; g.stroke(); g.beginPath(); g.arc(fx + sx * 0.1, y - 0.006, 0.01, 0, 7); fillInk(g, L.accent, 0.004); } }
    g.beginPath(); g.rect(fx - 0.05, top - 0.01, 0.1, 0.035); fillInk(g, L.second, 0.005);
  }
  if (L.outfit === 'motley' && !back) {
    // pointed collar in both colours + bells
    const N = 6; for (let i = 0; i < N; i++) { const a0 = -0.17 + i * 0.34 / N, a1 = a0 + 0.34 / N; pathFill(g, [[a0, top - 0.005], [a1, top - 0.005], [(a0 + a1) / 2, top + 0.085]], i % 2 ? L.main : L.second, 0.006); g.beginPath(); g.arc((a0 + a1) / 2, top + 0.095, 0.011, 0, 7); fillInk(g, L.accent, 0.004); }
    for (let i = 0; i < 6; i++) { const x = -0.15 + i * 0.06; g.beginPath(); g.arc(x, bot - 0.035, 0.011, 0, 7); fillInk(g, L.accent, 0.004); }
  }
  if (L.outfit === 'frock' && !back) {
    // lace jabot cascade
    const cx = fx; for (let i = 0; i < 5; i++) { const y = top + 0.03 + i * 0.03, w = 0.03 + i * 0.006; g.beginPath(); ell(g, cx - 0.006 * (i % 2), y, w, 0.02); fillInk(g, L.second, 0.005); g.beginPath(); g.moveTo(cx - w * 0.7, y + 0.004); g.quadraticCurveTo(cx, y + 0.016, cx + w * 0.7, y + 0.004); g.lineWidth = 0.0028; g.strokeStyle = 'rgba(36,23,38,.35)'; g.stroke(); }
    g.beginPath(); g.rect(cx - 0.05, top - 0.01, 0.1, 0.03); fillInk(g, L.second, 0.005);
  }
  if (L.outfit === 'royal') {
    // ermine cape over the shoulders + gold chain of office with a medallion
    const P = back ? () => { g.moveTo(-0.205, top + 0.07); g.quadraticCurveTo(-0.2, top - 0.035, 0, top - 0.03); g.quadraticCurveTo(0.2, top - 0.035, 0.205, top + 0.07); g.quadraticCurveTo(0.15, top + 0.3, 0, top + 0.31); g.quadraticCurveTo(-0.15, top + 0.3, -0.205, top + 0.07); g.closePath(); }
      : () => { g.moveTo(-0.215, top + 0.08); g.quadraticCurveTo(-0.21, top - 0.04, 0, top - 0.03); g.quadraticCurveTo(0.21, top - 0.04, 0.215, top + 0.08); g.quadraticCurveTo(0.2, top + 0.2, 0.12, top + 0.22); g.quadraticCurveTo(0.03, top + 0.19, 0.0, top + 0.13); g.quadraticCurveTo(-0.03, top + 0.19, -0.12, top + 0.22); g.quadraticCurveTo(-0.2, top + 0.2, -0.215, top + 0.08); g.closePath(); };
    inkUnder(g, P, 0.7); g.beginPath(); P(); g.fillStyle = L.second; g.fill(); celBand(g, P, 0.03, -0.015, '#dcd6e4'); g.beginPath(); P(); inkS(g, 0.0095);
    g.save(); g.beginPath(); P(); g.clip(); let r = 0; for (let y = top + 0.0; y < top + 0.3; y += 0.045, r++) for (let x = -0.2 + (r % 2) * 0.025; x < 0.21; x += 0.05) ermineSpot(g, x, y); g.restore();
    if (!back && !side) {
      for (let i = 0; i <= 12; i++) { const t = (i - 6) / 6, x = t * 0.13, y = top + 0.1 + 0.11 * (1 - t * t); g.beginPath(); ell(g, x, y, 0.011, 0.008, t * 0.6); fillInk(g, L.accent, 0.003); }
      g.beginPath(); g.arc(0, top + 0.245, 0.03, 0, 7); fillInk(g, L.accent, 0.006); g.beginPath(); g.arc(0, top + 0.245, 0.016, 0, 7); fillInk(g, '#2f5fa8', 0.004);
      g.beginPath(); g.arc(-0.006, top + 0.237, 0.005, 0, 7); g.fillStyle = '#fff'; g.fill();
    }
  }
  if (L.outfit === 'armor') {
    // steel breastplate (peascod point), tassets, buff collar, sash + bow
    const cx = fx;
    if (!back) {
      const P = side ? () => { g.moveTo(-0.11, top + 0.05); g.lineTo(0.1, top + 0.05); g.quadraticCurveTo(0.19, top + 0.25, 0.14, -0.06); g.lineTo(-0.11, -0.04); g.closePath(); }
        : () => { g.moveTo(-0.155, top + 0.05); g.quadraticCurveTo(-0.07, top + 0.08, 0, top + 0.06); g.quadraticCurveTo(0.07, top + 0.08, 0.155, top + 0.05); g.quadraticCurveTo(0.185, -0.15, 0.15, -0.06); g.quadraticCurveTo(0.06, -0.06, 0, -0.025); g.quadraticCurveTo(-0.06, -0.06, -0.15, -0.06); g.quadraticCurveTo(-0.185, -0.15, -0.155, top + 0.05); g.closePath(); };
      // tassets first (under the plate)
      for (const sx of side ? [1] : [-1, 1]) for (let k = 0; k < 2; k++) { const y0 = -0.075 + k * 0.045; pathFill(g, [[cx + sx * 0.015, y0], [cx + sx * 0.155, y0 - 0.01], [cx + sx * 0.165, y0 + 0.06], [cx + sx * 0.02, y0 + 0.07]], shade(L.main, -0.06 * k), 0.007);
        g.beginPath(); g.arc(cx + sx * 0.09, y0 + 0.012, 0.0055, 0, 7); g.fillStyle = INK; g.fill(); }
      inkUnder(g, P, 0.8); g.beginPath(); P(); g.fillStyle = L.main; g.fill(); celBand(g, P, 0.035, -0.02, '#b8b4c8');
      g.save(); g.beginPath(); P(); g.clip();
      g.beginPath(); ell(g, cx - 0.07, top + 0.2, 0.025, 0.13, -0.15); g.fillStyle = 'rgba(255,255,255,.55)'; g.fill();
      g.beginPath(); ell(g, cx + 0.07, top + 0.16, 0.01, 0.06, 0.1); g.fillStyle = 'rgba(255,255,255,.35)'; g.fill();
      g.restore(); g.beginPath(); P(); inkS(g, 0.01);
      if (!side) lineP([[0, top + 0.07], [0, -0.03]], 0.005, 'rgba(36,23,38,.5)');
      for (const [x, y] of [[-0.14, top + 0.07], [0.14, top + 0.07], [-0.15, -0.07], [0.15, -0.07]] as Pt[]) if (!side || x > 0) { g.beginPath(); g.arc(cx + x * (side ? 0.7 : 1), y, 0.0065, 0, 7); fillInk(g, '#e8e8ec', 0.003); }
      // buff collar
      g.beginPath(); g.moveTo(cx - 0.09, top + 0.0); g.quadraticCurveTo(cx, top + 0.075, cx + 0.09, top + 0.0); g.lineTo(cx + 0.07, top - 0.03); g.quadraticCurveTo(cx, top + 0.02, cx - 0.07, top - 0.03); g.closePath(); fillInk(g, L.second, 0.006);
    } else { const P = () => { g.moveTo(-0.15, top + 0.04); g.lineTo(0.15, top + 0.04); g.lineTo(0.15, -0.06); g.lineTo(-0.15, -0.06); g.closePath(); }; inkUnder(g, P, 0.6); g.beginPath(); P(); g.fillStyle = L.main; g.fill(); g.beginPath(); P(); inkS(g, 0.01); }
    if (L.sash && !side) sashD(L.sash, back ? 0.14 : -0.15, top + 0.07, back ? -0.15 : 0.15, -0.05);
  }
  if (L.outfit === 'cassock' && !back) {
    // roman collar: black stand-up band + white tab
    const cx = fx; g.beginPath(); g.rect(cx - 0.06, top - 0.012, 0.12, 0.03); fillInk(g, L.main, 0.006);
    g.beginPath(); g.rect(cx - 0.014, top - 0.004, 0.028, 0.022); fillInk(g, L.second, 0.004);
  }
}

// =====================================================================================================================
// EMOTION FX + HAND PROPS
// =====================================================================================================================
/** cloud puff for steam (white) / smoke (grey): union of circles with ink */
export function puffTex(kind: 'steam' | 'smoke', v = 0): PartTex {
  return mk(`puff:${kind}:${v}`, 0.3, 0.24, 0.15, 0.12, 700, (g) => {
    rs = 31 + v * 7; const cs: [number, number, number][] = [[0, 0, 0.055]];
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + rnd() * 0.5; cs.push([Math.cos(a) * 0.05, Math.sin(a) * 0.035, 0.034 + rnd() * 0.014]); }
    const col = kind === 'steam' ? '#ffffff' : '#9a949c';
    rawInk++; g.fillStyle = kind === 'steam' ? '#cfc8d6' : INK; for (const [x, y, r] of cs) { g.beginPath(); g.arc(x + 0.003, y + 0.004, r + 0.008, 0, 7); g.fill(); }
    g.fillStyle = shade(col, -0.1); for (const [x, y, r] of cs) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    g.fillStyle = col; for (const [x, y, r] of cs) { g.beginPath(); g.arc(x - r * 0.15, y - r * 0.18, r * 0.78, 0, 7); g.fill(); } rawInk--;
  });
}
/** tear bead (cry streams / cry-laugh jets) */
export function tearTex(): PartTex {
  return mk('tear', 0.06, 0.08, 0.03, 0.03, 900, (g) => {
    g.beginPath(); g.moveTo(0, -0.02); g.quadraticCurveTo(0.022, 0.012, 0.014, 0.024); g.quadraticCurveTo(0, 0.034, -0.014, 0.024); g.quadraticCurveTo(-0.022, 0.012, 0, -0.02); g.closePath(); fillInk(g, '#8fd2f2', 0.006);
    g.beginPath(); ell(g, -0.005, 0.012, 0.004, 0.007); g.fillStyle = '#fff'; g.fill();
  });
}
/** stream of tears running down the cheek (crying): long blue band, anchor at the top */
export function streamTex(): PartTex {
  return mk('tstream', 0.06, 0.2, 0.03, 0.005, 900, (g) => {
    const P = () => { g.moveTo(-0.01, 0); g.quadraticCurveTo(-0.016, 0.1, -0.012, 0.16); g.quadraticCurveTo(0, 0.18, 0.012, 0.16); g.quadraticCurveTo(0.016, 0.1, 0.01, 0); g.closePath(); };
    g.beginPath(); P(); fillInk(g, '#8fd2f2', 0.006); g.beginPath(); g.moveTo(-0.003, 0.01); g.lineTo(-0.005, 0.14); g.lineWidth = 0.004; g.strokeStyle = '#fff'; rawInk++; g.stroke(); rawInk--;
  });
}
/** emanata: 3 short strokes radiating from a point (pops, yells) */
export function tickTex(): PartTex {
  return mk('ticks', 0.16, 0.16, 0.08, 0.08, 900, (g) => {
    for (const a of [-0.55, 0, 0.55]) { const c = Math.cos(a - Math.PI / 2), s2 = Math.sin(a - Math.PI / 2); brush(g, [c * 0.03, s2 * 0.03], [c * 0.05, s2 * 0.05], [c * 0.072, s2 * 0.072], 0.012, 0.012, 0.004); }
  });
}
/** anger vein: the red cross-pop mark at the temple */
export function veinTex(): PartTex {
  return mk('vein', 0.1, 0.1, 0.05, 0.05, 900, (g) => {
    for (const [a, b] of [[0.25, 1.3], [1.85, 2.9], [3.4, 4.45], [4.95, 6.0]]) { g.beginPath(); g.arc(Math.cos((a + b) / 2) * 0.03, Math.sin((a + b) / 2) * 0.03, 0.02, a + Math.PI, b + Math.PI); g.lineWidth = 0.009; g.strokeStyle = '#d4303a'; rawInk++; g.stroke(); rawInk--; }
  });
}
/** soft pink cheek blush (transparent material in the rig) */
export function blushTex(): PartTex {
  return mk('blush', 0.4, 0.12, 0.2, 0.06, 500, (g) => {
    for (const s of [-1, 1]) { const gr = g.createRadialGradient(s * 0.125, 0, 0, s * 0.125, 0, 0.048); gr.addColorStop(0, 'rgba(244,120,140,1)'); gr.addColorStop(0.6, 'rgba(244,120,140,.85)'); gr.addColorStop(1, 'rgba(244,120,140,0)');
      g.save(); g.translate(s * 0.125, 0); g.scale(1, 0.55); g.translate(-s * 0.125, 0); g.fillStyle = gr; g.beginPath(); g.arc(s * 0.125, 0, 0.05, 0, 7); g.fill(); g.restore();
      for (let i = 0; i < 3; i++) { const x = s * 0.125 + (i - 1) * 0.016; g.beginPath(); g.moveTo(x + 0.006, -0.01); g.lineTo(x - 0.004, 0.01); g.lineWidth = 0.004; g.strokeStyle = 'rgba(214,80,100,.9)'; rawInk++; g.stroke(); rawInk--; } }
  });
}
export type PropK = 'drop' | 'hammer' | 'pistol' | 'rod' | 'glass' | 'bucket' | 'crucifix' | 'cup' | 'keg' | 'pencil' | 'suitcase' | 'cane' | 'papers';
/** hand props. Frame: origin = hand centre; +y = along the forearm (away from the elbow) for 'aligned' props; upright props are
 *  counter-rotated by the rig so +y is world-down. */
export const PROP_UPRIGHT: Record<PropK, boolean> = {drop: true, hammer: false, pistol: false, rod: false, glass: true, bucket: true, crucifix: true, cup: true, keg: true, pencil: false, suitcase: true, cane: true, papers: true};
export function propTex(k: PropK): PartTex {
  if (k === 'crucifix') return mk('prop:crucifix', 0.34, 0.6, 0.17, 0.48, 1100, (g) => {   // gripped at the lower stem, cross stands up out of the fist (world-upright)
    g.save(); g.scale(1.5, 1.5);
    const P = () => { g.moveTo(-0.013, 0.06); g.lineTo(-0.013, -0.175); g.lineTo(-0.068, -0.175); g.lineTo(-0.068, -0.202); g.lineTo(-0.013, -0.202); g.lineTo(-0.013, -0.29);
      g.lineTo(0.013, -0.29); g.lineTo(0.013, -0.202); g.lineTo(0.068, -0.202); g.lineTo(0.068, -0.175); g.lineTo(0.013, -0.175); g.lineTo(0.013, 0.06); g.closePath(); };
    g.beginPath(); P(); fillInk(g, '#e2b23a', 0.006);
    g.save(); g.beginPath(); P(); g.clip(); g.fillStyle = 'rgba(255,246,200,.55)'; g.fillRect(-0.013, -0.29, 0.008, 0.35); g.fillRect(-0.068, -0.202, 0.136, 0.007); g.fillStyle = 'rgba(150,90,20,.35)'; g.fillRect(0.006, -0.29, 0.007, 0.35); g.restore();
    g.restore();
  });
  return mk(`prop:${k}`, 0.5, k === 'rod' || k === 'cane' ? 0.85 : 0.6, 0.25, 0.2, 1100, (g) => {
    if (k === 'pencil') { g.beginPath(); g.rect(-0.008, -0.03, 0.016, 0.13); fillInk(g, '#e8b830', 0.005); g.beginPath(); g.moveTo(-0.008, 0.1); g.lineTo(0, 0.13); g.lineTo(0.008, 0.1); g.closePath(); fillInk(g, '#e8d0a8', 0.004); g.beginPath(); g.rect(-0.008, -0.045, 0.016, 0.016); fillInk(g, '#d87080', 0.004); }
    if (k === 'suitcase') { // hangs from the fist by its handle (upright: +y = world down)
      g.beginPath(); g.arc(0, 0.03, 0.03, Math.PI, 0, true); g.lineWidth = 0.012; g.strokeStyle = INK; g.stroke();
      g.beginPath(); g.roundRect(-0.16, 0.035, 0.32, 0.22, 0.02); fillInk(g, '#8a5a32', 0.008);
      g.fillStyle = 'rgba(60,30,15,.5)'; g.fillRect(-0.16, 0.06, 0.32, 0.012); for (const x of [-0.09, 0.09]) { g.fillStyle = '#4a2e1a'; g.fillRect(x - 0.012, 0.035, 0.024, 0.22); g.fillStyle = '#d8b850'; g.fillRect(x - 0.014, 0.1, 0.028, 0.02); }
      g.fillStyle = 'rgba(255,220,170,.25)'; g.fillRect(-0.15, 0.075, 0.3, 0.02); }
    if (k === 'cane') { g.beginPath(); g.moveTo(-0.05, -0.02); g.quadraticCurveTo(-0.05, -0.06, -0.015, -0.06); g.quadraticCurveTo(0.012, -0.06, 0.012, -0.02); g.lineTo(0.012, 0.44); g.lineTo(-0.008, 0.44); g.lineTo(-0.008, -0.02); g.quadraticCurveTo(-0.008, -0.04, -0.02, -0.04); g.quadraticCurveTo(-0.032, -0.04, -0.032, -0.02); g.closePath(); fillInk(g, '#6a4226', 0.006); }
    if (k === 'papers') { for (const [dx, dy, c] of [[0.012, 0.01, '#e8e2d2'], [0, 0, '#faf8f0']] as [number, number, string][]) { g.beginPath(); g.rect(-0.07 + dx, -0.02 + dy, 0.16, 0.2); fillInk(g, c, 0.006); }
      g.strokeStyle = 'rgba(60,70,120,.55)'; g.lineWidth = 0.004; for (let y = 0.02; y < 0.17; y += 0.022) { g.beginPath(); g.moveTo(-0.05, y); g.lineTo(0.07, y); g.stroke(); } }
    if (k === 'drop') { // Prince Rupert's drop: held by the tail between finger and thumb, glass bulb hanging below
      const P = () => { g.moveTo(-0.002, -0.03); g.bezierCurveTo(0.004, 0.02, 0.03, 0.05, 0.026, 0.085); g.bezierCurveTo(0.024, 0.115, -0.024, 0.115, -0.026, 0.085); g.bezierCurveTo(-0.03, 0.055, -0.006, 0.02, -0.002, -0.03); g.closePath(); };
      g.beginPath(); P(); g.fillStyle = '#d8eef8'; g.fill(); g.save(); g.beginPath(); P(); g.clip(); g.beginPath(); ell(g, 0.006, 0.09, 0.022, 0.02); g.fillStyle = '#a8d4ec'; g.fill(); g.restore();
      g.beginPath(); P(); inkS(g, 0.0065);
      g.beginPath(); ell(g, -0.01, 0.075, 0.006, 0.012, 0.3); g.fillStyle = '#fff'; g.fill(); g.beginPath(); g.arc(0.012, 0.096, 0.003, 0, 7); g.fill();
      for (const [x, y, a] of [[-0.05, 0.07, 3.6], [0.05, 0.06, -0.4], [0.0, 0.135, 1.57]] as [number, number, number][]) brush(g, [x, y], [x + Math.cos(a) * 0.01, y + Math.sin(a) * 0.01], [x + Math.cos(a) * 0.02, y + Math.sin(a) * 0.02], 0.004, 0.006, 0.002, '#fff8c0');   // glints
    }
    if (k === 'glass') { const P = () => { g.moveTo(-0.035, -0.02); g.lineTo(0.035, -0.02); g.lineTo(0.026, 0.09); g.lineTo(-0.026, 0.09); g.closePath(); }; g.beginPath(); P(); fillInk(g, '#d8eef8', 0.007); g.beginPath(); g.rect(-0.03, 0.03, 0.06, 0.05); g.fillStyle = '#c84040'; g.fill(); }
    if (k === 'hammer') { // handle along +y, iron head at the far end
      g.beginPath(); g.rect(-0.012, -0.03, 0.024, 0.3); fillInk(g, '#a8703a', 0.007);
      g.beginPath(); g.rect(-0.06, 0.24, 0.12, 0.055); fillInk(g, '#6a7078', 0.009); g.beginPath(); g.rect(-0.05, 0.25, 0.1, 0.012); g.fillStyle = 'rgba(255,255,255,.35)'; g.fill();
    }
    if (k === 'pistol') { // flintlock: grip in the hand, barrel along +y
      const P = () => { g.moveTo(-0.018, -0.04); g.quadraticCurveTo(-0.035, 0.0, -0.014, 0.03); g.lineTo(-0.012, 0.21); g.lineTo(0.012, 0.21); g.lineTo(0.016, 0.03); g.quadraticCurveTo(0.03, -0.02, 0.02, -0.05); g.closePath(); };
      g.beginPath(); P(); fillInk(g, '#7a4a28', 0.008); g.beginPath(); g.rect(-0.009, 0.05, 0.018, 0.17); fillInk(g, '#5a6068', 0.006);
      g.beginPath(); g.rect(0.012, 0.0, 0.02, 0.03); fillInk(g, '#c8a040', 0.005);
    }
    if (k === 'rod') { g.beginPath(); g.rect(-0.011, -0.12, 0.022, 0.66); fillInk(g, '#3a3640', 0.006); g.beginPath(); g.moveTo(-0.02, 0.54); g.lineTo(0, 0.62); g.lineTo(0.02, 0.54); g.closePath(); fillInk(g, '#e2b23a', 0.005); g.beginPath(); g.rect(-0.016, 0.525, 0.032, 0.02); fillInk(g, '#e2b23a', 0.004); }   // the same iron rod + gold tip as on the barn
    if (k === 'cup') { // tin mug held in the fist, steam curl above
      const P = () => { g.moveTo(-0.045, -0.06); g.lineTo(0.045, -0.06); g.lineTo(0.04, 0.05); g.lineTo(-0.04, 0.05); g.closePath(); };
      g.beginPath(); P(); fillInk(g, '#c8ccd4', 0.007); g.beginPath(); g.ellipse(0, -0.06, 0.045, 0.012, 0, 0, 7); fillInk(g, '#5a3a22', 0.005);
      g.beginPath(); g.arc(0.055, -0.005, 0.025, -1.4, 1.4); g.lineWidth = 0.009; g.strokeStyle = INK; g.stroke();
      brush(g, [0.0, -0.08], [0.02, -0.11], [-0.01, -0.15], 0.002, 0.006, 0.001, 'rgba(255,255,255,.8)');
    }
    if (k === 'keg') { // powder keg hugged against the belly: hands grip the top rim, staves + two iron hoops, POLVERE stencil
      const P = () => { g.moveTo(-0.13, -0.05); g.quadraticCurveTo(-0.165, 0.1, -0.13, 0.25); g.lineTo(0.13, 0.25); g.quadraticCurveTo(0.165, 0.1, 0.13, -0.05); g.closePath(); };
      g.beginPath(); P(); fillInk(g, '#a8683a', 0.008);
      g.save(); g.beginPath(); P(); g.clip(); g.strokeStyle = 'rgba(70,35,15,.45)'; g.lineWidth = 0.004; for (const x of [-0.08, -0.03, 0.02, 0.07]) { g.beginPath(); g.moveTo(x, -0.06); g.quadraticCurveTo(x * 1.25, 0.1, x, 0.26); g.stroke(); }
      g.fillStyle = 'rgba(255,220,170,.25)'; g.fillRect(-0.12, -0.06, 0.035, 0.32); g.restore();
      for (const y of [0.0, 0.2]) { g.beginPath(); g.moveTo(-0.142, y); g.quadraticCurveTo(0, y + 0.018, 0.142, y); g.lineWidth = 0.016; g.strokeStyle = '#3a3438'; g.stroke(); }
      g.fillStyle = '#2a1a14'; g.font = 'bold 0.038px Georgia, serif'; g.textAlign = 'center'; g.fillText('POLVERE', 0, 0.115);
    }
    if (k === 'bucket') { const P = () => { g.moveTo(-0.07, 0.05); g.lineTo(0.07, 0.05); g.lineTo(0.055, 0.17); g.lineTo(-0.055, 0.17); g.closePath(); }; g.beginPath(); g.arc(0, 0.05, 0.065, Math.PI, 0); g.lineWidth = 0.008; g.strokeStyle = INK; g.stroke(); g.beginPath(); P(); fillInk(g, '#8a6a48', 0.008); }
  });
}
/** framing boxes for every hat: [top above the head centre (m, headK 1), half-width / rx]. camera.ts HAT_TOP/HAT_W should read this. */
export const HAT_BOX: Record<string, [number, number]> = {fedora: [0.34, 1.4], boater: [0.3, 1.32], cloche: [0.33, 1.2], cap: [0.29, 1.15],
  flatcap: [0.34, 1.2], saturno: [0.31, 1.62], tricorn: [0.35, 1.4], bonnet: [0.37, 1.25], kerchief: [0.36, 1.2], cavalier: [0.43, 1.6], crown: [0.49, 1.0], morion: [0.43, 1.5], jester: [0.45, 1.6], furhat: [0.55, 1.05], turban: [0.42, 1.2]};
/** big hair (wigs) framing: [top above the head centre, half-width / rx] */
export const HAIR_BOX: Record<string, [number, number]> = {curls: [0.29, 1.25], bigwig: [0.39, 1.48], ringlets: [0.29, 1.2], powder: [0.38, 1.42]};

// ---------------------------------------------------------------------------------------------------------------------
// round 3: DUKE PERIWIG. Tall powdered full-bottomed wig, grey-lilac with darker ink: a smooth mass beside the face
// (no round blobs at cheek / hand height) that falls past the shoulders in long ROLLED curls (vertical tubes with roll hatching).
function periwigBack(g: G, L: Look, rx: number, ry: number, view: View) {
  const col = L.hair, dk = shade(col, -0.42), side = view === 'side', sx0 = side ? -rx * 0.25 : 0;
  // two long falls framing the chest (centre stays behind the head, so the coat front is never covered)
  const P = () => {
    g.moveTo(sx0, -ry * 1.36);
    g.bezierCurveTo(sx0 + rx * 0.95, -ry * 1.48, sx0 + rx * 1.34, -ry * 0.82, sx0 + rx * (side ? 0.9 : 1.22), -ry * 0.1);
    g.bezierCurveTo(sx0 + rx * (side ? 0.9 : 1.2), ry * 0.55, sx0 + rx * 1.42, ry * 1.15, sx0 + rx * 1.36, ry * 1.9);
    const fall = (s2: number) => { const N = 4; for (let i = 0; i < N; i++) { const x0 = s2 * rx * (1.36 - 0.8 * i / N), x1 = s2 * rx * (1.36 - 0.8 * (i + 1) / N); g.quadraticCurveTo(sx0 + (x0 + x1) / 2, ry * (2.1 - (i % 2) * 0.06), sx0 + x1, ry * 1.9); } };
    if (!side) { fall(1); g.quadraticCurveTo(sx0 + rx * 0.5, ry * 1.3, sx0 + rx * 0.45, ry * 0.8); g.lineTo(sx0 - rx * 0.45, ry * 0.8); g.quadraticCurveTo(sx0 - rx * 0.5, ry * 1.3, sx0 - rx * 0.56, ry * 1.9); g.lineTo(sx0 - rx * 0.56, ry * 1.9);
      { const N = 4; for (let i = 0; i < N; i++) { const x0 = -rx * (0.56 + 0.8 * i / N), x1 = -rx * (0.56 + 0.8 * (i + 1) / N); g.quadraticCurveTo(sx0 + (x0 + x1) / 2, ry * (2.1 - (i % 2) * 0.06), sx0 + x1, ry * 1.9); } } }
    else { const N = 8; for (let i = 0; i < N; i++) { const x0 = sx0 + rx * (1.36 - 2.72 * i / N), x1 = sx0 + rx * (1.36 - 2.72 * (i + 1) / N); g.quadraticCurveTo((x0 + x1) / 2, ry * (2.12 - (i % 2) * 0.08), x1, ry * 1.9); } }
    g.bezierCurveTo(sx0 - rx * 1.42, ry * 1.15, sx0 - rx * 1.2, ry * 0.55, sx0 - rx * 1.22, -ry * 0.1);
    g.bezierCurveTo(sx0 - rx * 1.34, -ry * 0.82, sx0 - rx * 0.95, -ry * 1.48, sx0, -ry * 1.36); g.closePath(); };
  inkUnder(g, P); g.beginPath(); P(); g.fillStyle = col; g.fill(); celBand(g, P, 0.035, -0.02, '#c6bcd6'); g.beginPath(); P(); inkS(g);
  // long rolled curls below the jaw: tubes with spiral hatching
  g.save(); g.beginPath(); P(); g.clip();
  for (const sx of [-1, 1]) for (let t = 0; t < 3; t++) {
    const x = sx0 + sx * rx * (0.72 + 0.22 * t), y0 = ry * (0.75 + 0.06 * t), y1 = ry * 2.0;
    g.beginPath(); g.moveTo(x - sx * rx * 0.085, y0); g.lineTo(x - sx * rx * 0.085, y1); g.moveTo(x + sx * rx * 0.085, y0 + 0.02); g.lineTo(x + sx * rx * 0.085, y1); g.lineWidth = 0.006; g.strokeStyle = dk; g.stroke();
    for (let y = y0 + 0.03; y < y1; y += ry * 0.13) { g.beginPath(); g.moveTo(x - rx * 0.08, y); g.quadraticCurveTo(x, y + 0.03, x + rx * 0.08, y - 0.006); g.lineWidth = 0.0045; g.strokeStyle = dk; g.stroke(); }
  }
  // flowing strands in the upper mass
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) brush(g, [sx0 + sx * rx * (0.45 + 0.25 * i), -ry * (1.25 - 0.08 * i)], [sx0 + sx * rx * (1.25 + 0.05 * i), -ry * 0.6], [sx0 + sx * rx * (1.08 + 0.1 * i), ry * 0.5], 0.003, 0.0065, 0.001, dk);
  g.restore();
}
function periwigFront(g: G, L: Look, rx: number, ry: number, view: View) {
  if (view === 'back') return;
  const col = L.hair, dk = shade(col, -0.42), side = view === 'side';
  const C = side ? () => { g.moveTo(rx * 0.55, -ry * 0.95); g.quadraticCurveTo(rx * 0.1, -ry * 0.55, -rx * 0.25, -ry * 0.25); g.lineTo(-rx * 0.4, ry * 0.5); g.lineTo(-rx * 1.1, ry * 0.4); g.bezierCurveTo(-rx * 1.3, -ry * 0.8, -rx * 0.6, -ry * 1.45, rx * 0.2, -ry * 1.32); g.closePath(); }
    : () => { g.moveTo(-rx * 1.08, ry * 0.42); g.bezierCurveTo(-rx * 1.22, -ry * 0.6, -rx * 0.85, -ry * 1.44, -rx * 0.08, -ry * 1.32); g.lineTo(0, -ry * 1.2); g.lineTo(rx * 0.08, -ry * 1.32);
      g.bezierCurveTo(rx * 0.85, -ry * 1.44, rx * 1.22, -ry * 0.6, rx * 1.08, ry * 0.42);
      g.quadraticCurveTo(rx * 0.9, ry * 0.12, rx * 0.86, -ry * 0.28); g.quadraticCurveTo(rx * 0.62, -ry * 0.7, rx * 0.12, -ry * 0.66); g.lineTo(0, -ry * 0.8); g.lineTo(-rx * 0.12, -ry * 0.66);
      g.quadraticCurveTo(-rx * 0.62, -ry * 0.7, -rx * 0.86, -ry * 0.28); g.quadraticCurveTo(-rx * 0.9, ry * 0.12, -rx * 1.08, ry * 0.42); g.closePath(); };
  inkUnder(g, C, 0.7); g.beginPath(); C(); g.fillStyle = col; g.fill(); celBand(g, C, 0.03, 0.02, '#c6bcd6'); g.beginPath(); C(); inkS(g);
  if (!side) for (const sx of [-1, 1]) for (let i = 0; i < 4; i++)   // swept-back strands from the parting
    brush(g, [sx * rx * 0.12, -ry * (1.2 - i * 0.12)], [sx * rx * (0.75 + 0.05 * i), -ry * (1.2 - i * 0.05)], [sx * rx * (1.02 - 0.02 * i), -ry * (0.3 - i * 0.12)], 0.002, 0.006, 0.001, dk);
}

// ---------- X-RAY (electrocution gag): the character flashes to a dark-blue silhouette with glowing white bones ----------
const XR_FLESH = '#16224e', XR_GLOW = '#8fe8ff', XR_BONE = '#f4fbff';
function xrStroke(g: G, w: number, col: string) { rawInk++; g.lineWidth = w; g.strokeStyle = col; g.stroke(); rawInk--; }
/** limb: blue tapered flesh, cyan rim, white bone with knobbly ends */
export function xrayLimb(len: number, w0 = 0.032, w1 = 0.026): InkFill {
  const key = `xr:limb:${len.toFixed(3)}:${w0}`;
  const box = (g: G) => { g.translate(0, 0); };
  void box;
  const pad = 0.03, W = w0 + 2 * pad, H = len + 2 * pad;
  const shape = (g: G, grow: number, col: string) => { rawInk++; g.fillStyle = col; g.beginPath(); g.moveTo(-w0 / 2 - grow, 0); g.lineTo(-w1 / 2 - grow, len); g.lineTo(w1 / 2 + grow, len); g.lineTo(w0 / 2 + grow, 0); g.closePath(); g.fill();
    g.beginPath(); g.arc(0, 0, w0 / 2 + grow, 0, 7); g.fill(); g.beginPath(); g.arc(0, len, w1 / 2 + grow, 0, 7); g.fill(); rawInk--; };
  return {
    ink: mk(key + ':ink', W, H, W / 2, pad, 900, (g) => shape(g, 0.006, XR_GLOW)),
    fill: mk(key + ':fill', W, H, W / 2, pad, 900, (g) => {
      shape(g, 0, XR_FLESH);
      g.beginPath(); g.moveTo(0, 0.012); g.lineTo(0, len - 0.012); xrStroke(g, w1 * 0.32, XR_BONE);
      for (const y of [0.012, len - 0.012]) for (const dx of [-1, 1]) { g.beginPath(); g.arc(dx * w1 * 0.16, y, w1 * 0.2, 0, 7); g.fillStyle = XR_BONE; g.fill(); }
    }),
  };
}
/** hand: blue mitt with white finger bones */
export function xrayHand(r = 0.03): InkFill {
  const key = `xr:hand:${r}`, W = r * 4, H = r * 4;
  return {
    ink: mk(key + ':ink', W, H, W / 2, H / 2, 900, (g) => { g.beginPath(); g.arc(0, 0, r + 0.006, 0, 7); g.fillStyle = XR_GLOW; g.fill(); }),
    fill: mk(key + ':fill', W, H, W / 2, H / 2, 900, (g) => { g.beginPath(); g.arc(0, 0, r, 0, 7); g.fillStyle = XR_FLESH; g.fill();
      for (const a of [-0.5, 0, 0.5]) { g.beginPath(); g.moveTo(0, -r * 0.2); g.lineTo(Math.sin(a) * r * 0.8, r * 0.8); xrStroke(g, r * 0.22, XR_BONE); } }),
  };
}
/** body: the character's own sack silhouette in x-ray blue, spine + ribcage + pelvis */
export function xrayBodyTex(who: Who, view: View): PartTex {
  const L = LOOKS[who], {wt, wb} = bodyDims(L, view), top = -SK.TOP, bot = SK.BOT + (L.hem ?? 0), W = Math.max(wt, wb) * 1.6 + 0.14;
  const pts = sackPts(top, bot, sackFor(who, view));
  return mk(`xr:body:${who}:${view}`, W, SK.TOP + bot + 0.22, W / 2, SK.TOP + 0.06, 900, (g) => {
    const P = () => poly(g, pts);
    g.save(); g.beginPath(); P(); g.lineWidth = 0.014; g.strokeStyle = XR_GLOW; rawInk++; g.stroke(); rawInk--; g.fillStyle = XR_FLESH; g.fill(); g.restore();
    const sw = Math.min(wt, wb) * 0.5, y0 = top + 0.03;
    g.beginPath(); g.moveTo(0, y0); g.lineTo(0, bot - 0.06); xrStroke(g, 0.016, XR_BONE);                     // spine
    for (let i = 0; i < 5; i++) { const y = y0 + 0.035 + i * 0.038, w = sw * (1 - i * 0.08);                     // ribs
      for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, y); g.quadraticCurveTo(s * w * 0.9, y - 0.02, s * w, y + 0.025); xrStroke(g, 0.011, XR_BONE); } }
    const py = bot - 0.11; g.beginPath(); g.ellipse(0, py, sw * 0.7, 0.05, 0, 0, 7); xrStroke(g, 0.013, XR_BONE);   // pelvis
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, y0 + 0.005); g.lineTo(s * sw * 0.95, y0 + 0.012); xrStroke(g, 0.012, XR_BONE); }   // collarbones
  });
}
/** head: blue ball with a cartoon skull (big dark eye sockets, nose hole, teeth) */
export function xrayHeadTex(who: Who): PartTex {
  const k = LOOKS[who].headK ?? 1, rx = SK.RX * k, ry = SK.RY * k;
  return mk(`xr:head:${who}`, rx * 2.8, ry * 3.0, rx * 1.4, ry * 1.6, 1150, (g) => {
    g.beginPath(); ell(g, 0, 0, rx, ry); g.fillStyle = XR_FLESH; g.fill(); rawInk++; g.lineWidth = 0.014; g.strokeStyle = XR_GLOW; g.stroke(); rawInk--;
    g.beginPath(); ell(g, 0, -ry * 0.12, rx * 0.72, ry * 0.66); g.fillStyle = XR_BONE; g.fill();                 // cranium
    g.beginPath(); g.rect(-rx * 0.36, ry * 0.3, rx * 0.72, ry * 0.3); g.fill();                                    // jaw
    g.fillStyle = XR_FLESH; for (const s of [-1, 1]) { g.beginPath(); ell(g, s * rx * 0.3, -ry * 0.05, rx * 0.2, ry * 0.2); g.fill(); }   // sockets
    g.beginPath(); g.moveTo(0, ry * 0.12); g.lineTo(-rx * 0.07, ry * 0.26); g.lineTo(rx * 0.07, ry * 0.26); g.closePath(); g.fill();     // nose
    for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * rx * 0.13, ry * 0.36); g.lineTo(i * rx * 0.13, ry * 0.56); xrStroke(g, 0.006, XR_FLESH); }   // teeth
  });
}
