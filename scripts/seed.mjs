// Creates a sample exchange and prints each person's private link.
const API = process.env.API || 'http://localhost:3001';
const APP = process.env.APP || 'http://localhost:5173';

async function call(method, path, body) {
  const res = await fetch(API + path, { method, body: body && JSON.stringify(body) });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

const people = [
  ['Aarav', 'Bengaluru', 'A good mystery novel\nSouth Indian filter coffee'],
  ['Diya', 'Mumbai', 'Sketchbook and fineliners\nAnything with cats on it'],
  ['Kabir', 'Delhi', 'Cricket grip tape\nDark chocolate'],
  ['Meera', 'Pune', 'A small succulent\nHerbal tea sampler'],
  ['Rohan', 'Chennai', 'Desk cable organiser\nA funny mug'],
  ['Sana', 'Hyderabad', 'Scented candles\nA cosy scarf'],
];

const { code, adminToken } = await call('POST', '/exchanges', {
  name: 'College Gang Secret Santa 2026', budget: 1500, currency: 'INR', giftDate: '2026-12-25',
});

const links = [`Organizer: ${APP}/#/admin/${adminToken}`, `Invite:    ${APP}/#/join/${code}`];
for (const [name, city, wishlist] of people) {
  const { token } = await call('POST', `/exchanges/${code}/join`, {
    name, city, wishlist, shippingNote: `Courier to my ${city} address, weekdays after 6 pm`,
  });
  links.push(`${name.padEnd(10)} ${APP}/#/me/${token}`);
}

const admin = `/admin/${adminToken}`;
const { participants } = await call('GET', admin);
const pid = (name) => participants.find((p) => p.name === name).pid;
for (const [a, b] of [['Aarav', 'Diya'], ['Kabir', 'Meera']]) {
  await call('POST', `${admin}/exclusions`, { a: pid(a), b: pid(b) });
}

console.log(links.join('\n'));
