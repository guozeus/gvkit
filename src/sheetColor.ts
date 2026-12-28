// Keep sheet preferences out of the ordering log. Older devices reject unknown operation keys.
export const SHEET_COLOR_FILE = 'dingtalk-six-hash.md';
export const SHEET_COLORS = { gold: '#FFD966', purple: '#B69AEC' } as const;
export type SheetColor = keyof typeof SHEET_COLORS;

export function sheetColor(raw?: string): SheetColor {
	return raw?.trim() === 'purple' ? 'purple' : 'gold';
}
