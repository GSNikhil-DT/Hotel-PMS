export type ModuleKey =
  | "dashboard"
  | "reservations"
  | "front-desk"
  | "rooms"
  | "housekeeping"
  | "billing"
  | "guests"
  | "reports"
  | "staff"
  | "settings";

export type RoomStatus = "available" | "occupied" | "dirty" | "out_of_service" | "out_of_order";
export type ReservationStatus =
  | "confirmed"
  | "checked_in"
  | "checked_out"
  | "cancelled"
  | "no_show";
export type PaymentMethod = "cash" | "card" | "upi" | "bank_transfer";
export type DepositStatus = "pending" | "paid";

export type RoomType = {
  id: string;
  name: string;
  baseRate: number;
  maxOccupancy: number;
};

export type Room = {
  id: string;
  roomNumber: string;
  roomTypeId: string;
  floorLabel?: string;
  status: RoomStatus;
  isActive: boolean;
  outOfServiceReason?: string;
  bedType?: string;
  isSmoking: boolean;
};

export type Guest = {
  id: string;
  fullName: string;
  phone?: string;
  email?: string;
  nationality?: string;
  idType?: string;
  idNumber?: string;
  isVip: boolean;
  isBlacklisted: boolean;
  notes?: string;
};

export type GuestFlag = "vip" | "blacklisted";

export type GuestReservationSummary = {
  id: string;
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  status: ReservationStatus;
  source: string;
  depositStatus: DepositStatus;
  amountPaid: number;
  balanceDue: number;
};

export type GuestProfile = {
  guest: Guest;
  visitCount: number;
  totalNights: number;
  totalSpent: number;
  firstStay?: string;
  lastStay?: string;
  currentStatus: "in_house" | "upcoming" | "past" | null;
  reservations: GuestReservationSummary[];
};

export type UpdateGuestInput = {
  guestId: string;
  fullName: string;
  phone?: string;
  email?: string;
  nationality?: string;
  idType?: string;
  idNumber?: string;
  notes?: string;
};

export type AccompanyingGuest = {
  id: string;
  fullName: string;
  idType?: string;
  idNumber?: string;
};

export type Reservation = {
  id: string;
  guestId: string;
  roomTypeId?: string;
  roomId?: string;
  status: ReservationStatus;
  depositStatus: DepositStatus;
  source: string;
  commissionPercent: number;
  rateOverride?: number;
  lastConfirmationSentAt?: string;
  checkInDate: string;
  checkOutDate: string;
  adults: number;
  children: number;
  keyCardsIssued: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  updatedBy: string;
};

export type CheckInInput = {
  reservationId: string;
  roomId: string;
  keyCardsIssued: number;
  primaryIdType?: string;
  primaryIdNumber?: string;
  accompanyingGuests: Array<{ fullName: string; idType?: string; idNumber?: string }>;
};

export type FolioCharge = {
  id: string;
  folioId: string;
  description: string;
  amount: number;
  createdAt: string;
};

export type Folio = {
  id: string;
  reservationId: string;
  subtotal: number;
  taxTotal: number;
  chargesTotal: number;
  total: number;
  amountPaid: number;
  balanceDue: number;
  creditNote?: string;
};

export type Payment = {
  id: string;
  folioId: string;
  method: PaymentMethod;
  amount: number;
  reference?: string;
  createdAt: string;
};

export type ReservationRow = {
  reservation: Reservation;
  guest: Guest;
  room?: Room;
  roomType?: RoomType;
  folio?: Folio;
  charges?: FolioCharge[];
};

export type ReservationAuditEvent = {
  id: string;
  reservationId: string;
  actor: string;
  action: string;
  summary: string;
  createdAt: string;
};

export type FolioRow = {
  folio: Folio;
  reservation: Reservation;
  guest: Guest;
  payments: Payment[];
  charges: FolioCharge[];
};

export type ReceiptData = {
  payment: Payment;
  folio: Folio;
  reservation: Reservation;
  guest: Guest;
};

export type DashboardSnapshot = {
  occupancyPercent: number;
  checkInsToday: number;
  checkOutsToday: number;
  pendingDues: number;
  roomStatusSummary: Array<{ label: string; value: number }>;
  alerts: string[];
};

export type CreateReservationInput = {
  guestName: string;
  phone?: string;
  status: Extract<ReservationStatus, "confirmed">;
  depositStatus: DepositStatus;
  source: string;
  createdBy?: string;
  checkInDate: string;
  checkOutDate: string;
  adults: number;
  children: number;
  notes?: string;
  roomTypeId?: string;
  rateOverride?: number;
};

export type UpdateReservationInput = Omit<CreateReservationInput, "status"> & {
  reservationId: string;
};

export type PmsRepository = {
  getDashboardSnapshot(): DashboardSnapshot | Promise<DashboardSnapshot>;
  listReservations(): ReservationRow[] | Promise<ReservationRow[]>;
  createReservation(input: CreateReservationInput): Reservation | Promise<Reservation>;
  updateReservation(input: UpdateReservationInput): Reservation | Promise<Reservation>;
  cancelReservation(reservationId: string): void | Promise<void>;
  reinstateReservation(reservationId: string): void | Promise<void>;
  markReservationNoShow(reservationId: string): void | Promise<void>;
  markDepositPaid(reservationId: string): void | Promise<void>;
  bulkMarkNoShow(reservationIds: string[], actor?: string): number | Promise<number>;
  sendReservationConfirmations(reservationIds: string[], actor?: string): number | Promise<number>;
  listReservationAuditEvents(reservationId: string): ReservationAuditEvent[] | Promise<ReservationAuditEvent[]>;
  batchListReservationAuditEvents(reservationIds: string[]): Record<string, ReservationAuditEvent[]> | Promise<Record<string, ReservationAuditEvent[]>>;
  listArrivals(): ReservationRow[] | Promise<ReservationRow[]>;
  listInHouse(): ReservationRow[] | Promise<ReservationRow[]>;
  checkInReservation(input: CheckInInput): void | Promise<void>;
  listAvailableRooms(roomTypeId?: string): Promise<Array<Room & { roomType: RoomType }>>;
  checkOutReservation(reservationId: string): void | Promise<void>;
  listRooms(): Array<Room & { roomType: RoomType }> | Promise<Array<Room & { roomType: RoomType }>>;
  markRoomAsCleaned(roomId: string): void | Promise<void>;
  listFolios(): FolioRow[] | Promise<FolioRow[]>;
  getInvoiceData(folioId: string): FolioRow | null | Promise<FolioRow | null>;
  getReceiptData(paymentId: string): ReceiptData | null | Promise<ReceiptData | null>;
  collectPayment(folioId: string, amount: number, method: PaymentMethod, reference?: string): void | Promise<void>;
  addFolioCharge(folioId: string, description: string, amount: number): void | Promise<void>;
  checkOutOnCredit(reservationId: string, creditNote: string): void | Promise<void>;
  listGuestProfiles(): GuestProfile[] | Promise<GuestProfile[]>;
  updateGuest(input: UpdateGuestInput): void | Promise<void>;
  flagGuest(guestId: string, flag: GuestFlag, value: boolean): void | Promise<void>;
  mergeGuests(targetGuestId: string, sourceGuestId: string): void | Promise<void>;
  listRoomTypes(): RoomType[] | Promise<RoomType[]>;
  createRoomType(input: { name: string; baseRate: number; maxOccupancy: number }): RoomType | Promise<RoomType>;
  updateRoomType(input: { roomTypeId: string; name: string; baseRate: number; maxOccupancy: number }): void | Promise<void>;
  deleteRoomType(roomTypeId: string): void | Promise<void>;
  createRoom(input: { roomNumber: string; roomTypeId: string; floorLabel?: string; bedType?: string; isSmoking?: boolean }): Room | Promise<Room>;
  updateRoom(input: { roomId: string; roomNumber: string; roomTypeId: string; floorLabel?: string; bedType?: string; isSmoking?: boolean }): void | Promise<void>;
  setRoomStatus(roomId: string, status: RoomStatus): void | Promise<void>;
  toggleRoomActive(roomId: string, isActive: boolean, reason?: string): void | Promise<void>;
};
