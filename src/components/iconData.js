/**
 * PlaySpot PK line icons (24 x 24, drawn with a 1.8px round stroke, no fill).
 * The same file is used by the web app and the mobile app, so both stay identical.
 * Each icon is a list of [shape, attributes] pairs: path, circle, rect or ellipse.
 */
const p = d => ['path', { d }];
const c = (cx, cy, r) => ['circle', { cx, cy, r }];
const r = (x, y, width, height, rx = 0) => ['rect', { x, y, width, height, rx }];

export const ICONS = {
  // Navigation and general
  home: [p('M3 10.5 12 3l9 7.5'), p('M5 9v12h14V9'), p('M9.5 21v-6h5v6')],
  sun: [c(12, 12, 4), p('M12 2v2M12 20v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42')],
  moon: [p('M20.5 14.2A8.8 8.8 0 0 1 9.8 3.5 8.9 8.9 0 1 0 20.5 14.2z')],
  dashboard: [r(3, 3, 7.5, 9, 1.5), r(13.5, 3, 7.5, 5, 1.5), r(13.5, 11, 7.5, 10, 1.5), r(3, 15, 7.5, 6, 1.5)],
  compass: [c(12, 12, 9), p('m15.8 8.2-2.3 5.3-5.3 2.3 2.3-5.3z')],
  search: [c(11, 11, 7), p('m20.5 20.5-4.6-4.6')],
  users: [c(9, 8, 3.5), p('M2.5 20.5a6.5 6.5 0 0 1 13 0'), p('M16 4.7a3.3 3.3 0 0 1 0 6.6'), p('M18 14.2c2 .9 3.5 3 3.5 6.3')],
  user: [c(12, 8, 4), p('M4 21a8 8 0 0 1 16 0')],
  userPlus: [c(9, 8, 4), p('M2 21a7 7 0 0 1 14 0'), p('M19 8v6M16 11h6')],
  chat: [p('M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2h-7.5L6 20.5v-4H6a2 2 0 0 1-2-2z'), p('M8 8.5h8M8 12h5')],
  bell: [p('M18 9a6 6 0 0 0-12 0c0 6.5-2.8 8.5-2.8 8.5h17.6S18 15.5 18 9'), p('M10.2 20.5a2 2 0 0 0 3.6 0')],
  bellOff: [p('M18 9a6 6 0 0 0-10.9-3.5'), p('M6 9c0 3.2-.7 5.3-1.5 6.7L3.2 17.5h13.3'), p('M10.2 20.5a2 2 0 0 0 3.6 0'), p('m3 3 18 18')],
  trophy: [p('M7 3.5h10V10a5 5 0 0 1-10 0z'), p('M7 5.5H4v1.5a3.8 3.8 0 0 0 3.4 3.8'), p('M17 5.5h3v1.5a3.8 3.8 0 0 1-3.4 3.8'), p('M12 15v3.5'), p('M8 21h8l-.8-2.5H8.8z')],
  podium: [p('M2 21h20'), p('M3.5 21v-6h5v6'), p('M9.5 21V8.5h5V21'), p('M15.5 21v-9h5v9'), p('M12 3.5v2.5')],
  calendar: [r(3, 5, 18, 16, 2), p('M8 3v4M16 3v4M3 10h18')],
  calendarCheck: [r(3, 5, 18, 16, 2), p('M8 3v4M16 3v4M3 10h18'), p('m9 15.5 2 2 4-4')],
  calendarPlus: [r(3, 5, 18, 16, 2), p('M8 3v4M16 3v4M3 10h18'), p('M12 13v6M9 16h6')],
  clock: [c(12, 12, 9), p('M12 7v5l3.2 2')],
  court: [r(2.5, 5, 19, 14, 2), p('M12 5v14'), c(12, 12, 2.5), p('M2.5 9.5h3v5h-3M21.5 9.5h-3v5h3')],
  analytics: [p('M3 3v18h18'), p('M8 17v-4M12.5 17V8M17 17v-6.5')],
  venue: [p('M2.5 21h19'), p('M4.5 21V10.5L12 6l7.5 4.5V21'), p('M10 21v-4.5h4V21'), p('M12 6V2.5l3.2 1.3L12 5'), p('M8 13h.01M16 13h.01')],
  store: [p('M3.5 10 5 4h14l1.5 6'), p('M3.5 10a2.8 2.8 0 0 0 5.7 0 2.8 2.8 0 0 0 5.6 0 2.8 2.8 0 0 0 5.7 0'), p('M5 12.6V20h14v-7.4'), p('M10 20v-4.5h4V20')],
  mapPin: [p('M12 21.5s-7-6.2-7-11.5a7 7 0 0 1 14 0c0 5.3-7 11.5-7 11.5z'), c(12, 10, 2.5)],
  map: [p('M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5z'), p('M9 4v13.5M15 6.5V20')],
  login: [p('M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4'), p('m10 16 4-4-4-4'), p('M14 12H3.5')],
  logout: [p('M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4'), p('m15.5 16 4-4-4-4'), p('M19.5 12H9')],
  more: [p('M5 12h.01M12 12h.01M19 12h.01')],
  menu: [p('M4 6h16M4 12h16M4 18h16')],
  sliders: [p('M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1'), c(15, 6, 2), c(9, 12, 2), c(17, 18, 2)],
  chevronRight: [p('m9 5 7 7-7 7')],
  arrowRight: [p('M4 12h15.5'), p('m13.5 6 6 6-6 6')],
  star: [p('m12 3 2.7 5.6 6.1.8-4.4 4.3 1.1 6.1L12 17l-5.5 2.8 1.1-6.1-4.4-4.3 6.1-.8z')],
  package: [p('M12 2.8 3.5 7.3v9.4l8.5 4.5 8.5-4.5V7.3z'), p('m3.5 7.3 8.5 4.5 8.5-4.5M12 11.8v9.4'), p('m7.8 5 8.5 4.6')],
  bank: [p('M3 9.5 12 4l9 5.5'), p('M5 10v7.5M9.5 10v7.5M14.5 10v7.5M19 10v7.5'), p('M3 20.5h18M3.5 9.5h17')],
  refund: [p('M4 12a8 8 0 1 0 2.4-5.7'), p('M4 4.5V8h3.5'), p('M12 8v8M14 9.5h-2.8a1.7 1.7 0 0 0 0 3.4h1.6a1.7 1.7 0 0 1 0 3.4H10')],
  wallet: [p('M19 7V5.5A1.5 1.5 0 0 0 17.5 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h14.5a1.5 1.5 0 0 0 1.5-1.5V9a1.5 1.5 0 0 0-1.5-1.5H5'), p('M16.5 14h.01')],
  cash: [r(2.5, 6, 19, 12, 2), c(12, 12, 2.6), p('M6 9.5h.01M18 14.5h.01')],
  receipt: [p('M5 3v18l2.3-1.5L9.7 21l2.3-1.5 2.3 1.5 2.4-1.5L19 21V3l-2.3 1.5L14.3 3 12 4.5 9.7 3 7.3 4.5z'), p('M8.5 9h7M8.5 13h7M8.5 17h4')],
  ban: [c(12, 12, 9), p('m5.7 5.7 12.6 12.6')],
  lock: [r(4.5, 10.5, 15, 10.5, 2), p('M8 10.5V7.5a4 4 0 0 1 8 0v3'), p('M12 15v2')],
  shield: [p('M12 3 19.5 6v5.5c0 4.6-3.2 8.2-7.5 9.5-4.3-1.3-7.5-4.9-7.5-9.5V6z'), p('m9 12 2.2 2.2L15.5 10')],
  check: [p('m5 12.5 4.5 4.5L19 7.5')],
  checkCircle: [c(12, 12, 9), p('m8 12.3 2.8 2.8 5.2-5.6')],
  info: [c(12, 12, 9), p('M12 11v5.5M12 7.7h.01')],
  plus: [p('M12 5v14M5 12h14')],
  refresh: [p('M20 11a8 8 0 0 0-14.7-4.4L4 8'), p('M4 3.5V8h4.5'), p('M4 13a8 8 0 0 0 14.7 4.4L20 16'), p('M20 20.5V16h-4.5')],
  edit: [p('M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z'), p('m13.5 6.5 4 4')],
  camera: [p('M4 8a2 2 0 0 1 2-2h1.8l1.5-2h5.4l1.5 2H18a2 2 0 0 1 2 2v9.5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z'), c(12, 12.5, 3.5)],
  image: [r(3, 4, 18, 16, 2), c(8.5, 9.5, 1.8), p('m21 16-5.2-5.2L6 20.5')],
  phone: [p('M5 3.5h3.5l1.8 4.7-2.4 1.6a11.5 11.5 0 0 0 6.3 6.3l1.6-2.4 4.7 1.8V19a1.8 1.8 0 0 1-2 1.8A16.5 16.5 0 0 1 3.2 5.5 1.8 1.8 0 0 1 5 3.5z')],
  mail: [r(3, 5, 18, 14, 2), p('m3.5 6.5 8.5 6.5 8.5-6.5')],
  sparkle: [p('M12 3c.7 4.6 2.4 6.3 7 7-4.6.7-6.3 2.4-7 7-.7-4.6-2.4-6.3-7-7 4.6-.7 6.3-2.4 7-7z'), p('M19 15.5c.3 1.6.9 2.2 2.5 2.5-1.6.3-2.2.9-2.5 2.5-.3-1.6-.9-2.2-2.5-2.5 1.6-.3 2.2-.9 2.5-2.5z')],
  whistle: [p('M3 11.5a5.5 5.5 0 1 0 11 0V9h7V6H9.5A6.5 6.5 0 0 0 3 11.5z'), c(8.5, 11.5, 1.6), p('M5 4.5 6 6M9 2.5v2M13 4.5l-1 1.5')],
  ticket: [p('M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z'), p('M14 6.5v2M14 11v2M14 15.5v2')],

  // Sports
  football: [c(12, 12, 9), p('m12 7.6 4.2 3-1.6 4.9H9.4l-1.6-4.9z'), p('M12 3v4.6M16.2 10.6l4.4-1.4M14.6 15.5l2.7 3.8M9.4 15.5l-2.7 3.8M7.8 10.6 3.4 9.2')],
  futsal: [c(12, 12, 9), p('m12 9 3 2.2-1.1 3.5h-3.8L9 11.2z'), p('M12 3v6M15 11.2l5.6-1.9M13.9 14.7l3.6 5M10.1 14.7l-3.6 5M9 11.2 3.4 9.3')],
  cricket: [p('m14.6 5.6 3.8 3.8-9.6 9.6a2.7 2.7 0 0 1-3.8-3.8z'), p('m16.5 7.5 3.8-3.8'), c(18.2, 17.8, 2.6)],
  cricketBall: [c(12, 12, 8.5), p('M8.7 4.2c2.6 4.2 2.6 11.4 0 15.6M11.8 3.6c2.6 4.4 2.6 12.4 0 16.8')],
  stumps: [p('M7 21V8M12 21V8M17 21V8'), p('M6 6.3h5M13 6.3h5'), p('M4 21h16')],
  padel: [p('M15 2.8a6.2 6.2 0 0 1 4.4 10.6l-3.2 3.2a2.4 2.4 0 0 1-2.4.6l-1.5-.5L6 22 3.9 19.9l5.3-6.3-.5-1.5a2.4 2.4 0 0 1 .6-2.4l3.2-3.2A6.2 6.2 0 0 1 15 2.8z'), p('M14 7.3h.01M17 7.3h.01M15.5 10h.01M12.7 10h.01M14 12.8h.01')],
  racket: [p('M9.6 14.4A7 5 -45 1 1 19.4 4.6 7 5 -45 1 1 9.6 14.4z'), p('M10.9 13.1 18.1 5.9M11 6l7 7'), p('M9.6 14.4 4 20'), p('m2.8 18.6 2.6 2.6')],
  badminton: [p('M9 17.5h6v.8a3 3 0 0 1-6 0z'), p('M9 17.5 5.6 4.6M15 17.5l3.4-12.9'), p('M5.6 4.6c4.2-1.4 8.6-1.4 12.8 0'), p('M10.9 17.5 10.1 3.6M13.1 17.5l.8-13.9'), p('M7.4 11.2h9.2')],
  basketball: [c(12, 12, 9), p('M3 12h18M12 3v18'), p('M5.6 5.6c2.7 3 2.7 9.8 0 12.8M18.4 5.6c-2.7 3-2.7 9.8 0 12.8')],
  tennis: [c(12, 12, 9), p('M5.6 5.6c3.4 3.4 3.4 9.4 0 12.8M18.4 5.6c-3.4 3.4-3.4 9.4 0 12.8')],
  volleyball: [c(12, 12, 9), p('M12 12c-1-4.2.3-7.5 3-9M12 12c4.3 1.3 7 3.7 8 7.4M12 12c-3.2 3-6.6 3.9-9.8 2.7'), p('M15 3c-.8 3.7-.4 6.9 1.6 9.5M20.5 15c-3.6-.7-6.9.3-9.5 2.6M3.4 9.5c2.6 2.5 4.1 5.7 4.3 9.6')],
  hockey: [p('M17.5 3 9.6 17.2a2.7 2.7 0 1 1-4.8-2.5'), c(17, 18.8, 2.2)],
  tableTennis: [c(9.8, 9.8, 6.5), p('M14.4 15.6l3.9 3.9a1.5 1.5 0 0 0 2.1-2.1l-3.9-3.9'), c(19, 4.8, 2)],
  swimming: [c(16.5, 6, 2), p('M3 18c1.5 1 3 1 4.5 0s3-1 4.5 0 3 1 4.5 0 3-1 4.5 0'), p('M3 14.5c1.5 1 3 1 4.5 0s3-1 4.5 0 3 1 4.5 0'), p('M7 12.5 10.5 8l3 2.5-2 2.5')],
  ball: [c(12, 12, 9), p('M5.5 5.8c4 2.3 9 2.3 13 0M5.5 18.2c4-2.3 9-2.3 13 0')],

  // Facilities
  parking: [r(3, 3, 18, 18, 3.5), p('M9.5 17V7h3.6a3 3 0 0 1 0 6H9.5')],
  cafe: [p('M4 9.5h12v4.5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z'), p('M16 11h1.5a2.5 2.5 0 0 1 0 5H16'), p('M8 3.5v2.5M12 3.5v2.5'), p('M3 21.5h14')],
  hanger: [p('M10 6a2 2 0 1 1 2.9 1.8c-.6.3-.9.8-.9 1.4V10'), p('M12 10 3.4 16.2a1 1 0 0 0 .6 1.8h16a1 1 0 0 0 .6-1.8z')],
  floodlight: [r(4.5, 3, 15, 6.5, 1.5), p('M8 6.2h.01M12 6.2h.01M16 6.2h.01'), p('M12 9.5V21M8 21h8'), p('M9.5 13.5h5')],
  seating: [p('M6.5 11V5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v6'), r(4, 11, 16, 4, 1), p('M6 15v5.5M18 15v5.5')],
  shower: [p('M5 21V7a4 4 0 0 1 4-4h.5a4 4 0 0 1 4 4v.8'), p('M9.8 10.6h7.4l-3.7-2.8z'), p('M11 14v.01M13.5 13.5v.01M16 14v.01M12.2 17v.01M14.8 17v.01M17.2 16.5v.01M13.5 20v.01M16 19.6v.01')],
  washroom: [c(6.8, 4.8, 1.8), p('M5 21v-5H3.8l1.4-6.5h3.2l1.4 6.5H8.6v5'), c(17.2, 4.8, 1.8), p('M15.5 21v-5h-.8V9.5h5V16h-.8v5'), p('M12 3v18')],
  wifi: [p('M2 9a15 15 0 0 1 20 0'), p('M5.2 12.6a10 10 0 0 1 13.6 0'), p('M8.6 16.1a5 5 0 0 1 6.8 0'), p('M12 19.6h.01')],
  firstAid: [r(3, 6.5, 18, 14, 2), p('M8.5 6.5V4.5a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v2'), p('M12 10.5v6M9 13.5h6')],
  water: [p('M12 3c3.5 4.3 6 7.6 6 10.8a6 6 0 0 1-12 0C6 10.6 8.5 7.3 12 3z'), p('M9.2 14.2a2.9 2.9 0 0 0 2.6 2.6')],
  locker: [r(4, 3, 16, 18, 1.5), p('M12 3v18'), p('M8.5 8v2.5M15.5 8v2.5'), p('M6.5 14h3M14.5 14h3')],
  prayer: [p('M12 3.5c-3.2 2.2-5 4.6-5 6.5h10c0-1.9-1.8-4.3-5-6.5z'), p('M5.5 21V10h13v11'), p('M10 21v-4a2 2 0 0 1 4 0v4'), p('M3.5 21h17M12 1.8v1.7')],
  snowflake: [p('M12 2.5v19M3.8 7.2l16.4 9.6M3.8 16.8l16.4-9.6'), p('m9.5 4 2.5 2 2.5-2M9.5 20l2.5-2 2.5 2')],
  cctv: [p('M3.5 5.5 18 9.8l-1.6 4.6L2 10.2z'), p('m15.2 13.8 1.4 3.6 3.9-1.4'), p('M20.5 13v6')],
  accessible: [c(12.5, 4.5, 1.8), p('M10.5 8.5 12 14h5l2 5'), p('M9 11.3a5.5 5.5 0 1 0 6.6 7')],
  facility: [c(12, 12, 9), p('m8 12.3 2.8 2.8 5.2-5.6')],

  // Add-ons
  shoe: [p('M3 15.5V9.8a1 1 0 0 1 1.3-1l2.2.7a2 2 0 0 0 2.3-.9L10 6.8l3.2 2.4c1 .7 2.1 1.1 3.3 1.3 2.7.4 4.5 1.9 4.5 4V17H3z'), p('M3 19.5h18'), p('m12 10.5 1-1.3M14.5 11.4l.8-1.2')],
  shirt: [p('M8.5 3.5 3.5 6l1.8 4.3L8 9.4V20.5h8V9.4l2.7.9L20.5 6l-5-2.5a3.5 3.5 0 0 1-7 0z')],
  gloves: [p('M7 21v-4.5L4.2 12a1.6 1.6 0 0 1 2.7-1.7L8.5 13V5a1.5 1.5 0 0 1 3 0v6V4a1.5 1.5 0 0 1 3 0v7-5.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-2 4.5V21')],
  helmet: [p('M4 15a8 8 0 0 1 16 0v1.5H4z'), p('M4 16.5v1a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-1'), p('M9 16.5v4M15 16.5v4M12 7v4')],
  bottle: [p('M10 2.5h4V5l1.6 2.5v12.5a1.5 1.5 0 0 1-1.5 1.5H9.9a1.5 1.5 0 0 1-1.5-1.5V7.5L10 5z'), p('M8.4 11.5h7.2M8.4 16h7.2')],
  towel: [p('M5 4h11.5a2.5 2.5 0 0 1 2.5 2.5V20H7.5V6.5A2.5 2.5 0 0 0 5 4zm0 0a2.5 2.5 0 0 0-2.5 2.5v3H7.5'), p('M11 16.5h4.5')],
  cone: [p('m9.8 3.5-4.3 15h13l-4.3-15z'), p('M7.6 11h8.8M6.6 14.8h10.8'), p('M3.5 18.5h17v2h-17z')],
  net: [r(2.5, 6, 19, 9, 1), p('M2.5 10.5h19M7.25 6v9M12 6v9M16.75 6v9'), p('M2.5 15v5M21.5 15v5')],
  scoreboard: [r(3, 4, 18, 12, 2), p('M12 4v12M7.5 8v4M15 8h3v2h-3v2h3'), p('M8 20h8M12 16v4')],
  addOn: [p('M12 2.8 3.5 7.3v9.4l8.5 4.5 8.5-4.5V7.3z'), p('m3.5 7.3 8.5 4.5 8.5-4.5M12 11.8v9.4')],
};

const has = (text, ...words) => words.some(word => text.includes(word));
/** Whole-word match, so "bat" does not match "bath" and "net" does not match "cabinet". */
const word = (text, ...words) => words.some(item => new RegExp(`(^|[^a-z])${item}s?([^a-z]|$)`).test(text));
const norm = value => String(value || '').toLowerCase().replace(/[_-]+/g, ' ').trim();

/** Icon for a sport code or name ("football", "Cricket", "table-tennis", ...). */
export function sportIcon(sport) {
  const text = norm(typeof sport === 'object' && sport ? sport.code || sport.name : sport);
  if (has(text, 'futsal')) return 'futsal';
  if (has(text, 'football', 'soccer')) return 'football';
  if (has(text, 'cricket')) return 'cricket';
  if (has(text, 'padel')) return 'padel';
  if (has(text, 'badminton', 'shuttle')) return 'badminton';
  if (has(text, 'basket')) return 'basketball';
  if (has(text, 'table tennis', 'ping pong')) return 'tableTennis';
  if (has(text, 'tennis', 'squash', 'pickle')) return 'tennis';
  if (has(text, 'volley')) return 'volleyball';
  if (has(text, 'hockey')) return 'hockey';
  if (has(text, 'swim', 'pool')) return 'swimming';
  return 'ball';
}

/** Icon for a venue facility name ("Parking", "Washrooms", "Floodlights", ...). */
export function facilityIcon(name) {
  const text = norm(name);
  if (has(text, 'park')) return 'parking';
  if (has(text, 'cafe', 'café', 'canteen', 'coffee', 'tuck', 'snack', 'food', 'restaurant')) return 'cafe';
  if (has(text, 'changing', 'dressing', 'locker room')) return 'hanger';
  if (has(text, 'flood', 'light')) return 'floodlight';
  if (has(text, 'seat', 'stand', 'bench', 'gallery', 'spectator')) return 'seating';
  if (has(text, 'shower')) return 'shower';
  if (has(text, 'washroom', 'toilet', 'restroom', 'bathroom') || word(text, 'wc')) return 'washroom';
  if (has(text, 'wifi', 'wi fi', 'internet')) return 'wifi';
  if (has(text, 'first aid', 'medical', 'doctor') || word(text, 'aid')) return 'firstAid';
  if (has(text, 'water', 'drink', 'cooler')) return 'water';
  if (has(text, 'locker', 'storage')) return 'locker';
  if (has(text, 'prayer', 'mosque', 'masjid', 'namaz')) return 'prayer';
  if (has(text, 'air condition', 'cooling', 'cooled') || word(text, 'ac')) return 'snowflake';
  if (has(text, 'cctv', 'camera', 'security', 'guard')) return 'cctv';
  if (has(text, 'wheelchair', 'accessib')) return 'accessible';
  return 'facility';
}

/** Icon for an add-on (equipment) name, falling back to the sport it belongs to. */
export function addOnIcon(name, sport) {
  const text = norm(name);
  if (has(text, 'shuttle', 'cock')) return 'badminton';
  if (has(text, 'padel')) return 'padel';
  if (has(text, 'table tennis', 'ping pong', 'paddle')) return 'tableTennis';
  if (has(text, 'racket', 'racquet')) return norm(sport).includes('padel') ? 'padel' : 'racket';
  if (word(text, 'bat')) return 'cricket';
  if (has(text, 'stump', 'wicket', 'bail')) return 'stumps';
  if (has(text, 'ball')) {
    const sportText = norm(sport);
    if (has(text, 'cricket', 'tape', 'hard ball', 'tennis ball') || sportText.includes('cricket')) return 'cricketBall';
    if (has(text, 'basket') || sportText.includes('basket')) return 'basketball';
    if (has(text, 'volley') || sportText.includes('volley')) return 'volleyball';
    if (has(text, 'futsal') || sportText.includes('futsal')) return 'futsal';
    if (has(text, 'padel', 'tennis') || sportText.includes('padel') || sportText.includes('tennis')) return 'tennis';
    return 'football';
  }
  if (has(text, 'shoe', 'boot', 'sneaker', 'spike', 'stud')) return 'shoe';
  if (has(text, 'bib', 'jersey', 'shirt', 'uniform') || word(text, 'kit', 'vest')) return 'shirt';
  if (has(text, 'glove', 'gloves')) return 'gloves';
  if (has(text, 'helmet', 'guard') || word(text, 'pad')) return 'helmet';
  if (has(text, 'water', 'bottle', 'drink')) return 'bottle';
  if (has(text, 'towel')) return 'towel';
  if (has(text, 'cone', 'marker')) return 'cone';
  if (word(text, 'net')) return 'net';
  if (has(text, 'score')) return 'scoreboard';
  if (has(text, 'whistle', 'referee', 'umpire')) return 'whistle';
  if (has(text, 'locker')) return 'locker';
  if (has(text, 'light')) return 'floodlight';
  if (has(text, 'park')) return 'parking';
  return sport ? sportIcon(sport) : 'addOn';
}
