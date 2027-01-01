import { WRAPPERS, type StyleAction } from './formatting.ts';

// The native toolbar flattens SVGs without the theme and can tint every icon alike.
// Draw 蓝 and 紫 as paths so the symbols also work without a Chinese font.
const glyphs = {
	blue: [
		'M5 10H25V3H33V10H67V3H75V10H95V17H75V24H67V17H33V24H25V17H5Z',
		'M11 32H19V53H11Z M30 27H38V58H30Z',
		'M55 25L63 27L60 34H95V41H56Q52 48 47 53L41 48Q51 38 55 25Z M62 48L68 43L80 53L74 58Z',
		'M14 63H86V88H96V95H4V88H14Z M22 70V88H36V70Z M43 70V88H57V70Z M64 70V88H78V70Z',
	].join(' '),
	purple: [
		'M4 34L10 33V12H17V32L25 31V4H33V13H49V20H33V30L50 27L51 34L5 41Z',
		'M55 4H63V16Q80 11 89 5L94 12Q80 19 63 23V28Q63 31 67 31H83Q88 31 89 22L96 24Q95 38 85 38H65Q55 38 55 30Z',
		'M39 38L47 42L34 51L53 50L66 41L73 45Q58 56 39 65L76 63L69 56L75 52Q86 61 94 71L87 75L82 69L55 71V88Q55 97 46 97H35L33 89H44Q47 89 47 86V71L13 73L11 66Q24 64 40 57L20 58L18 52Q28 48 39 38Z',
		'M26 74L33 79Q23 89 9 95L4 89Q17 84 26 74Z M67 80L72 74Q86 80 96 88L91 95Q78 85 67 80Z',
	].join(' '),
};

// An even-odd cutout keeps the label transparent after monochrome tinting.
const tile = 'M10 -10H90Q110 -10 110 10V90Q110 110 90 110H10Q-10 110 -10 90V10Q-10 -10 10 -10Z';

export function iphoneColorIcon(action: Exclude<StyleAction, 'clear'>): string {
	const { kind, color } = WRAPPERS[action];
	const fill = color === 'blue' ? 'var(--color-blue, #086ddd)' : 'var(--color-purple, #7852ee)';
	const path = kind === 'bg' ? tile + glyphs[color] : glyphs[color];
	const transform = kind === 'bg' ? 'translate(10 10) scale(.8)' : 'translate(3 3) scale(.94)';
	return `<path d="${path}" transform="${transform}" fill="${fill}" fill-rule="evenodd" stroke="none"/>`;
}
