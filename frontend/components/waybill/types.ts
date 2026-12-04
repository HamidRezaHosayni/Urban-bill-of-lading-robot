'use client';

export type BotStatus =
  | 'pending'
  | 'queued'
  | 'running'
  | 'awaiting_otp'
  | 'success'
  | 'failed'
  | 'locked'
  | 'blocked';

export type StatusFilter = 'all' | 'unsent' | 'processing' | 'problem' | BotStatus;
export type SortKey = 'newest' | 'oldest' | 'name' | 'nationalCode';

export interface Coordinate {
  lat: number;
  lng: number;
}

export interface DriverLocation {
  address: string;
  cityName: string;
  cityId: number;
  postalCode: string;
  coordinates: Coordinate[];
}

export interface LoadItem {
  ID: string;
  ProductId: string;
  Wheight: string;
  PackTypeId: string;
  Description: string;
  BoxNum: string;
  Name: string;
}

export interface BarnameData {
  driverFirstName: string;
  driverLastName: string;
  driverMobile: string;
  driverNationalCode: string;
  senderFirstName: string;
  senderLastName: string;
  senderMobile: string;
  senderNationalCode: string;
  senderTelNumber: string;
  senderPostalCode: string;
  receiverFirstName: string;
  receiverLastName: string;
  receiverMobile: string;
  receiverNationalCode: string;
  receiverTelNumber: string;
  receiverPostalCode: string;
  source: DriverLocation;
  destination: DriverLocation;
  t1: string;
  t2: string;
  t3: string;
  t4: string;
  truckId: number;
  rent: string;
  preRent: string;
  postRent: string;
  value: string;
  loadList: LoadItem[];
  SendSMS?: boolean;
  IsCompanySender?: boolean;
  IsCompanyReceiver?: boolean;
}

export interface DriverSubmissionStats {
  total: number;
  success: number;
  failed: number;
  issued: number;
  awaiting: number;
  blocked: number;
  locked: number;
  auto: number;
  manual: number;
  successRate: number;
  lastAttemptAt: string | null;
  lastOk: boolean;
  lastMessage: string;
}

export const EMPTY_SUBMISSION_STATS: DriverSubmissionStats = {
  total: 0,
  success: 0,
  failed: 0,
  issued: 0,
  awaiting: 0,
  blocked: 0,
  locked: 0,
  auto: 0,
  manual: 0,
  successRate: 0,
  lastAttemptAt: null,
  lastOk: false,
  lastMessage: '',
};

export interface Driver {
  _id: string;
  nationalCode: string;
  barnameData: BarnameData;
  botStatus: BotStatus;
  documentId: string | null;
  otpRequestedAt: string | null;
  otpExpiresAt: string | null;
  lockedUntil: string | null;
  lockReason: string | null;
  lastStage: string | null;
  lastError: string | null;
  lastWarning: string | null;
  submissionMode: 'auto' | 'manual' | null;
  attemptCount: number;
  lastAttemptAt: string | null;
  otpRequestsToday: number;
  otpDailyLimit: number;
  otpWrongCount: number;
  quotaResetAt: string | null;
  dailySendLimit?: number;
  dailySendCount?: number;
  dailySendDay?: string;
  submissionStats?: DriverSubmissionStats;
  trackingCode: string | null;
  sentAt: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  groupName?: string | null; 
}

export interface DriverStats {
  total: number;
  pending: number;
  queued: number;
  running: number;
  awaiting_otp: number;
  success: number;
  failed: number;
  locked: number;
  blocked: number;
  processing: number;
  problem: number;
  unsent: number;
}

export interface DriverFormValues extends Omit<BarnameData, 'truckId'> {
  nationalCode: string;
  password: string;
  truckId: number | string;
}

export interface QueueResult {
  driverId: string;
  name: string;
  ok: boolean;
  status: string;
  stage?: string | null;
  message: string;
  hint?: string | null;
  documentId?: string | null;
  at: string;
}

export interface QueueAlert {
  driverId: string;
  name: string;
  nationalCode: string;
  stage: string;
  message: string;
  at: string;
}

export interface QueueState {
  running: boolean;
  auto: boolean;
  stopRequested: boolean;
  gapSeconds: number;
  plannedTotal: number;
  itemsLeft: number;
  current: { driverId: string | null; name: string; startedAt: string } | null;
  startedAt: string | null;
  finishedAt: string | null;
  stats: {
    total: number;
    done: number;
    success: number;
    awaiting: number;
    failed: number;
    skipped: number;
  };
  results: QueueResult[];
  alerts: QueueAlert[];
  infraFailStreak: number;
  pausedUntil: string | null;
  groupId: string | null;
  groupName: string | null;
}


export interface DriverGroup {
  _id: string;
  name: string;
  memberCount: number;
  createdAt: string;
}

