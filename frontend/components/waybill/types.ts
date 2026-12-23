'use client';

export type BotStatus =
  | 'pending' | 'queued' | 'running' | 'awaiting_otp' | 'verifying'
  | 'success' | 'failed' | 'locked' | 'blocked' | 'in_trip';

export type StatusFilter = 'all' | 'unsent' | 'processing' | 'problem' | BotStatus;
export type SortKey = 'newest' | 'oldest' | 'name' | 'nationalCode';

export interface Coordinate { lat: number; lng: number; }

export interface DriverLocation {
  address: string; cityName: string; cityId: number; postalCode: string; coordinates: Coordinate[];
}

export interface LoadItem {
  ID: string;
  ProductId: string;
  Wheight: string;
  PackTypeId: string;
  PackTypeName?: string;  // ← اضافه شد
  Description: string;
  BoxNum: string;
  Name: string;
}

export interface BarnameData {
  driverFirstName: string; driverLastName: string; driverMobile: string; driverNationalCode: string;
  senderFirstName: string; senderLastName: string; senderMobile: string; senderNationalCode: string;
  senderTelNumber: string; senderPostalCode: string;
  receiverFirstName: string; receiverLastName: string; receiverMobile: string; receiverNationalCode: string;
  receiverTelNumber: string; receiverPostalCode: string;
  source: DriverLocation; destination: DriverLocation;
  t1: string; t2: string; t3: string; t4: string; truckId: number;
  rent: string; preRent: string; postRent: string; value: string; loadList: LoadItem[];
  SendSMS?: boolean; IsCompanySender?: boolean; IsCompanyReceiver?: boolean;
}

export interface DriverSubmissionStats {
  total: number; success: number; failed: number; issued: number; awaiting: number;
  blocked: number; locked: number; auto: number; manual: number; successRate: number;
  lastAttemptAt: string | null; lastOk: boolean; lastMessage: string; otpUnfulfilled: number;otpWrong: number;
}

export const EMPTY_SUBMISSION_STATS: DriverSubmissionStats = {
  total: 0, success: 0, failed: 0, issued: 0, awaiting: 0, blocked: 0, locked: 0,
  auto: 0, manual: 0, successRate: 0, lastAttemptAt: null, lastOk: false, lastMessage: '', otpUnfulfilled: 0, otpWrong: 0
};

export interface Driver {
  _id: string; nationalCode: string; barnameData: BarnameData; botStatus: BotStatus;
  documentId: string | null; otpRequestedAt: string | null; otpExpiresAt: string | null;
  lockedUntil: string | null; lockReason: string | null;
  lastStage: string | null; lastError: string | null; lastWarning: string | null;
  submissionMode: 'auto' | 'manual' | null; attemptCount: number; lastAttemptAt: string | null;
  otpRequestsToday: number; otpDailyLimit: number; otpWrongCount: number; quotaResetAt: string | null;
  dailySendLimit?: number; dailySendCount?: number; dailySendDay?: string;
  submissionStats?: DriverSubmissionStats; trackingCode: string | null; sentAt: string | null;
  isActive: boolean; createdAt: string; updatedAt: string; groupName?: string | null;
  isOtpNeeded?: boolean | null; otpVerifiedAt?: string | null; otpSource?: 'auto' | 'manual' | null;
  otpAttempts?: number; otpAutoDocId?: string | null; otpDetectedCode?: string | null;
  otpDetectedAt?: string | null; otpSubmittedDocId?: string | null;
  otpRequestDay?: string; otpReqCount?: number; otpUnfulfilledToday?: number; otpWrongToday?: number;
  blockedAt?: string | null;manualOnly?: boolean;
  tripEndAt?: string | null;
  tripStartedAt?: string | null;
  tripDistanceKm?: number;
  tripDurationMinutes?: number;
  tripMode?: 'forward' | 'return' | null;
}

export interface DriverStats {
  total: number; pending: number; queued: number; running: number; awaiting_otp: number;
  verifying?: number; success: number; failed: number; locked: number; blocked: number;
  processing: number; problem: number; unsent: number;
}

export interface DriverFormValues {
  nationalCode: string;
  password: string;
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
  source: { address: string; cityName: string; cityId: number; postalCode: string; coordinates: Array<{lat: number; lng: number}> };
  destination: { address: string; cityName: string; cityId: number; postalCode: string; coordinates: Array<{lat: number; lng: number}> };
  t1: string;
  t2: string;
  t3: string;
  t4: string;
  // truckId حذف شد
  rent: string;
  preRent: string;
  postRent: string;
  value: string;
  loadList: LoadItem[];
  SendSMS: boolean;
  IsCompanySender: boolean;
  IsCompanyReceiver: boolean;
  shippingStartDate: string;  // تاریخ شروع حمل
  shippingStartTime: string;  // ساعت شروع حمل
}

export interface QueueResult {
  driverId: string; name: string; ok: boolean; status: string; stage?: string | null;
  message: string; hint?: string | null; documentId?: string | null; at: string;
}

export interface QueueAlert {
  driverId: string; name: string; nationalCode: string; stage: string; message: string; at: string;
}

export interface QueueState {
  running: boolean; auto: boolean; stopRequested: boolean;
  alwaysOn?: boolean;  // ← این خط را اضافه کنید
  gapSeconds: number;
  plannedTotal: number; itemsLeft: number;
  current: { driverId: string | null; name: string; startedAt: string } | null;
  startedAt: string | null; finishedAt: string | null;
  stats: { total: number; done: number; success: number; awaiting: number; failed: number; skipped: number };
  results: QueueResult[]; alerts: QueueAlert[]; infraFailStreak: number; pausedUntil: string | null;
  groupId: string | null; groupName: string | null;
}

export interface DriverGroup { _id: string; name: string; memberCount: number; createdAt: string; }

export interface OtpSettings {
  autoFetch: boolean;
  provider: 'url' | 'soap';
  pollSeconds: number;
  codeLength: number;
  preToleranceSeconds: number;
  dateMode: string;
  panelConfigured: boolean;
  panelLine: string;
  watcherRunning: boolean;
  tickCount: number;
  lastTickAt?: string | null;
  nextRunAt?: string | null;
}

export interface OtpInboxItem {
  _id: string;
  unicid: string;
  provider: 'url' | 'soap';
  from: string;
  fromKey: string;
  rawDate: string;
  receivedAt: string;
  text: string;
  code: string | null;
  attempted: boolean;
  attemptedAt: string | null;
  driverId: string | null;
  nationalCode: string | null;
  documentId: string | null;
  status: 'stored' | 'matched' | 'verified' | 'failed' | 'ignored';
  message: string;
}

export interface OtpDiagnose {
  success: boolean;
  now: string;
  settings: OtpSettings;
  driver: {
    botStatus: BotStatus; isActive: boolean; documentId: string | null; isOtpNeeded: boolean | null;
    otpRequestedAt: string | null; otpExpiresAt: string | null; otpDetectedCode: string | null;
    otpSubmittedDocId: string | null; otpAutoDocId: string | null; otpVerifiedAt: string | null;
    trackingCode: string | null; lastStage: string | null; lastError: string | null;
    lockReason: string | null; lockedUntil: string | null; driverMobile: string; normalizedMobile: string;
    counters: { req: number; unfulfilled: number; wrong: number; day: string };
  };
  session: {
    record: {
      status: string; documentId: string; otpSentAt: number | string;
      hasCookies: boolean; cookieCount: number; hasCsrf: boolean; error?: string | null;
    } | null;
    quota: Record<string, unknown> | null;
  };
  candidates: Array<{
    unicid: string; from: string; at: string; code: string | null;
    attempted: boolean; status: string; text: string;
  }>;
}