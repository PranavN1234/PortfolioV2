import amazon from '../../assets/journey/amazon.webp';
import bank from '../../assets/journey/bank.webp';
import nyu from '../../assets/journey/nyu.webp';
import vit from '../../assets/journey/vit.webp';

export const routes = { W: 'Work Experience', E: 'Education' } as const;

export interface Station {
  id: string;
  route: keyof typeof routes;
  name: string;
  label: string;
  role: string;
  dates: string;
  years: string;
  story: string;
  logo: ImageMetadata;
  point: [number, number]; // Track coordinates in the 600 × 320 map.
  transfer?: { id: string; label: string; arrow: string };
}

export const stations: Station[] = [
  {
    id: 'bank',
    route: 'W',
    label: 'Bank of America',
    name: 'Bank of America',
    role: 'Software Engineer',
    dates: 'July 2021 – August 2022',
    years: '2021–2022',
    story:
      'I helped build a Python scheduler that ran database scans when servers were free.',
    logo: bank,
    point: [74, 124],
  },
  {
    id: 'it',
    route: 'W',
    label: 'NYU IT',
    name: 'NYU IT',
    role: 'Software Engineer Intern',
    dates: 'May 2023 – May 2024',
    years: '2023–2024',
    story:
      'I built 30+ Flask endpoints and used pagination to cut dashboard latency by 76%.',
    logo: nyu,
    point: [324, 104],
    transfer: { id: 'nyu', label: 'My studies at NYU Tandon', arrow: '↙' },
  },
  {
    id: 'amazon',
    route: 'W',
    label: 'Amazon',
    name: 'Amazon',
    role: 'Software Development Engineer',
    dates: 'December 2024 – Present',
    years: '2024–Present',
    story:
      'I helped sellers plan promotions, ads, and inventory for major Amazon events through the Growth Advisor.',
    logo: amazon,
    point: [504, 68],
  },
  {
    id: 'vit',
    route: 'E',
    label: 'VIT',
    name: 'Vellore Institute of Technology',
    role: 'B.Tech in Computer Science and Engineering',
    dates: '2017–2021',
    years: '2017–2021',
    story:
      'At VIT, I discovered how much I enjoy turning ideas into working projects.',
    logo: vit,
    point: [101, 244],
  },
  {
    id: 'nyu',
    route: 'E',
    label: 'NYU Tandon',
    name: 'NYU Tandon',
    role: 'MS in Computer Engineering',
    dates: '2022–2024',
    years: '2022–2024',
    story:
      'During my master’s, I worked at NYU IT and served as a 2040 Now ambassador.',
    logo: nyu,
    point: [324, 195],
    transfer: { id: 'it', label: 'My work at NYU IT', arrow: '↗' },
  },
];
