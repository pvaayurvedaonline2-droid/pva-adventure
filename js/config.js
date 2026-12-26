// ───────────────────────────────────────────────────────────
//  PVA ADVENTURE: everything you may want to edit is here.
// ───────────────────────────────────────────────────────────
export const CONFIG = {
  // Put your official logo in the project (for example "assets/logo.png") and
  // write its path here. It then replaces the drawn emblem everywhere.
  logo: '',

  // Prize wheel. odds = weight ÷ total weight of the prizes still in stock.
  // stock 0 = never awarded. Also editable in the game: Pause → Prize setup.
  prizes: [
    { id: 'tea',     name: 'Herbal Tea Gift Pack',          weight: 30, stock: 50, color: '#1f7a4d' },
    { id: 'soap',    name: 'Ayurvedic Herbal Soap',         weight: 25, stock: 50, color: '#e8a628' },
    { id: 'oil',     name: 'Herbal Hair Oil',               weight: 18, stock: 30, color: '#c2452d' },
    { id: 'kit',     name: 'Ayurvedic Wellness Kit',        weight: 7,  stock: 10, color: '#1c6f8c' },
    { id: 'star',    name: 'PVA Special Souvenir',          weight: 12, stock: 25, color: '#8a3b78' },
    { id: 'voucher', name: 'Wellness Consultation Voucher', weight: 8,  stock: 10, color: '#e2703a' },
  ],
  freeSpins: 1,          // spins every player starts with
  giftsPerExtraSpin: 4,  // every N gift boxes found = one more spin
};

export const GIFT_NAMES = [
  'Tulsi seed packet', 'Brass lamp charm', 'Coconut shell bowl', 'Sandalwood beads', 'Lotus bookmark',
  'Herbal bath sachet', 'Clay diya', 'Cardamom pouch', 'Kasavu ribbon', 'Vetiver fan', 'Jasmine garland',
  'Palm leaf notebook', 'Copper cup', 'Turmeric root', 'Banana leaf plate',
];

const NOTE = 'This is general information, not medical advice. A qualified Ayurvedic physician decides what suits each person.';
export const INFO = {
  about: { title: 'About PVA', text: ['PVA Ayurvedic Hospital & Panchakarma Institute is in Kannur, Kerala.', 'This building has a reception and institute on the ground floor, treatment rooms on the first floor, and a wellness and game zone on the second floor.'] },
  treatments: { title: 'Treatment information', text: ['The first floor has a Panchakarma room, an Abhyanga massage room, a steam and Shirodhara room, a consultation room and a herbal store.', 'Take the stairs at the back right of this hall to see them.'], note: NOTE },
  panchakarma: { title: 'Panchakarma', text: ['Panchakarma means "five actions". It is the classical Ayurvedic group of cleansing therapies.', 'It traditionally runs in three stages: preparation, the main therapy, and a period of rest and careful diet.'], note: NOTE },
  abhyanga: { title: 'Abhyanga massage', text: ['Abhyanga is a full-body massage with warm herbal oil, given in long, steady strokes.', 'In Kerala it is often done on a carved wooden table called a droni, which collects the oil.'], note: NOTE },
  shirodhara: { title: 'Shirodhara', text: ['A thin, steady stream of warm oil is poured on the forehead from a hanging vessel.', 'The name joins two Sanskrit words: shiras, the head, and dhara, a flow.'], note: NOTE },
  steam: { title: 'Swedana steam', text: ['Swedana is herbal steam therapy. The person sits in a wooden cabinet with the head outside while herbal steam fills it.', 'It is traditionally given after an oil massage.'], note: NOTE },
  consult: { title: 'Three doshas', text: ['Ayurveda describes three doshas: Vata (movement), Pitta (transformation) and Kapha (structure).', 'A physician looks at their balance through questions, observation and the pulse.'], note: NOTE },
  herbs: { title: 'Herbal medicine shelf', text: ['Ayurvedic preparations come in many forms: decoctions (kashayam), medicated oils (thailam), fermented tonics (arishtam) and powders (choornam).'], note: NOTE },
  products: { title: 'Ayurvedic products', text: ['Oils, soaps, teas and powders are on display here.', 'Some of these are also prizes on the Spin & Win wheel upstairs.'] },
  institute: { title: 'Panchakarma Institute', text: ['This classroom represents the teaching side of PVA, where Panchakarma is studied.', 'On the board: Vamana, Virechana, Basti, Nasya and Raktamokshana, the five classical therapies in Sushruta\'s list.'] },
  tulsi: { title: 'Tulsi (holy basil)', text: ['Tulsi grows in the courtyard of many Kerala homes. Its leaves are traditionally used in teas and steam.'], note: NOTE },
  aloe: { title: 'Aloe vera (kumari)', text: ['The clear gel inside the thick leaves is traditionally used on the skin.'], note: NOTE },
  brahmi: { title: 'Brahmi', text: ['A small creeping herb of wet ground. It is a classic ingredient in Ayurvedic hair oils.'], note: NOTE },
  ashwa: { title: 'Ashwagandha', text: ['A small shrub with a strong-smelling root. The dried root is powdered for traditional tonics.'], note: NOTE },
  yoga: { title: 'Wellness corner', text: ['Sit tall, breathe in for four counts, breathe out for six. Repeat five times, then carry on exploring.'] },
  gifts: { title: 'Gift display', text: ['These are the prizes on the Spin & Win wheel. Walk to the wheel in the centre of this floor to try your luck.'] },
};

// icons are plain SVG so the wheel, the menus and the 3D signs share one drawing
const S = (b) => `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 48 48" fill="none" stroke-linecap="round" stroke-linejoin="round">${b}</svg>`;
export const ICONS = {
  tea: S('<path d="M8 20h26v10a11 11 0 0 1-11 11h-4A11 11 0 0 1 8 30z" fill="#fff6dd"/><path d="M34 23h3a5 5 0 0 1 0 11h-4" stroke="#fff6dd" stroke-width="3"/><path d="M15 15c-3-4 3-5 0-10M22 15c-3-4 3-5 0-10M29 15c-3-4 3-5 0-10" stroke="#fff6dd" stroke-width="2.4"/><path d="M21 35c-5-4-3-9 2-11 3 5 2 9-2 11z" fill="#3f9b52"/>'),
  soap: S('<rect x="6" y="18" width="36" height="21" rx="8" fill="#fff6dd"/><rect x="11" y="22" width="26" height="13" rx="5" fill="#bfe0a8"/><path d="M24 33c-4-3-3-7 1-8 3 3 2 7-1 8z" fill="#2f7d45"/><circle cx="14" cy="11" r="4" fill="#fff" opacity=".85"/><circle cx="24" cy="8" r="2.6" fill="#fff" opacity=".85"/><circle cx="32" cy="12" r="3.2" fill="#fff" opacity=".85"/>'),
  oil: S('<rect x="19" y="4" width="10" height="7" rx="2" fill="#5a3218"/><path d="M20 11h8v5c6 3 8 6 8 12v11a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4V28c0-6 2-9 8-12z" fill="#fff6dd"/><path d="M15 28h18v10a2 2 0 0 1-2 2H17a2 2 0 0 1-2-2z" fill="#d9902a"/><path d="M24 38c-4-3-3-7 1-9 3 4 2 7-1 9z" fill="#2f7d45"/>'),
  kit: S('<path d="M17 14v-3a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v3" stroke="#fff6dd" stroke-width="3"/><rect x="5" y="14" width="38" height="27" rx="5" fill="#fff6dd"/><path d="M5 24h38" stroke="#d9a02a" stroke-width="3"/><circle cx="24" cy="27" r="8" fill="#2f7d45"/><path d="M24 32c-4-3-3-7 1-10 3 4 2 8-1 10z" fill="#fff6dd"/>'),
  star: S('<path d="M24 4l6 12.500 13.500 1.800-10 9.300 2.600 13.400L24 34.500 11.900 41l2.600-13.400-10-9.300L18 16.500z" fill="#ffd45e" stroke="#fff6dd" stroke-width="2"/><circle cx="24" cy="24" r="6" fill="#8a3b78"/>'),
  voucher: S('<path d="M4 13h40v7a4 4 0 0 0 0 8v7H4v-7a4 4 0 0 0 0-8z" fill="#fff6dd"/><path d="M30 14v20" stroke="#c2452d" stroke-width="2" stroke-dasharray="2 4"/><path d="M10 20h14M10 25h14M10 30h8" stroke="#1f7a4d" stroke-width="2.600"/><circle cx="36.500" cy="24" r="3.500" fill="#d9a02a"/>'),
  gift: S('<rect x="8" y="21" width="32" height="21" rx="3" fill="#c2452d"/><rect x="5" y="14" width="38" height="9" rx="2.500" fill="#dd5a3c"/><path d="M21 14h6v28h-6z" fill="#ffd45e"/><path d="M24 14c-10 0-11-9-5-9 4 0 5 5 5 9zm0 0c10 0 11-9 5-9-4 0-5 5-5 9z" stroke="#ffd45e" stroke-width="3"/>'),
};
export const EMBLEM = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 128 128"><circle cx="64" cy="64" r="62" fill="#e3ab33"/><circle cx="64" cy="64" r="56" fill="#0d4a35"/><circle cx="64" cy="64" r="51" fill="none" stroke="#e3ab33" stroke-width="1.500"/><path d="M64 18c14 12 16 30 0 48-16-18-14-36 0-48z" fill="#8fce5d"/><path d="M60 68C42 70 28 60 25 42c18 0 32 8 35 26z" fill="#5db35a"/><path d="M68 68c18 2 32-8 35-26-18 0-32 8-35 26z" fill="#5db35a"/><path d="M64 26v42M33 48c10 4 20 11 27 20M95 48c-10 4-20 11-27 20" stroke="#0d4a35" stroke-width="2" fill="none"/><text x="64" y="101" text-anchor="middle" font-family="'Baloo Chettan 2',Verdana,sans-serif" font-weight="800" font-size="33" fill="#fff6dd">PVA</text></svg>`;
