const fs = require('fs');
const files = [
  'src/components/native/orders/SubscriptionsSection.tsx',
  'src/components/native/orders/ShipmentsSection.tsx',
  'src/pages/native/NativeAccountSectionPage.tsx',
  'src/pages/native/NativeCartPage.tsx',
];
const extra = {
  0x20ac: 0x80, 0x201a: 0x82, 0x0192: 0x83, 0x201e: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87,
  0x02c6: 0x88, 0x2030: 0x89, 0x0160: 0x8a, 0x2039: 0x8b, 0x0152: 0x8c, 0x017d: 0x8e, 0x2018: 0x91,
  0x2019: 0x92, 0x201c: 0x93, 0x201d: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x02dc: 0x98,
  0x2122: 0x99, 0x0161: 0x9a, 0x203a: 0x9b, 0x0153: 0x9c, 0x017e: 0x9e, 0x0178: 0x9f,
};
const pattern = /[\u00C2-\u00F4][\u0080-\u00BF\u0152\u0153\u0160\u0161\u0178\u017D\u017E\u0192\u02C6\u02DC\u2013\u2014\u2018-\u201E\u2020-\u2022\u2026\u2030\u2039\u203A\u20AC\u2122]+/g;
const decoder = new TextDecoder('utf-8', { fatal: true });
const repair = (chunk) => {
  const bytes = [];
  for (const ch of chunk) {
    const code = ch.codePointAt(0);
    const byte = code < 0x100 ? code : extra[code];
    if (byte === undefined) return chunk;
    bytes.push(byte);
  }
  try {
    return decoder.decode(Uint8Array.from(bytes));
  } catch {
    return chunk;
  }
};
for (const file of files) {
  const original = fs.readFileSync(file, 'utf8');
  const fixed = original.replace(pattern, repair);
  if (fixed !== original) fs.writeFileSync(file, fixed, 'utf8');
  console.log(file, fixed !== original ? 'corregido' : 'sin cambios');
}