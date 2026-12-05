/* Faerie Chess • original, self-contained vector piece emblems.
   Coordinates are in a 100×100 square. No web resources or fonts required. */

// Classic horse-head family; same proportions, tailored mythical attributes.
// Horse profile adapted from U+265E in DejaVu Sans (Bitstream Vera license).
// License and attribution: assets/EQUINE-GLYPHS-LICENSE.txt.
const FAERIE_EQUINE_PROFILE = `<path d="M39.53 25.061999999999998Q41.269 23.981 41.269 22.148000000000003Q41.269 20.973 40.564 19.633499999999998Q39.859 18.293999999999997 39.859 17.260000000000005Q39.859 15.097999999999999 42.585 13.688000000000002Q46.58 17.495000000000005 46.9325 19.5865Q47.285 21.677999999999997 47.285 22.289Q47.285 24.497999999999998 45.687 25.061999999999998H45.875Q45.875 25.109 45.781 25.109Q70.973 41.089 73.08800000000001 84.0H27.497999999999998Q26.886999999999997 81.368 26.886999999999997 78.642Q26.886999999999997 71.122 36.4045 64.47149999999999Q45.922 57.821 45.922 52.510000000000005Q45.922 52.134 45.875 51.805Q42.772999999999996 59.653999999999996 37.274 59.653999999999996Q37.274 59.653999999999996 36.804 59.653999999999996Q32.574 66.51599999999999 27.732999999999997 66.51599999999999Q27.544999999999998 66.51599999999999 27.404 66.51599999999999L29.66 61.628L24.631 65.388Q19.273 64.072 18.003999999999998 60.171Q22.139999999999997 49.408 22.139999999999997 40.478Q22.139999999999997 39.209 22.046 37.987Q24.302 32.864 28.955 27.976Q29.096 27.506 29.096 27.083Q29.096 25.767000000000003 28.0385 25.156000000000002Q26.980999999999998 24.545 26.980999999999998 22.9Q26.980999999999998 21.161 27.921 18.058999999999997Q32.809 19.328000000000003 35.440999999999995 25.061999999999998ZM27.450999999999997 37.047V37.799Q27.639 39.209 28.014999999999997 39.209H29.002Q32.245 39.209 32.245 36.906Q32.245 35.308 34.266 33.052H33.984Q29.471999999999998 33.052 27.732999999999997 36.06ZM22.328 58.197V59.325Q22.328 60.688 23.644 60.688H24.113999999999997Q27.497999999999998 59.983000000000004 27.497999999999998 57.492000000000004L27.168999999999997 55.894Q24.255 55.894 22.328 58.197ZM45.734 28.822000000000003 48.178 33.005Q65.803 45.648 66.08500000000001 81.556H69.70400000000001Q67.58900000000001 41.606 45.734 28.822000000000003Z"/>`;
const FAERIE_EQUINE_BASE = `<path d="M17 86 H81 V92 H17Z M13 94 H85 V98 H13Z"/>`;
const FAERIE_EQUINE_HORN = `
    <path d="M32 30 L9 2 Q7 1 10 3 L40 26Z"/>
    <path d="M12 7 33 29 M20 14 23 10 M27 22 30 18" fill="none" stroke="var(--hole,#13263a)" stroke-width="1.65" stroke-linecap="round"/>`;
const FAERIE_EQUINE_ANTLERS = `
    <path d="M32 24 L26 10 L24 3 M27 12 L17 8 M27 10 L31 3 M46 19 L51 6 L55 2 M51 10 L60 5 M50 14 L45 4" fill="none" stroke="currentColor" stroke-width="4.1" stroke-linecap="round" stroke-linejoin="round"/>`;
const FAERIE_EQUINE_BEARD = `<path d="M24 59 Q22 67 18 72 Q25 71 31 61Z"/>`;

window.FAERIE_PIECE_GLYPHS = Object.freeze({
  generic: {label:'Generic / custom piece', group:'General', svg:`
    <path d="M50 9 62 36 91 50 62 63 50 92 38 63 9 50 38 36Z"/>
    <path d="M50 28 56 44 73 50 56 56 50 74 44 56 27 50 44 44Z" fill="none" stroke="var(--hole, #14283d)" stroke-width="4"/>`},
  pawn: {label:'Pawn', group:'Classic', svg:`
    <circle cx="50" cy="23" r="14"/><path d="M37 40h26l-5 9c7 8 9 19 11 29H31c2-10 4-21 11-29Z"/>
    <path d="M26 79h48v8H26zM21 88h58v6H21z"/>`},
  knight: {label:'Knight', group:'Classic', svg:`
    ${FAERIE_EQUINE_PROFILE}${FAERIE_EQUINE_BASE}`},
  bishop: {label:'Bishop', group:'Classic', svg:`
    <path d="M50 8c-20 19-23 29-20 42 2 10 12 16 20 16s18-6 20-16C73 37 70 27 50 8Z"/>
    <path d="M60 21 37 52" fill="none" stroke="var(--hole,#152539)" stroke-width="5" stroke-linecap="round"/>
    <path d="M31 65h38l7 12H24zM23 79h54v9H23zM19 90h62v5H19z"/>`},
  rook: {label:'Rook', group:'Classic', svg:`
    <path d="M18 16h12v12h10V16h20v12h10V16h12v27H18zM26 46h48l-5 33H31z"/>
    <path d="M21 80h58v9H21zM16 91h68v5H16z"/>`},
  queen: {label:'Queen', group:'Classic', svg:`
    <circle cx="16" cy="28" r="6"/><circle cx="35" cy="17" r="6"/><circle cx="50" cy="12" r="6"/><circle cx="65" cy="17" r="6"/><circle cx="84" cy="28" r="6"/>
    <path d="M15 35 27 71h46l12-36-21 17-14-29-14 29Z"/>
    <path d="M24 73h52v11H24zM19 86h62v9H19z"/>`},
  king: {label:'King', group:'Classic', svg:`
    <path d="M46 7h8v13h13v8H54v12h-8V28H33v-8h13z"/>
    <path d="M32 41h36l7 15-7 21H32l-7-21Z"/><path d="M25 79h50v9H25zM18 90h64v6H18z"/>`},
  phoenix: {label:'Phoenix', group:'Mythical', svg:`
    <path d="M50 36c-8-11-12-18-9-27 5 5 9 8 13 14 2-10 7-16 14-21-2 14-3 21-11 31 7-3 12-1 17 2-7 3-10 8-12 15L53 62l-3-12-6 12-8-14c-1-7-7-12-14-15 8-2 15-1 21 4Z"/>
    <path d="M43 40C22 35 18 23 7 9 3 37 16 53 36 60 25 58 17 56 8 53c8 17 22 25 37 26l5-11 5 11c15-1 29-9 37-26-9 3-17 5-28 7 20-7 33-23 29-51-11 14-15 26-36 31Z"/>
    <path d="M44 72 35 97l15-10 15 10-9-25Z"/>`},
  kirin: {label:'Kirin', group:'Mythical', svg:`
    ${FAERIE_EQUINE_ANTLERS}${FAERIE_EQUINE_PROFILE}${FAERIE_EQUINE_BEARD}${FAERIE_EQUINE_BASE}`},
  centaur: {label:'Centaur', group:'Mythical', svg:`
    <path d="M18 72 14 55l15-18h22l9 13 20 6 10-7 5 6-11 14-10 2-4 20h-8l-2-17H39l-6 17h-9l-2-19Z"/>
    <circle cx="45" cy="16" r="9"/><path d="M38 28h14l6 21-17 1-12-9 5-7Z"/>
    <path d="M55 33 76 21m-18 21 18-21" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>
    <path d="M77 8c11 12 11 24 0 36" fill="none" stroke="currentColor" stroke-width="3"/>
    <path d="M21 88h17m16 0h17" fill="none" stroke="currentColor" stroke-width="4"/>`},
  camel: {label:'Camel', group:'Mythical', svg:`
    <path d="M9 71 15 46c5-2 8-17 19-17 12 0 13 17 21 18 6-1 10-15 17-14 6 0 8 10 12 17l11 3-6 13-11-3-5-7-7 31h-10l2-25-25-2-7 26H16l2-32-8 13Z"/>
    <path d="M76 34 82 22l9 4-1 21-7 12-5-4Z"/>
    <circle cx="87" cy="37" r="2.5" fill="var(--hole,#13263a)"/>`},
  dragon: {label:'Dragon', group:'Mythical', svg:`
    <path d="M55 29 77 5l-4 25 15-8-4 18-24 7c13 11 13 18 3 30l22 5-18 10-22-9-13 15 1-19c-15-3-19-19-10-29L7 39l19-6L18 17l27 18Z"/>
    <path d="M40 47 12 9l6 34-10 17 29-6 18 10" fill="none" stroke="currentColor" stroke-width="6" stroke-linejoin="round"/>
    <circle cx="64" cy="31" r="3" fill="var(--hole,#13263a)"/>`},
  mann: {label:'Mann / Commoner', group:'Historical', svg:`
    <circle cx="50" cy="25" r="15"/><path d="M30 48c7-10 33-10 40 0l10 28H20Z"/>
    <path d="M23 78h54v11H23zM17 91h66v5H17z"/>
    <path d="M34 13 45 7l9 5 11-5 7 12-10-4H39l-10 4Z"/>`},
  ferz: {label:'Ferz / Counselor', group:'Historical', svg:`
    <path d="M29 35q0-22 21-22t21 22l-6 14H35Z"/>
    <path d="M46 12 50 2l8 13-5 11-7-5Z"/>
    <circle cx="50" cy="40" r="13"/><path d="M26 61q24-17 48 0l5 22H21Z"/>
    <path d="M17 84h66v10H17z"/>`},
  wazir: {label:'Wazir / Vizier', group:'Historical', svg:`
    <path d="M24 29c-4-13 6-19 16-17 5-13 23-12 28 0 11-1 17 9 11 17-6 8-48 11-55 0Z"/>
    <circle cx="50" cy="43" r="15"/><path d="M26 64q24-16 48 0l7 25H19Z"/>
    <path d="M16 90h68v6H16z"/>`},
  alfil: {label:'Alfil / Elephant', group:'Historical', svg:`
    <path d="M20 60q-10-24 9-39 17-15 42 1 15 10 8 33-7 5-13-2l-3-10-5 7v27l-9 7-7-4 1-24-12 6-2 23H18Z"/>
    <path d="M65 44q25 16 15 37-5 9-17 0" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"/>
    <circle cx="61" cy="32" r="3.5" fill="var(--hole,#13263a)"/>
    <path d="M17 85h53v8H17z"/>`},
  dabbaba: {label:'Dabbaba / Siege tower', group:'Historical', svg:`
    <path d="M20 18h12v12h10V18h15v12h11V18h12v28H20Z"/>
    <path d="M28 48h44v30H28z"/><path d="M36 62h12v16H36zM53 60h11v18H53z" fill="var(--hole,#13263a)"/>
    <path d="M18 80h64v12H18z"/>`},
  brawler: {label:'Brawler / Berserker', group:'Historical', svg:`
    <path d="M30 26 50 11l20 15-5 24-15 11-15-11Z"/>
    <path d="M22 77 35 50h30l13 27-16 8H38Z"/>
    <path d="M17 82h66v11H17z"/>
    <path d="M15 12 30 8 39 33 31 36Z M85 12 70 8 61 33 69 36Z"/>`},
  faerie: {label:'Faerie / Faery', group:'Mythical', svg:`
    <path d="M48 31C24 9 8 20 14 41c5 14 20 13 32 8C24 46 7 61 19 75c13 13 29-2 30-21Z"/>
    <path d="M52 31C76 9 92 20 86 41c-5 14-20 13-32 8 22-3 39 12 27 26-13 13-29-2-30-21Z"/>
    <circle cx="50" cy="28" r="8"/><path d="M45 38h10l7 29H38Z"/>
    <path d="m43 67-8 26m22-26 8 26" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>`},
  unicorn: {label:'Unicorn', group:'Mythical', svg:`
    ${FAERIE_EQUINE_HORN}${FAERIE_EQUINE_PROFILE}${FAERIE_EQUINE_BASE}`},
  pope: {label:'Pope', group:'Royal', svg:`
    <path d="M50 6 71 37v29H29V37Z"/>
    <path d="M38 43 63 24" fill="none" stroke="var(--hole,#16283c)" stroke-width="5"/>
    <path d="M46 13h8v12h11v7H54v13h-8V32H35v-7h11Z"/>
    <path d="M25 69h50v11H25zM20 82h60v11H20z"/>`},
  griffin: {label:'Griffin / Gryphon', group:'Mythical', svg:`
    <path d="M30 71 19 55 10 29l25 16 3-25 24 13 13 23 12-6 5 10-17 12-6 18H56l2-19-23-3-5 24H18Z"/>
    <path d="m55 33 14-21 2 22 16 6-12 11"/>
    <path d="M66 40 91 48 75 56Z"/><circle cx="68" cy="38" r="2.8" fill="var(--hole,#13263a)"/>`},
  archbishop: {label:'Archbishop', group:'Compound', svg:`
    <path d="M50 6c-23 19-26 29-20 45 4 11 14 15 20 15s16-4 20-15C76 35 73 25 50 6Z"/>
    <path d="M60 20 38 52" fill="none" stroke="var(--hole,#13263a)" stroke-width="5"/>
    <path d="M24 65h52v10H24zM21 77h58v10H21zM17 89h66v6H17z"/>
    <path d="m22 28-13 5 11 7 8-4m50-8 13 5-11 7-8-4"/>`},
  chancellor: {label:'Chancellor', group:'Compound', svg:`
    <path d="M19 17h11v10h10V17h20v10h10V17h11v25H19Z"/>
    <path d="M28 46h44l-4 32H32Z"/><path d="M23 80h54v8H23zM17 90h66v6H17z"/>
    <path d="M57 53 66 47l11 5-1 15-11-4-8 6Z" fill="var(--hole,#13263a)"/>`}
});
