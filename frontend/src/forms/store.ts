export type DonationRecord = {
  no: string;
  createdAt: string;
  status: string;
  purpose: string;
  purposeUrdu: string;
  amount: number;
  mode: string;
  name: string;
  mobile: string;
  email: string;
  city: string;
  anonymous: boolean;
  esaal: string;
  note: string;
  receivedAt?: string;
  receivedAmount?: number;
  receiptRef?: string;
};

export type SadqaRequest = {
  no: string;
  createdAt: string;
  status: string;
  name: string;
  mobile: string;
  email: string;
  locationType: string;
  placeName: string;
  address: string;
  area: string;
  city: string;
  pin: string;
  boxes: number;
  frequency: string;
  contactTime: string;
  note: string;
  remarks?: string;
  decidedAt?: string;
};

function load<T>(key: string): Record<string, T> {
  try {
    return JSON.parse(localStorage.getItem(key) || "{}") as Record<string, T>;
  } catch {
    return {};
  }
}

function save<T>(key: string, no: string, rec: T) {
  const all = load<T>(key);
  all[no] = rec;
  try {
    localStorage.setItem(key, JSON.stringify(all));
  } catch {
    /* storage unavailable */
  }
}

function nextNo(seqKey: string, prefix: string) {
  let n = 0;
  try {
    n = parseInt(localStorage.getItem(seqKey) || "0", 10) || 0;
  } catch {
    /* ignore */
  }
  n += 1;
  try {
    localStorage.setItem(seqKey, String(n));
  } catch {
    /* ignore */
  }
  return `${prefix}${String(n).padStart(6, "0")}`;
}

export const nextDonationNo = (prefix: string) => nextNo("drlm_don_seq", prefix);
export const nextSadqaNo = () => nextNo("drlm_sbx_seq", "SBX-2026-");

export const saveDonation = (r: DonationRecord) => save("drlm_donations", r.no, r);
export const saveSadqa = (r: SadqaRequest) => save("drlm_sadqa", r.no, r);

export const findSadqa = (no: string): SadqaRequest | null =>
  load<SadqaRequest>("drlm_sadqa")[no.trim().toUpperCase()] ?? null;

export const inr = (n: number) => `₹ ${n.toLocaleString("en-IN")}`;
export const onlyDigits = (s: string) => s.replace(/\D/g, "");

export function stampDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" });
}

export function stampTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
}
