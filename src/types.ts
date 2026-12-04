export type ElectricMode = 'fixed' | 'tiered';
export type WaterMode = 'meter' | 'per_person' | 'fixed_room';
export type RoomStatus = 'vacant' | 'occupied' | 'maintenance';
export type DepositStatus = 'paid' | 'unpaid' | 'refunded';
export type ContractStatus = 'active' | 'ended';
export type ResidenceStatus = 'unregistered' | 'registered' | 'expiring' | 'expired';
export type PaymentStatus = 'unpaid' | 'partial' | 'paid';

export interface ElectricTier {
  label: string;
  limitKwh: number | null; // null = unlimited (highest tier)
  price: number;
}

export interface ElectricTierBreakdown {
  label: string;
  kwh: number;
  price: number;
  amount: number;
}

export interface ServiceFee {
  id: string;
  name: string;
  amount: number;
  unit: 'room' | 'person';
}

export interface InvoiceServiceItem {
  id: string;
  name: string;
  amount: number;
}

export interface LandlordInfo {
  fullName: string;
  dob: string;
  cccdNumber: string;
  cccdIssueDate: string;
  cccdIssuePlace: string;
  phone: string;
  address: string;
}

export interface BankInfo {
  bankId: string; // VietQR BIN or shortName e.g. 'MB', 'VCB', 'TCB'
  bankName: string;
  accountNo: string;
  accountName: string;
  transferTemplate: string; // e.g. 'TT {PHONG} T{THANG}/{NAM}'
}

export interface AppSettings {
  landlord: LandlordInfo;
  bank: BankInfo;
  electricTiers: ElectricTier[];
  electricVatPercent: number;
  contractTemplate: string;
  contractExpiryWarningDays: number;
  residenceExpiryWarningDays: number;
}

export interface SyncConfig {
  scriptUrl: string;
  pin: string;
  autoSync: boolean;
  lastSyncedAt: string | null;
}

export interface Property {
  id: string;
  name: string;
  address: string;
  defaultElectricMode: ElectricMode;
  defaultElectricPrice: number;
  defaultWaterMode: WaterMode;
  defaultWaterPrice: number;
  defaultServices: ServiceFee[];
  notes: string;
}

export interface Room {
  id: string;
  propertyId: string;
  roomCode: string;
  floor: string;
  baseRent: number;
  status: RoomStatus;
  electricMode: ElectricMode;
  electricPrice: number;
  waterMode: WaterMode;
  waterPrice: number;
  services: ServiceFee[];
  lastElectricIndex: number;
  lastWaterIndex: number;
  notes: string;
}

export interface Contract {
  id: string;
  roomId: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  monthlyRent: number;
  depositAmount: number;
  depositStatus: DepositStatus;
  paymentDay: number; // 1-31
  numOccupants: number;
  status: ContractStatus;
  customTerms: string;
  notes: string;
}

export interface Tenant {
  id: string;
  contractId: string;
  roomId: string;
  fullName: string;
  phone: string;
  dob: string; // YYYY-MM-DD
  gender: 'Nam' | 'Nữ' | 'Khác';
  cccdNumber: string;
  cccdIssueDate: string;
  cccdIssuePlace: string;
  permanentAddress: string;
  licensePlate: string;
  isRepresentative: boolean;
  cccdFrontUrl: string;
  cccdBackUrl: string;
  residenceStatus: ResidenceStatus;
  residenceStartDate: string;
  residenceExpiryDate: string;
  residenceNote: string;
}

export interface Invoice {
  id: string;
  month: string; // YYYY-MM
  roomId: string;
  contractId: string;
  roomRent: number;
  electricMode: ElectricMode;
  electricOld: number;
  electricNew: number;
  electricUnitPrice: number;
  electricBreakdown: ElectricTierBreakdown[];
  electricTotal: number;
  electricManualOverride: boolean;
  waterMode: WaterMode;
  waterOld: number;
  waterNew: number;
  waterUnitPrice: number;
  waterQuantity: number; // m3 or num people or 1
  waterTotal: number;
  waterManualOverride: boolean;
  services: InvoiceServiceItem[];
  extraAdjustment: number; // positive = surcharge/old debt, negative = discount
  extraAdjustmentNote: string;
  totalAmount: number;
  paidAmount: number;
  paymentStatus: PaymentStatus;
  paidDate: string;
  vietqrContent: string;
  notes: string;
  createdAt: string;
}

export interface AppData {
  settings: AppSettings;
  properties: Property[];
  rooms: Room[];
  contracts: Contract[];
  tenants: Tenant[];
  invoices: Invoice[];
}

export type TabKey = 'dashboard' | 'rooms' | 'billing' | 'contracts' | 'tenants' | 'settings';
