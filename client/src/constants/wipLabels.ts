import { WIP_BLOCK_MIN_DAYS, WIP_REMARK_MAX } from '@/types/api';

/**
 * English copy of the source console (source v15 is English-only).
 * Keep the wording identical to `source_package/creative/i18n.jsx` (en).
 */
export const T = {
  titleMain: 'WIP Stock Analysis',
  brandSub: 'Germton Group · WIP intelligence',
  snapshot: 'Snapshot',

  levels: [
    { label: '≤ 14 days', legend: 'Green · 0–14 days in WIP' },
    { label: '15–21 days', legend: 'Yellow · 15–21 days in WIP' },
    { label: '22–28 days', legend: 'Orange · 22–28 days in WIP' },
    { label: '29+ days', legend: 'Red · 29 days or more in WIP' },
  ],

  styleUnit: (n: number) => (n === 1 ? 'style' : 'styles'),
  pcs: 'pcs',
  allAges: 'All ages',
  stagesCount: (n: number, total: number) => `${n} of ${total} stages`,
  clearScope: 'Clear filter',
  auditBanner: (n: number) =>
    `Showing ${n} styles already received into the semi-finished warehouse — duplicated in WIP, they should be excluded.`,

  searchPlaceholder: 'Search style, PO or WO…',
  searchAria: 'Search by style, PO or WO',
  searchClear: 'Clear search',
  emptyTitle: 'No styles match this filter.',
  emptySearch: (q: string) =>
    `Nothing matches “${q}”. Try a style number like AW26-TS-221 or a PO like PO-88302.`,
  emptyBody: (scope: string) => `Pick another age band or clear the filter to see styles in ${scope}.`,

  loadError: 'Could not load the WIP snapshot.',
  retry: 'Retry',

  cols: {
    style: 'Style',
    po: 'PO',
    buyer: 'Buyer',
    type: 'Product Type',
    qty: 'Qty',
    start: 'Start date',
    latest: 'Lastest Date',
    step: 'Bottleneck step',
    idle: 'Idle days',
    remark: 'Remark',
    smv: 'SMV (M)',
    alert: 'Alert',
  },
  idleHeadTip: 'Snapshot − last step swipe inside the stage. Flags goods with no progress.',
  latestHeadTip: 'Date of the most recent card swipe at this stage.',
  swipeTitle: 'Most recent card swipe at this stage',
  dupTag: 'DUP',
  ageHeadTip: 'Age = snapshot − issue date (ngày phát liệu)',
  ageCell: (age: number) => `${age}${age === 1 ? ' DAY' : ' DAYS'}`,
  ageTitle: (age: number, issue: string, asOf: string) =>
    `Age = ${asOf} − issue date ${issue} = ${age} ${age === 1 ? 'day' : 'days'}`,
  prevPage: 'Previous page',
  nextPage: 'Next page',
  pageOfText: (total: number) => `of ${total}`,
  total: 'Total:',
  rowsPerStage: 'Rows / stage',
  rowsAll: 'All',
  sdOpenTip: 'Open the step-by-step detail of this style',

  remarkPlaceholder: 'Add note',
  remarkMax: WIP_REMARK_MAX,
  remarkSaving: 'Saving…',
  remarkError: 'Note not saved',

  sdBack: 'All stages',
  sdBackTip: 'Back to the stage list',
  sdIssue: 'Fabric issue',
  sdIssueMeta: 'material released',
  sdTodo: 'not started',
  sdInStage: (days: number, isNow: boolean) =>
    isNow ? `${days} ${days === 1 ? 'day' : 'days'} so far` : `${days} ${days === 1 ? 'day' : 'days'} in stage`,
  sdArrowTip: (days: number) => `${days} ${days === 1 ? 'day' : 'days'} between these two steps`,
  sdAge: 'Age',
  sdValue: 'Value',
  sdStage: 'Sitting in',
  sdDaysWord: (n: number) => (n === 1 ? 'day since issue' : 'days since issue'),
  sdIdle: (n: number) => (n === 0 ? 'swiped today' : `${n} ${n === 1 ? 'day idle' : 'days idle'}`),
  sdSince: (date: string) => `since ${date}`,
  sdNpl: 'Material detail (NPL)',
  sdNplTotal: 'Material cost',
  nplCols: {
    category: 'Category',
    code: 'Code',
    item: 'Item',
    lotNo: 'Lot No.',
    unit: 'Unit',
    qty: 'Qty',
    value: 'Value',
  },
  blockedDays: (days: number) => `${days}d blocked`,
  blockMinDays: WIP_BLOCK_MIN_DAYS,
} as const;
