export interface Listing {
  id: number;
  created_at: string;
  direction: string;
  post_type: string;
  travel_date: string;
  report_count?: number | null;
  seats_or_cargo: string;
  location: string | null;
  price: string | number | null;
  phone: string;
  note: string | null;
  pin_code: string | null;
}

export function isListingVisible(row: Listing): boolean {
  return (row.report_count ?? 0) < 3;
}
