/**
 * Contact-message statuses — the collection's field. The panel's notice
 * filters on the `new` value by hand; retention goes by date, not status.
 * Pure, no imports (from abcwspinania).
 */
export const MESSAGE_STATUS_OPTIONS = [
  { label: 'nowa', value: 'new' },
  { label: 'w toku', value: 'in-progress' },
  { label: 'załatwiona', value: 'resolved' },
] as const

export type MessageStatus = (typeof MESSAGE_STATUS_OPTIONS)[number]['value']
