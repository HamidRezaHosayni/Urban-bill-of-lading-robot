export type HistoryTab = 'real' | 'draft' | 'daily';

export interface HistoryDriver {
  _id: string;
  nationalCode: string;
  firstName: string;
  lastName: string;
  mobile: string;
  plate: { t1: string; t2: string; t3: string; t4: string };
  botStatus: string;
  trackingCode: string | null;
}

export interface HistoryPlace {
  address: string;
  city: string;
  state: string;
  full: string;
}

export interface HistoryRow {
  id: string | null;
  date: string;
  time: string;
  senderName: string;
  receiverName: string;
  driverName: string;
  driverNationalCode: string;
  plate: string;
  plateRaw: {
    t1: string; t2: string; t3: string; t4: string;
    StringT1: string; StringT3: string; truckTagType: boolean | null;
  };
  value: string;
  valueRaw: number;
  insuranceValue: string;
  insuranceValueRaw: number;
  origin: HistoryPlace;
  destination: HistoryPlace;
  trackingCode: string;
  status: number;
  statusLabel: string;
  isCancelled: boolean;
  isToday: boolean;
  canIssue: boolean;
  canCancel: boolean;
}

export interface HistoryResponse {
  success: boolean;
  recordsTotal: number;
  recordsFiltered: number;
  data: HistoryRow[];
}

export interface HistoryFilters {
  fromDate: string;
  toDate: string;
  senderName: string;
  reciverName: string;
  sourceAddress: string;
  destAddress: string;
  docNo: string;
}

export const EMPTY_HISTORY_FILTERS: HistoryFilters = {
  fromDate: '', toDate: '', senderName: '', reciverName: '',
  sourceAddress: '', destAddress: '', docNo: '',
};

export const HISTORY_TABS: { key: HistoryTab; label: string }[] = [
  { key: 'real', label: 'بارنامه حقیقی / حقوقی' },
  { key: 'draft', label: 'پیش‌نویس' },
  { key: 'daily', label: 'بارنامه روزانه' },
];