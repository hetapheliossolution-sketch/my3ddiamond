import { context } from './context.js';

import white from '../public/icons/colors/white.webp?inline';
import blue from '../public/icons/colors/blue.webp?inline';
import green from '../public/icons/colors/green.webp?inline';
import yellow from '../public/icons/colors/yellow.webp?inline';
import pink from '../public/icons/colors/pink.webp?inline';
import purple from '../public/icons/colors/purple.webp?inline';
import black from '../public/icons/colors/black.webp?inline';

import round from '../public/icons/cuts/icon-round.svg?inline';
import princess from '../public/icons/cuts/icon-princess.svg?inline';
import radiant from '../public/icons/cuts/icon-radiant.svg?inline';
import emerald from '../public/icons/cuts/icon-emerald.svg?inline';
import oval from '../public/icons/cuts/icon-oval.svg?inline';
import pear from '../public/icons/cuts/icon-pear.svg?inline';
import marquise from '../public/icons/cuts/icon-marquise.svg?inline';
import cushion from '../public/icons/cuts/icon-cushion.svg?inline';
import heart from '../public/icons/cuts/icon-heart.svg?inline';
import asscher from '../public/icons/cuts/icon-asscher.svg?inline';
import hexagon from '../public/icons/cuts/icon-antique-cut.svg?inline';

const COLOR_ICONS = { white, blue, green, yellow, pink, purple, black };

const CUT_ICONS = {
  'icon-round.svg': round,
  'icon-princess.svg': princess,
  'icon-radiant.svg': radiant,
  'icon-emerald.svg': emerald,
  'icon-oval.svg': oval,
  'icon-pear.svg': pear,
  'icon-marquise.svg': marquise,
  'icon-cushion.svg': cushion,
  'icon-heart.svg': heart,
  'icon-asscher.svg': asscher,
  'icon-antique-cut.svg': hexagon,
};

export function colorIconSrc(id) {
  if (context.embedded && COLOR_ICONS[id]) return COLOR_ICONS[id];
  return `${context.assetBase}/icons/colors/${id}.webp`;
}

export function cutIconSrc(file) {
  if (context.embedded && CUT_ICONS[file]) return CUT_ICONS[file];
  return `${context.assetBase}/icons/cuts/${file}`;
}
