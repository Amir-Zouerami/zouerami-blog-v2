/** Callout boxes: `:::tip` … `:::` (optional custom title: `:::warning[Careful]`). */
export const CALLOUTS = ['info', 'note', 'tip', 'success', 'warning', 'danger'] as const;
export type Callout = (typeof CALLOUTS)[number];
