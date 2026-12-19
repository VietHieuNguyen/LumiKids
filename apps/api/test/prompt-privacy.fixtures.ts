// Synthetic identifiers only. The roster in each service test contains Nguyễn Minh An.
export const promptCases = [
  ['Nguyễn Minh An', 'bé'],
  ['NGUYỄN  MINH AN'.normalize('NFD'), 'bé'],
  ['Nguyễn Mi\u200bnh An', 'bé'],
  ['an+test@example.test', '[đã ẩn]'],
  ['0912.345.678', '[đã ẩn]'],
  ['+84 912-345-678', '[đã ẩn]'],
  ['(0912) 345 678', '[đã ẩn]'],
  ['ngày sinh: 01/05/2021', 'ngày sinh: [đã ẩn]'],
  ['sinh ngày 2021-05-01', 'sinh ngày [đã ẩn]'],
] as const;
