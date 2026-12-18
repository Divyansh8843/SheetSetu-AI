export type RequestStatus =
  | 'SUBMITTED'
  | 'MATCHED'
  | 'APPROVED'
  | 'ASSIGNED'
  | 'IN_TRANSIT'
  | 'COMPLETED'
  | 'CANCELLED';

export type ItemType = 'blankets' | 'jackets' | 'sweaters' | 'winter_kits';

export type UrgencyLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type UserRole = 'requester' | 'ngo' | 'volunteer' | 'admin';

export type Language = 'en' | 'hi';

export interface StockEntry {
  available: number;
  reserved: number;
  distributed: number;
  capacity: number;
}

export interface NgoOrganisation {
  id: string;
  name: string;
  area: string;
  distanceKm: number;
  isDemoData: true;
  inventory: Record<ItemType, StockEntry>;
}

export interface TimelineEvent {
  status: RequestStatus;
  timestamp: string;
  note: string;
}

export interface ReliefRequest {
  id: string;
  requesterName: string;
  rawInput?: string;
  item: ItemType;
  quantity: number;
  reservedQuantity: number;
  location: string;
  urgency: UrgencyLevel;
  status: RequestStatus;
  suggestedNgoId: string;
  declinedNgoIds?: string[];
  declineReason?: string;
  aiReason: string;
  distanceKm: number;
  volunteerName?: string;
  createdAt: string;
  updatedAt: string;
  timeline: TimelineEvent[];
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'warning' | 'error' | 'info';
  title: string;
  description?: string;
}

export interface ExtractedDraft {
  item?: ItemType;
  quantity?: number;
  location?: string;
  urgency?: UrgencyLevel;
}

export interface CreateRequestInput {
  requesterName: string;
  rawInput?: string;
  item: ItemType;
  quantity: number;
  location: string;
  urgency: UrgencyLevel;
}

export interface MatchSuggestion {
  requestId: string;
  suggestedNgo: NgoOrganisation | null;
  reason: string;
  hasShortage: boolean;
  available: number;
  excludedNgoIds: string[];
}
