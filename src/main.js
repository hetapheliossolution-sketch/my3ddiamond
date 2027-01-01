import { context } from './context.js';
import { colorIconSrc, cutIconSrc } from './embeddedIcons.js';

const { root, assetBase } = context;

const COLORS = [
  { id: 'white', name: 'White', hi: '#ffffff', mid: '#f5f5f5', lo: '#d9dce1' },
  { id: 'blue', name: 'Blue', hi: '#8fc4ef', mid: '#2a6fbe', lo: '#0a2a5e' },
  { id: 'green', name: 'Green', hi: '#bcd792', mid: '#6f9a48', lo: '#24401a' },
  { id: 'yellow', name: 'Yellow', hi: '#f7dd7a', mid: '#d9a516', lo: '#6b4a06' },
  { id: 'pink', name: 'Pink', hi: '#f3bccb', mid: '#cf7795', lo: '#6e2a44' },
  { id: 'purple', name: 'Purple', hi: '#cba4dc', mid: '#8450a3', lo: '#35184a' },
  { id: 'black', name: 'Black', hi: '#6d727c', mid: '#2a2d34', lo: '#0b0c0f' },
];

const CUTS = [
  { id: 'brilliant', name: 'Round', file: 'brilliant.stl', icon: 'icon-round.svg', included: true, shape: 'round' },
  { id: 'princess', name: 'Princess', file: 'princess.stl', icon: 'icon-princess.svg', included: true, shape: 'square' },
  { id: 'radiant', name: 'Radiant', file: 'radiant.stl', icon: 'icon-radiant.svg', included: true, shape: 'radiant' },
  { id: 'emerald', name: 'Emerald', file: 'emerald.stl', icon: 'icon-emerald.svg', shape: 'emerald' },
  { id: 'oval', name: 'Oval', file: 'oval.stl', icon: 'icon-oval.svg', shape: 'oval' },
  { id: 'pear', name: 'Pear', file: 'pear.stl', icon: 'icon-pear.svg', shape: 'pear' },
  { id: 'marquise', name: 'Marquise', file: 'marquies.stl', icon: 'icon-marquise.svg', shape: 'marquise' },
  { id: 'cushion', name: 'Cushion', file: 'cushion.stl', icon: 'icon-cushion.svg', shape: 'cushion' },
  { id: 'heart', name: 'Heart', file: 'heart.stl', icon: 'icon-heart.svg', shape: 'heart' },
  { id: 'asscher', name: 'Asscher', file: 'asscher.stl', icon: 'icon-asscher.svg', shape: 'asscher' },
  { id: 'hexagon', name: 'Hexagon', file: 'hexagon.stl', icon: 'icon-antique-cut.svg', shape: 'hexagon' },
];

const SIZES = [
  { id: '0.10', label: '0.10 ct', carat: 0.1, mm: 3.0, range: '0.10 ct', scale: 0.58 },
  { id: '0.25', label: '0.25 ct', carat: 0.25, mm: 4, range: '0.25 ct', scale: 0.68 },
  { id: '0.50', label: '0.50 ct', carat: 0.5, mm: 5, range: '0.50 ct', scale: 0.74 },
  { id: '1.00', label: '1.00 ct', carat: 1, mm: 6.5, range: '1.00 ct', scale: 0.85 },
  { id: '1.50', label: '1.50 ct', carat: 1.5, mm: 7.3, range: '1.50 ct', scale: 0.92 },
  { id: '2.00', label: '2.00 ct', carat: 2, mm: 8, range: '2.00 ct', scale: 0.98 },
  { id: '3.00', label: '3.00 ct', carat: 3, mm: 9.1, range: '3.00 ct', scale: 1.07 },
  { id: '4.00', label: '4.00 ct', carat: 4, mm: 10.25, range: '4.00 ct', scale: 1.16 },
  { id: '5.00', label: '5.00 ct', carat: 5, mm: 11, range: '5.00 ct', scale: 1.24 },
];

// Memorial diamond prices from the uploaded sheet.
// Every cut, carat, and color has its own final price.
const PRICES = {
  brilliant: {
    '0.10': { white: 355, yellow: 455, green: 555, purple: 605, blue: 655, pink: 625, black: 705 },
    '0.25': { white: 539, yellow: 639, green: 739, purple: 789, blue: 839, pink: 809, black: 889 },
    '0.50': { white: 821, yellow: 921, green: 1021, purple: 1071, blue: 1121, pink: 1091, black: 1171 },
    '1.00': { white: 1498, yellow: 1598, green: 1698, purple: 1748, blue: 1798, pink: 1768, black: 1848 },
    '1.50': { white: 2187, yellow: 2287, green: 2387, purple: 2437, blue: 2487, pink: 2457, black: 2537 },
    '2.00': { white: 3267, yellow: 3367, green: 3467, purple: 3517, blue: 3567, pink: 3537, black: 3617 },
    '3.00': { white: 4347, yellow: 4447, green: 4547, purple: 4597, blue: 4647, pink: 4617, black: 4697 },
    '4.00': { white: 5267, yellow: 5367, green: 5467, purple: 5517, blue: 5567, pink: 5537, black: 5617 },
    '5.00': { white: 6189, yellow: 6289, green: 6389, purple: 6439, blue: 6489, pink: 6459, black: 6539 },
  },
  princess: {
    '0.10': { white: 391, yellow: 491, green: 590, purple: 640, blue: 690, pink: 660, black: 740 },
    '0.25': { white: 593, yellow: 693, green: 793, purple: 843, blue: 893, pink: 863, black: 943 },
    '0.50': { white: 903, yellow: 1003, green: 1103, purple: 1153, blue: 1203, pink: 1173, black: 1253 },
    '1.00': { white: 1648, yellow: 1748, green: 1848, purple: 1898, blue: 1948, pink: 1918, black: 1998 },
    '1.50': { white: 2406, yellow: 2506, green: 2606, purple: 2656, blue: 2706, pink: 2676, black: 2756 },
    '2.00': { white: 3594, yellow: 3694, green: 3794, purple: 3844, blue: 3894, pink: 3864, black: 3944 },
    '3.00': { white: 4782, yellow: 4882, green: 4982, purple: 5032, blue: 5082, pink: 5052, black: 5132 },
    '4.00': { white: 5794, yellow: 5894, green: 5994, purple: 6044, blue: 6094, pink: 6064, black: 6144 },
    '5.00': { white: 6808, yellow: 6908, green: 7008, purple: 7058, blue: 7108, pink: 7078, black: 7158 },
  },
  emerald: {
    '0.10': { white: 408, yellow: 508, green: 608, purple: 658, blue: 708, pink: 678, black: 758 },
    '0.25': { white: 620, yellow: 720, green: 820, purple: 870, blue: 920, pink: 890, black: 970 },
    '0.50': { white: 944, yellow: 1044, green: 1144, purple: 1194, blue: 1244, pink: 1214, black: 1294 },
    '1.00': { white: 1723, yellow: 1823, green: 1923, purple: 1973, blue: 2023, pink: 1993, black: 2073 },
    '1.50': { white: 2515, yellow: 2615, green: 2715, purple: 2765, blue: 2815, pink: 2785, black: 2865 },
    '2.00': { white: 3757, yellow: 3857, green: 3957, purple: 4007, blue: 4057, pink: 4027, black: 4107 },
    '3.00': { white: 4999, yellow: 5099, green: 5199, purple: 5249, blue: 5299, pink: 5269, black: 5349 },
    '4.00': { white: 6057, yellow: 6157, green: 6257, purple: 6307, blue: 6357, pink: 6327, black: 6407 },
    '5.00': { white: 7117, yellow: 7217, green: 7317, purple: 7367, blue: 7417, pink: 7387, black: 7467 },
  },
  oval: {
    '0.10': { white: 426, yellow: 526, green: 626, purple: 676, blue: 726, pink: 696, black: 776 },
    '0.25': { white: 647, yellow: 747, green: 847, purple: 897, blue: 947, pink: 917, black: 997 },
    '0.50': { white: 985, yellow: 1085, green: 1185, purple: 1235, blue: 1285, pink: 1255, black: 1335 },
    '1.00': { white: 1798, yellow: 1898, green: 1998, purple: 2048, blue: 2098, pink: 2068, black: 2148 },
    '1.50': { white: 2624, yellow: 2724, green: 2824, purple: 2874, blue: 2924, pink: 2894, black: 2974 },
    '2.00': { white: 3920, yellow: 4020, green: 4120, purple: 4170, blue: 4220, pink: 4190, black: 4270 },
    '3.00': { white: 5216, yellow: 5316, green: 5416, purple: 5466, blue: 5516, pink: 5486, black: 5566 },
    '4.00': { white: 6320, yellow: 6420, green: 6520, purple: 6570, blue: 6620, pink: 6590, black: 6670 },
    '5.00': { white: 7427, yellow: 7527, green: 7627, purple: 7677, blue: 7727, pink: 7697, black: 7777 },
  },
  asscher: {
    '0.10': { white: 391, yellow: 491, green: 590, purple: 640, blue: 690, pink: 660, black: 740 },
    '0.25': { white: 593, yellow: 693, green: 793, purple: 843, blue: 893, pink: 863, black: 943 },
    '0.50': { white: 903, yellow: 1003, green: 1103, purple: 1153, blue: 1203, pink: 1173, black: 1253 },
    '1.00': { white: 1648, yellow: 1748, green: 1848, purple: 1898, blue: 1948, pink: 1918, black: 1998 },
    '1.50': { white: 2406, yellow: 2506, green: 2606, purple: 2656, blue: 2706, pink: 2676, black: 2756 },
    '2.00': { white: 3594, yellow: 3694, green: 3794, purple: 3844, blue: 3894, pink: 3864, black: 3944 },
    '3.00': { white: 4782, yellow: 4882, green: 4982, purple: 5032, blue: 5082, pink: 5052, black: 5132 },
    '4.00': { white: 5794, yellow: 5894, green: 5994, purple: 6044, blue: 6094, pink: 6064, black: 6144 },
    '5.00': { white: 6808, yellow: 6908, green: 7008, purple: 7058, blue: 7108, pink: 7078, black: 7158 },
  },
  cushion: {
    '0.10': { white: 373, yellow: 473, green: 573, purple: 623, blue: 673, pink: 643, black: 723 },
    '0.25': { white: 566, yellow: 666, green: 766, purple: 816, blue: 866, pink: 836, black: 916 },
    '0.50': { white: 862, yellow: 962, green: 1062, purple: 1112, blue: 1162, pink: 1132, black: 1212 },
    '1.00': { white: 1573, yellow: 1673, green: 1773, purple: 1823, blue: 1873, pink: 1843, black: 1923 },
    '1.50': { white: 2296, yellow: 2396, green: 2496, purple: 2546, blue: 2596, pink: 2566, black: 2646 },
    '2.00': { white: 3430, yellow: 3530, green: 3630, purple: 3680, blue: 3730, pink: 3700, black: 3780 },
    '3.00': { white: 4564, yellow: 4664, green: 4764, purple: 4814, blue: 4864, pink: 4834, black: 4914 },
    '4.00': { white: 5530, yellow: 5630, green: 5730, purple: 5780, blue: 5830, pink: 5800, black: 5880 },
    '5.00': { white: 6498, yellow: 6598, green: 6698, purple: 6748, blue: 6798, pink: 6768, black: 6848 },
  },
  radiant: {
    '0.10': { white: 391, yellow: 491, green: 590, purple: 640, blue: 690, pink: 660, black: 740 },
    '0.25': { white: 593, yellow: 693, green: 793, purple: 843, blue: 893, pink: 863, black: 943 },
    '0.50': { white: 903, yellow: 1003, green: 1103, purple: 1153, blue: 1203, pink: 1173, black: 1253 },
    '1.00': { white: 1648, yellow: 1748, green: 1848, purple: 1898, blue: 1948, pink: 1918, black: 1998 },
    '1.50': { white: 2406, yellow: 2506, green: 2606, purple: 2656, blue: 2706, pink: 2676, black: 2756 },
    '2.00': { white: 3594, yellow: 3694, green: 3794, purple: 3844, blue: 3894, pink: 3864, black: 3944 },
    '3.00': { white: 4782, yellow: 4882, green: 4982, purple: 5032, blue: 5082, pink: 5052, black: 5132 },
    '4.00': { white: 5794, yellow: 5894, green: 5994, purple: 6044, blue: 6094, pink: 6064, black: 6144 },
    '5.00': { white: 6808, yellow: 6908, green: 7008, purple: 7058, blue: 7108, pink: 7078, black: 7158 },
  },
  marquise: {
    '0.10': { white: 462, yellow: 562, green: 662, purple: 712, blue: 762, pink: 732, black: 812 },
    '0.25': { white: 701, yellow: 801, green: 901, purple: 951, blue: 1001, pink: 971, black: 1051 },
    '0.50': { white: 1067, yellow: 1167, green: 1267, purple: 1317, blue: 1367, pink: 1337, black: 1417 },
    '1.00': { white: 1947, yellow: 2047, green: 2147, purple: 2197, blue: 2247, pink: 2217, black: 2297 },
    '1.50': { white: 2843, yellow: 2943, green: 3043, purple: 3093, blue: 3143, pink: 3113, black: 3193 },
    '2.00': { white: 4247, yellow: 4347, green: 4447, purple: 4497, blue: 4547, pink: 4517, black: 4597 },
    '3.00': { white: 5651, yellow: 5751, green: 5851, purple: 5901, blue: 5951, pink: 5921, black: 6001 },
    '4.00': { white: 6847, yellow: 6947, green: 7047, purple: 7097, blue: 7147, pink: 7117, black: 7197 },
    '5.00': { white: 8046, yellow: 8146, green: 8246, purple: 8296, blue: 8346, pink: 8316, black: 8396 },
  },
  pear: {
    '0.10': { white: 444, yellow: 544, green: 644, purple: 694, blue: 744, pink: 714, black: 794 },
    '0.25': { white: 674, yellow: 774, green: 874, purple: 924, blue: 974, pink: 944, black: 1024 },
    '0.50': { white: 1026, yellow: 1126, green: 1226, purple: 1276, blue: 1326, pink: 1296, black: 1376 },
    '1.00': { white: 1872, yellow: 1972, green: 2072, purple: 2122, blue: 2172, pink: 2142, black: 2222 },
    '1.50': { white: 2734, yellow: 2834, green: 2934, purple: 2984, blue: 3034, pink: 3004, black: 3084 },
    '2.00': { white: 4084, yellow: 4184, green: 4284, purple: 4334, blue: 4384, pink: 4354, black: 4434 },
    '3.00': { white: 5434, yellow: 5534, green: 5634, purple: 5684, blue: 5734, pink: 5704, black: 5784 },
    '4.00': { white: 6584, yellow: 6684, green: 6784, purple: 6834, blue: 6884, pink: 6854, black: 6934 },
    '5.00': { white: 7736, yellow: 7836, green: 7936, purple: 7986, blue: 8036, pink: 8006, black: 8086 },
  },
  heart: {
    '0.10': { white: 426, yellow: 526, green: 626, purple: 676, blue: 726, pink: 696, black: 776 },
    '0.25': { white: 647, yellow: 747, green: 847, purple: 897, blue: 947, pink: 917, black: 997 },
    '0.50': { white: 985, yellow: 1085, green: 1185, purple: 1235, blue: 1285, pink: 1255, black: 1335 },
    '1.00': { white: 1798, yellow: 1898, green: 1998, purple: 2048, blue: 2098, pink: 2068, black: 2148 },
    '1.50': { white: 2624, yellow: 2724, green: 2824, purple: 2874, blue: 2924, pink: 2894, black: 2974 },
    '2.00': { white: 3920, yellow: 4020, green: 4120, purple: 4170, blue: 4220, pink: 4190, black: 4270 },
    '3.00': { white: 5216, yellow: 5316, green: 5416, purple: 5466, blue: 5516, pink: 5486, black: 5566 },
    '4.00': { white: 6320, yellow: 6420, green: 6520, purple: 6570, blue: 6620, pink: 6590, black: 6670 },
    '5.00': { white: 7427, yellow: 7527, green: 7627, purple: 7677, blue: 7727, pink: 7697, black: 7777 },
  },
  hexagon: {
    '0.10': { white: 462, yellow: 562, green: 662, purple: 712, blue: 762, pink: 732, black: 812 },
    '0.25': { white: 701, yellow: 801, green: 901, purple: 951, blue: 1001, pink: 971, black: 1051 },
    '0.50': { white: 1067, yellow: 1167, green: 1267, purple: 1317, blue: 1367, pink: 1337, black: 1417 },
    '1.00': { white: 1947, yellow: 2047, green: 2147, purple: 2197, blue: 2247, pink: 2217, black: 2297 },
    '1.50': { white: 2843, yellow: 2943, green: 3043, purple: 3093, blue: 3143, pink: 3113, black: 3193 },
    '2.00': { white: 4247, yellow: 4347, green: 4447, purple: 4497, blue: 4547, pink: 4517, black: 4597 },
    '3.00': { white: 5651, yellow: 5751, green: 5851, purple: 5901, blue: 5951, pink: 5921, black: 6001 },
    '4.00': { white: 6847, yellow: 6947, green: 7047, purple: 7097, blue: 7147, pink: 7117, black: 7197 },
    '5.00': { white: 8046, yellow: 8146, green: 8246, purple: 8296, blue: 8346, pink: 8316, black: 8396 },
  },
};

// Face-up size in mm for each cut, in the same order as SIZES.
const CUT_MM = {
  brilliant: ['3.0', '4.1', '5.2', '6.5', '7.4', '8.2', '9.4', '10.3', '11.1'],
  princess: ['2.5', '3.5', '4.4', '5.5', '6.3', '6.9', '7.9', '8.7', '9.4'],
  radiant: ['2.8 × 2.4', '3.9 × 3.3', '4.9 × 4.2', '6.2 × 5.3', '7.1 × 6.1', '7.8 × 6.7', '8.9 × 7.6', '9.8 × 8.4', '10.6 × 9.1'],
  emerald: ['3.2 × 2.3', '4.4 × 3.1', '5.6 × 4.0', '7.0 × 5.0', '8.0 × 5.7', '8.8 × 6.3', '10.1 × 7.2', '11.1 × 7.9', '12.0 × 8.5'],
  oval: ['3.5 × 2.6', '4.9 × 3.6', '6.1 × 4.5', '7.7 × 5.7', '8.8 × 6.5', '9.7 × 7.2', '11.1 × 8.2', '12.2 × 9.0', '13.2 × 9.7'],
  pear: ['3.8 × 2.5', '5.2 × 3.5', '6.6 × 4.4', '8.3 × 5.5', '9.5 × 6.3', '10.5 × 6.9', '12.0 × 7.9', '13.2 × 8.7', '14.2 × 9.4'],
  marquise: ['4.5 × 2.3', '6.3 × 3.1', '7.9 × 4.0', '10.0 × 5.0', '11.4 × 5.7', '12.6 × 6.3', '14.4 × 7.2', '15.9 × 7.9', '17.1 × 8.5'],
  cushion: ['2.7 × 2.6', '3.7 × 3.5', '4.7 × 4.4', '5.9 × 5.6', '6.8 × 6.4', '7.4 × 7.1', '8.5 × 8.1', '9.4 × 8.9', '10.1 × 9.6'],
  heart: ['3.0 × 3.0', '4.1 × 4.1', '5.2 × 5.2', '6.5 × 6.5', '7.4 × 7.4', '8.2 × 8.2', '9.4 × 9.4', '10.3 × 10.3', '11.1 × 11.1'],
  asscher: ['2.5', '3.5', '4.4', '5.5', '6.3', '6.9', '7.9', '8.7', '9.4'],
  hexagon: ['3.0 × 2.6', '4.1 × 3.5', '5.2 × 4.4', '6.5 × 5.6', '7.4 × 6.4', '8.2 × 7.1', '9.4 × 8.1', '10.3 × 8.9', '11.1 × 9.6'],
};

const DEFAULTS = {
  color: COLORS.find((color) => color.id === 'white'),
  cut: CUTS[0],
  size: SIZES[0],
};

const state = { ...DEFAULTS };

const colorOptions = root.querySelector('#color-options');
const cutOptions = root.querySelector('#cut-options');
const sizeOptions = root.querySelector('#size-options');
const viewerStatus = root.querySelector('#viewer-status');
const priceTableBody = root.querySelector('#price-table-body');
const priceTableMatch = root.querySelector('#price-table-match');
const priceTableTitle = root.querySelector('#price-table-title');
const summaryPrice = root.querySelector('#price');

const PRICE_COLUMNS = COLORS.map((color) => ({
  id: color.id,
  label: color.name,
}));

const hoverPreview = {
  color: null,
  cut: null,
  size: null,
};

function mmText(size) {
  return `${CUT_MM[state.cut.id][SIZES.indexOf(size)]} mm`;
}

function sizeText(size) {
  return `${size.label} · ${mmText(size)}`;
}

function summaryTitle() {
  return `${state.size.carat.toFixed(2)} CT ${state.color.name} ${state.cut.name} Diamond`;
}

function summaryCutPx(carat) {
  const min = Math.cbrt(0.1);
  const max = Math.cbrt(5);
  const t = Math.min(1, Math.max(0, (Math.cbrt(carat) - min) / (max - min)));
  return Math.round(20 + t * 16);
}

function money(value) {
  return `$${Math.round(value).toLocaleString('en-US')}`;
}

function currentPrice() {
  return priceForSize(state.size);
}

function priceColumn(cut = state.cut, color = state.color) {
  return color.id;
}

function priceForSize(size, cut = state.cut, color = state.color) {
  return PRICES[cut.id][size.id][color.id];
}

function previewSelection() {
  return {
    color: hoverPreview.color || state.color,
    cut: hoverPreview.cut || state.cut,
    size: hoverPreview.size || state.size,
  };
}

function gemMarkup(color, size = 48) {
  return `<img class="gem-face" src="${colorIconSrc(color.id)}" width="${size}" height="${size}" alt="" />`;
}

function cutIcon(cut) {
  return `<span class="cut-icon"><img class="cut-face" src="${cutIconSrc(cut.icon)}" width="42" height="42" alt="" /></span>`;
}

function summaryCutFill(color) {
  return color.id === 'white' ? '#6b7280' : color.mid;
}

function summaryCutIcon(cut, color) {
  const src = cutIconSrc(cut.icon);
  return `<span class="cut-icon cut-icon-filled" style="--cut-src:url('${src}'); --cut-fill:${summaryCutFill(color)}"></span>`;
}

/** Build the option buttons once. Later changes only update which one is selected. */
function buildOptions() {
  colorOptions.innerHTML = COLORS.map((color) => `
    <button class="option color-option" data-color="${color.id}" aria-label="${color.name}" title="${color.name}" type="button">
      <span class="option-visual">${gemMarkup(color)}</span>
    </button>
  `).join('');

  cutOptions.innerHTML = CUTS.map((cut) => `
    <button class="option cut-option" data-cut="${cut.id}" aria-label="${cut.name}" title="${cut.name}" type="button">
      <span class="option-visual">${cutIcon(cut)}</span>
    </button>
  `).join('');

  sizeOptions.innerHTML = SIZES.map((size) => `
    <button class="option size-option" data-size="${size.id}" type="button">
      <span class="size-pill">${size.label}</span>
    </button>
  `).join('');
}

function markSelected(row, key, id) {
  for (const button of row.children) {
    const selected = button.dataset[key] === id;
    button.classList.toggle('is-selected', selected);
    button.setAttribute('aria-pressed', String(selected));
  }
}

function renderOptions() {
  markSelected(colorOptions, 'color', state.color.id);
  markSelected(cutOptions, 'cut', state.cut.id);
  markSelected(sizeOptions, 'size', state.size.id);
}
function renderSummary() {
  root.querySelector('#price').textContent = money(currentPrice());
  root.querySelector('#summary-title').textContent = summaryTitle();
  root.querySelector('#summary-size').textContent = `(${mmText(state.size)})`;
  root.querySelector('#color-title').textContent = state.color.name;
  root.querySelector('#cut-title').textContent = state.cut.name;
  root.querySelector('#size-title').textContent = `${state.size.carat.toFixed(2)} ct (${mmText(state.size)})`;
  const caption = root.querySelector('#viewer-caption');
  const size = document.createElement('span');
  size.className = 'viewer-caption-size';
  size.textContent = sizeText(state.size);
  caption.replaceChildren(`${state.cut.name} Cut • ${state.color.name} • `, size);
  const summaryIcon = root.querySelector('#summary-cut-icon');
  summaryIcon.innerHTML = summaryCutIcon(state.cut, state.color);
  summaryIcon.style.setProperty('--summary-cut-size', `${summaryCutPx(state.size.carat)}px`);
}

function buildPriceTable() {
  priceTableBody.innerHTML = SIZES.map((size) => `
      <tr data-size="${size.id}">
        <th scope="row">${size.carat.toFixed(2)}</th>
        ${PRICE_COLUMNS.map((column) => `
          <td class="price-cell" data-size="${size.id}" data-column="${column.id}"></td>
        `).join('')}
      </tr>
    `).join('');
}

function renderPriceTable() {
  const preview = previewSelection();
  const columnId = priceColumn(preview.cut, preview.color);
  const sizeId = preview.size.id;
  const hovering = Boolean(hoverPreview.color || hoverPreview.cut || hoverPreview.size);
  const cutPrices = PRICES[preview.cut.id];

  for (const header of root.querySelectorAll('.price-table thead [data-column]')) {
    header.classList.toggle('is-active', header.dataset.column === columnId);
  }

  for (const row of priceTableBody.querySelectorAll('tr')) {
    const rowActive = row.dataset.size === sizeId;
    row.classList.toggle('is-active', rowActive);
    for (const cell of row.querySelectorAll('.price-cell')) {
      cell.textContent = money(cutPrices[row.dataset.size][cell.dataset.column]);
      const match = rowActive && cell.dataset.column === columnId;
      cell.classList.toggle('is-match', match);
      cell.classList.toggle('is-preview', match && hovering);
      cell.setAttribute('aria-current', match ? 'true' : 'false');
    }
  }

  priceTableTitle.textContent = `${preview.cut.name} Memorial diamond prices`;
  priceTableMatch.textContent = `${preview.color.name} · ${preview.size.carat.toFixed(2)} ct · ${money(priceForSize(preview.size, preview.cut, preview.color))}`;
  keepMatchVisible();
}

function keepMatchVisible() {
  const cell = activePriceCell();
  const wrap = root.querySelector('.price-table-wrap');
  if (!cell || !wrap) return;
  const cellRect = cell.getBoundingClientRect();
  const wrapRect = wrap.getBoundingClientRect();
  const sticky = root.querySelector('.price-table thead th:first-child');
  const stickyWidth = sticky ? sticky.getBoundingClientRect().width : 56;
  if (cellRect.left < wrapRect.left + stickyWidth - 1 || cellRect.right > wrapRect.right - 8) {
    const nextLeft = wrap.scrollLeft + (cellRect.left - wrapRect.left) - stickyWidth;
    wrap.scrollTo({ left: Math.max(0, nextLeft), behavior: 'smooth' });
  }
}

function activePriceCell() {
  return priceTableBody.querySelector('.price-cell.is-match');
}

function goToPriceCell({ scrollPage = true } = {}) {
  const cell = activePriceCell();
  if (!cell) return;
  cell.scrollIntoView({
    behavior: 'smooth',
    block: scrollPage ? 'center' : 'nearest',
    inline: 'center',
  });
  cell.classList.remove('is-flash');
  void cell.offsetWidth;
  cell.classList.add('is-flash');
}

let viewer = null;
let viewerPromise = null;
let refreshToken = 0;

function getViewer() {
  if (!viewerPromise) {
    viewerPromise = import('./viewer.js').then(({ createDiamondViewer }) => {
      viewer = createDiamondViewer(root.querySelector('#viewer'), assetBase);
      return viewer;
    }).catch((error) => {
      viewerPromise = null;
      throw error;
    });
  }
  return viewerPromise;
}

async function refreshViewer() {
  const token = ++refreshToken;
  viewerStatus.classList.remove('is-hidden');
  viewerStatus.textContent = 'Loading 3D diamond…';
  try {
    const currentViewer = viewer || await getViewer();
    if (token !== refreshToken) return;
    await currentViewer.update({
      cutUrl: `/models/${state.cut.file}`,
      color: state.color,
      carat: state.size.carat,
      mm: state.size.mm,
    });
    if (token === refreshToken) viewerStatus.classList.add('is-hidden');
  } catch (error) {
    if (token === refreshToken) {
      viewerStatus.textContent = 'Could not start the 3D diamond.';
    }
    console.error(error);
  }
}

function refreshUi() {
  renderOptions();
  renderSummary();
  renderPriceTable();
  // Reset is only useful once something differs from the defaults.
  root.querySelector('#reset-btn').hidden = Object.keys(DEFAULTS).every((key) => state[key] === DEFAULTS[key]);
  root.querySelector('.viewer-card').classList.toggle('is-light', state.color.id === 'black');
}

function bindOptionHover(row, key, resolve) {
  row.addEventListener('pointerover', (event) => {
    const button = event.target.closest(`[data-${key}]`);
    if (!button || !row.contains(button)) return;
    hoverPreview[key] = resolve(button.dataset[key]);
    renderPriceTable();
  });
  row.addEventListener('pointerleave', () => {
    hoverPreview[key] = null;
    renderPriceTable();
  });
}

bindOptionHover(colorOptions, 'color', (id) => COLORS.find((color) => color.id === id));
bindOptionHover(cutOptions, 'cut', (id) => CUTS.find((cut) => cut.id === id));
bindOptionHover(sizeOptions, 'size', (id) => SIZES.find((size) => size.id === id));

colorOptions.addEventListener('click', (event) => {
  const button = event.target.closest('[data-color]');
  if (!button) return;
  state.color = COLORS.find((color) => color.id === button.dataset.color);
  hoverPreview.color = null;
  refreshUi();
  refreshViewer();
});

cutOptions.addEventListener('click', (event) => {
  const button = event.target.closest('[data-cut]');
  if (!button) return;
  state.cut = CUTS.find((cut) => cut.id === button.dataset.cut);
  hoverPreview.cut = null;
  refreshUi();
  refreshViewer();
});

sizeOptions.addEventListener('click', (event) => {
  const button = event.target.closest('[data-size]');
  if (!button) return;
  state.size = SIZES.find((size) => size.id === button.dataset.size);
  hoverPreview.size = null;
  refreshUi();
  refreshViewer();
});

summaryPrice.addEventListener('mouseenter', () => goToPriceCell());
summaryPrice.addEventListener('focus', () => goToPriceCell());
summaryPrice.addEventListener('click', () => goToPriceCell());
summaryPrice.tabIndex = 0;
summaryPrice.setAttribute('role', 'button');
summaryPrice.setAttribute('title', 'Show this price in the table');
summaryPrice.setAttribute('aria-label', 'Show this price in the table');

root.querySelector('#reset-btn').addEventListener('click', () => {
  Object.assign(state, DEFAULTS);
  hoverPreview.color = null;
  hoverPreview.cut = null;
  hoverPreview.size = null;
  refreshUi();
  refreshViewer();
});

const WHATSAPP_NUMBER = '16464048521';

function inquiryMessage() {
  return [
    'Hi, I would like to inquire about this diamond:',
    `Color: ${state.color.name}`,
    `Cut: ${state.cut.name}`,
    `Shape: ${state.cut.shape.charAt(0).toUpperCase()}${state.cut.shape.slice(1)}`,
    `Carat: ${sizeText(state.size)}`,
    `Price: ${money(currentPrice())}`,
  ].join('\n');
}

function openInquiry() {
  const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(inquiryMessage())}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}

root.querySelector('#inquiry-btn').addEventListener('click', openInquiry);

// Inside an iframe (Shopify), tell the parent page how tall the content is.
function reportHeightToParent() {
  document.documentElement.classList.add('embedded');
  const page = root.querySelector('.page');
  const sendHeight = () => {
    const html = document.documentElement;
    const body = document.body;
    const prevHtml = html.style.minHeight;
    const prevBody = body.style.minHeight;
    html.style.minHeight = '0px';
    body.style.minHeight = '0px';
    const height = Math.ceil(Math.max(
      body.scrollHeight,
      page.getBoundingClientRect().bottom + window.scrollY
    ));
    html.style.minHeight = prevHtml;
    body.style.minHeight = prevBody;
    window.parent.postMessage({ type: 'diamond-height', height }, '*');
  };
  new ResizeObserver(sendHeight).observe(page);
  window.addEventListener('load', sendHeight);
  window.addEventListener('resize', sendHeight);
}

const inquiryIcon = root.querySelector('.btn-inquiry-icon');
if (inquiryIcon) inquiryIcon.src = `${assetBase}/icons/inquiry.png`;
const resetIcon = root.querySelector('.btn-reset-icon');
if (resetIcon) resetIcon.src = `${assetBase}/icons/reset.png`;
const rotateIcon = root.querySelector('.viewer-hint-icon');
if (rotateIcon) rotateIcon.style.setProperty('--rotate-src', `url('${assetBase}/icons/rotate-orbit.png')`);

buildOptions();
buildPriceTable();
refreshUi();
if (!context.embedded && window.parent !== window) reportHeightToParent();
// Let the selection controls paint before initializing the 3D viewer.
window.setTimeout(() => {
  if (!viewerPromise) refreshViewer();
}, 0);
