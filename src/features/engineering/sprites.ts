import { clips } from '../avatar/catalogue';
import { wave } from '../avatar/waveLayout';
import chef from '../../assets/engineering/chef-hat.webp?url';
import tie from '../../assets/engineering/tie.webp?url';
import phone from '../../assets/engineering/phone.webp?url';

const accessory = { cols: 5, rows: 5, frames: 25, duration: 2000 };
export const sprites = [
  { id: 'wave', name: 'Wave', ...wave, sheet: null },
  { id: 'backpack', name: 'Backpack', ...clips.backpack },
  { id: 'glasses', name: 'Glasses', ...clips.glasses },
  { id: 'headphones', name: 'Headphones', ...clips.headphones },
  { id: 'chef-hat', name: 'Chef’s hat', ...accessory, sheet: chef },
  { id: 'tie', name: 'Tie', ...accessory, sheet: tie },
  { id: 'phone', name: 'Phone', ...accessory, sheet: phone, duration: 4000 / 3 },
];
