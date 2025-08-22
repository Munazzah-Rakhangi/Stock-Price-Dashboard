export type Quote = {
  symbol: string;
  price: number;
  changePercent: number; // e.g., -1.23 for -1.23%
  updatedAt: number;     // Date.now()
};

export type SortKey = 'symbol' | 'price' | 'changePercent';
