export type UserRole = "user" | "admin";
export type RoomStatus = "active" | "inactive";
export type BookingStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "cancelled"
  | "completed";

export interface UserProfile {
  user_id: string;
  email: string;
  name: string;
  role: UserRole;
  created_at: string;
}

export interface Building {
  building_id: number;
  name: string;
  address: string;
  room_count?: number;
}

export interface RoomType {
  type_id: number;
  type_name: string;
  room_count?: number;
}

export interface Facility {
  facility_id: number;
  facility_name: string;
  room_count?: number;
}

export interface RoomFacilityItem {
  facility_id: number;
  facility_name: string;
  quantity: number;
}

export interface RoomCatalogItem {
  room_id: number;
  room_code: string;
  name: string;
  capacity: number;
  description: string | null;
  status: RoomStatus;
  created_at: string;
  updated_at: string;
  building_id: number;
  building_name: string;
  building_address: string;
  type_id: number;
  type_name: string;
  facilities: RoomFacilityItem[];
}

export interface AvailableRoomItem {
  room_id: number;
  room_code: string;
  name: string;
  capacity: number;
  unused_capacity: number;
  description: string | null;
  building_id: number;
  building_name: string;
  type_id: number;
  type_name: string;
  facilities: RoomFacilityItem[];
}

export interface BookingDetail {
  booking_id: number;
  user_id: string;
  user_name: string;
  room_id: number;
  room_code: string;
  room_name: string;
  room_capacity: number;
  room_status: RoomStatus;
  building_id: number;
  building_name: string;
  type_id: number;
  type_name: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  participants: number;
  purpose: string;
  status: BookingStatus;
  is_expired: boolean;
  reviewed_by: string | null;
  reviewer_name: string | null;
  reviewed_at: string | null;
  rejection_reason: string | null;
  cancelled_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

/** Public-safe timeline block — never exposes private purpose or user identity for other users */
export interface PublicTimelineBlock {
  booking_id: number;
  room_id: number;
  start_time: string;
  end_time: string;
  status: "approved" | "completed";
  is_own_booking: boolean;
}

export interface DailyScheduleResponse {
  date: string;
  operating_hours: {
    start: string;
    end: string;
    timezone: string;
  };
  rooms: RoomCatalogItem[];
  blocks: PublicTimelineBlock[];
}

export interface OverviewMetrics {
  active_rooms: number;
  total_rooms: number;
  is_within_operating_hours: boolean;
  available_now: number | null;
  occupied_now: number | null;
  pending_requests: number;
  upcoming_approved: number;
  personal_stats?: {
    total: number;
    pending: number;
    approved: number;
    completed: number;
  };
}

export interface MonthlyBookingTrend {
  month: string;
  total: number;
  approved: number;
  completed: number;
  pending: number;
  rejected: number;
  cancelled: number;
}

export interface RoomPopularityItem {
  room_id: number;
  room_code: string;
  room_name: string;
  building_name: string;
  completed_bookings: number;
  total_bookings: number;
}

export interface RoomUtilizationItem {
  room_id: number;
  room_code: string;
  room_name: string;
  building_name: string;
  type_name: string;
  capacity: number;
  reserved_hours: number;
  operational_hours: number;
  utilization_percent: number;
  booking_count: number;
}

export interface ApiSuccessResponse<T> {
  data: T;
  error: null;
}

export interface ApiErrorResponse {
  data: null;
  error: {
    code: string;
    message: string;
  };
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;
