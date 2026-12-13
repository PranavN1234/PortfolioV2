import matchaBars from '../../assets/baking/matcha-bars.webp?url';
import pannaCotta from '../../assets/baking/panna-cotta.webp?url';
import paanTresLeches from '../../assets/baking/paan-tres-leches.webp?url';
import tiramisu from '../../assets/baking/tiramisu.webp?url';
import muffins from '../../assets/baking/muffins.webp?url';
import raspberryCookies from '../../assets/baking/raspberry-cookies.webp?url';
import bananaBread from '../../assets/baking/banana-bread.webp?url';
import hazelnutCookies from '../../assets/baking/hazelnut-cookies.webp?url';
import matchaBars2 from '../../assets/baking/matcha-bars-2.webp?url';
import bananaBread2 from '../../assets/baking/banana-bread-2.webp?url';
import hazelnutCookies2 from '../../assets/baking/hazelnut-cookies-2.webp?url';
import hazelnutCookies3 from '../../assets/baking/hazelnut-cookies-3.webp?url';
import raspberryCookies2 from '../../assets/baking/raspberry-cookies-2.webp?url';
import raspberryCookies3 from '../../assets/baking/raspberry-cookies-3.webp?url';

type Bake = {
  id: string;
  title: [string, string?];
  date: string;
  story: string;
  note: string;
  link: string;
  photos: { src: string; alt: string }[];
};

export const bakes: Bake[] = [
  {
    id: 'matcha-bars',
    title: ['Matcha', 'cheesecake bars'],
    date: '2025-01-28',
    story: 'I cut the cheesecake into little bars, then dusted the plate with matcha. The purple flowers went on last.',
    note: 'A little extra matcha',
    link: 'https://www.instagram.com/bakedasfrn/p/DFXxnN0uSNZ/',
    photos: [
      { src: matchaBars, alt: 'Matcha cheesecake bars on a dark crumb base, plated with purple flowers.' },
      { src: matchaBars2, alt: 'Four matcha bars arranged around a dusting of green tea and purple flowers.' },
    ],
  },
  {
    id: 'panna-cotta',
    title: ['Strawberry', 'panna cotta'],
    date: '2025-02-16',
    story: 'One in a glass, one turned out onto a plate. I spooned strawberry coulis over both. At the time, this was the best thing I’d made.',
    note: 'My favorite so far!',
    link: 'https://www.instagram.com/bakedasfrn/p/DGKX7bLsYEU/',
    photos: [
      { src: pannaCotta, alt: 'Two servings of panna cotta topped with strawberries and coulis.' },
    ],
  },
  {
    id: 'paan-tres-leches',
    title: ['Paan', 'tres leches'],
    date: '2026-11-08',
    story: 'I infused a tres leches cake with paan for a Diwali potluck. I served each slice on a green leaf with a little crunch on top.',
    note: 'Diwali potluck',
    link: 'https://www.instagram.com/bakedasfrn/p/Dffrxq4MxwL/',
    photos: [
      { src: paanTresLeches, alt: 'Paan-infused tres leches on a green leaf with a scattering of toppings.' },
    ],
  },
  {
    id: 'tiramisu',
    title: ['Seven-layer', 'tiramisu cookies'],
    date: '2026-12-12',
    story: 'For NYT Cookie Week, I tried Samantha Seneviratne’s tiramisu cookies. I stood a few on their sides so you could count the layers.',
    note: 'Seven layers!',
    link: 'https://www.instagram.com/bakedasfrn/p/Dg3-y9dtq38/',
    photos: [
      { src: tiramisu, alt: 'Small squares of layered tiramisu cookies dusted with cocoa.' },
    ],
  },
  {
    id: 'muffins',
    title: ['Strawberry', 'cheesecake muffins'],
    date: '2025-11-08',
    story: 'I put the cheesecake inside the muffins this time. A few went straight from the tin onto a plate with fresh strawberries.',
    note: 'Fresh from the oven',
    link: 'https://www.instagram.com/bakedasfrn/p/DQ012iljV4_/',
    photos: [
      { src: muffins, alt: 'Strawberry cheesecake muffins in a baking tin and on a white plate.' },
    ],
  },
  {
    id: 'raspberry-cookies',
    title: ['Raspberry & white', 'chocolate cookies'],
    date: '2025-01-19',
    story: 'I paired tart raspberries with white chocolate. You can see the berries peeking through as the cookies cool on the rack.',
    note: 'Berries in every bite',
    link: 'https://www.instagram.com/bakedasfrn/p/DFCR1q7sqVD/',
    photos: [
      { src: raspberryCookies, alt: 'White chocolate cookies studded with raspberries on a wire rack.' },
      { src: raspberryCookies2, alt: 'Raspberry cookie dough portions on parchment beside a batch cooling on the rack.' },
      { src: raspberryCookies3, alt: 'White chocolate pieces and raspberry flecks in the baked cookies.' },
    ],
  },
  {
    id: 'banana-bread',
    title: ['Banana bread'],
    date: '2025-02-09',
    story: 'I made banana bread for the Super Bowl. The top split right down the middle in the oven. I cut the first slice on the cooling rack.',
    note: 'Super Bowl Sunday',
    link: 'https://www.instagram.com/bakedasfrn/p/DF4WG_UMwKm/',
    photos: [
      { src: bananaBread, alt: 'A freshly sliced loaf of banana bread on a metal cooling rack.' },
      { src: bananaBread2, alt: 'Banana bread still in its pan with a long crack across the golden crust.' },
    ],
  },
  {
    id: 'hazelnut-cookies',
    title: ['Chocolate', 'hazelnut cookies'],
    date: '2025-02-02',
    story: 'I baked these in batches. While the first cookies cooled on the rack, there was still a bowl of chocolate hazelnut dough to go.',
    note: 'One more batch',
    link: 'https://www.instagram.com/bakedasfrn/p/DFmQgQqtEAK/',
    photos: [
      { src: hazelnutCookies, alt: 'Chocolate hazelnut cookies cooling on a wire rack.' },
      { src: hazelnutCookies2, alt: 'A scoop in a bowl of hazelnut cookie dough beside the cooling cookies.' },
      { src: hazelnutCookies3, alt: 'Overhead view of the chocolate hazelnut cookies and the mixing bowl.' },
    ],
  },
];

const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });
export const displayDate = (bake: Bake) => dateFormat.format(new Date(bake.date));
export const photoLabel = (bake: Bake) => 'See ' + (bake.photos.length > 1 ? 'photos' : 'photo') + ' of ' + bake.title.join(' ');
export const padded = (value: number) => String(value).padStart(2, '0');
