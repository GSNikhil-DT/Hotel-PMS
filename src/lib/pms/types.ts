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
};

export type Guest = {
  id: string;
  fullName: string;
  phone?: string;
  email?: string;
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
  idType?: string;
  idNumber?: string;
  notes?: string;
};

export type Reservation = {
  id: string;
  guestId: string;
  roomId?: string;
  status: ReservationStatus;
  depositStatus: DepositStatus;
  source: string;
  commissionPercent: number;
  lastConfirmationSentAt?: string;
  checkInDate: string;
  checkOutDate: string;
  adults: number;
  children: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  updatedBy: string;
};

export type Folio = {
  id: string;
  reservationId: string;
  subtotal: number;
  taxTotal: number;
  total: number;
  amountPaid: number;
  balanceDue: number;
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
};

export type UpdateReservationInput = CreateReservationInput & {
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
  listArrivals(): ReservationRow[] | Promise<ReservationRow[]>;
  listInHouse(): ReservationRow[] | Promise<ReservationRow[]>;
  checkInReservation(reservationId: string): void | Promise<void>;
  checkOutReservation(reservationId: string): void | Promise<void>;
  listRooms(): Array<Room & { roomType: RoomType }> | Promise<Array<Room & { roomType: RoomType }>>;
  markRoomAsCleaned(roomId: string): void | Promise<void>;
  listFolios(): FolioRow[] | Promise<FolioRow[]>;
  collectPayment(folioId: string, amount: number, method: PaymentMethod): void | Promise<void>;
  listGuestProfiles(): GuestProfile[] | Promise<GuestProfile[]>;
  updateGuest(input: UpdateGuestInput): void | Promise<void>;
  flagGuest(guestId: string, flag: GuestFlag, value: boolean): void | Promise<void>;
};
