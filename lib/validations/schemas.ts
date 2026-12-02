import { z } from "zod";
import {
  buildWibTimestamp,
  MAX_BOOKING_MINUTES,
  MIN_BOOKING_MINUTES,
  OPERATING_END_HOUR,
  OPERATING_START_HOUR,
} from "@/lib/constants/schedule";

const nonEmptyTrimmed = (label: string, maxLen = 100) =>
  z
    .string()
    .transform((s) => s.trim())
    .pipe(
      z
        .string()
        .min(1, `${label} is required.`)
        .max(maxLen, `${label} must be at most ${maxLen} characters.`)
    );

export const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format.");

export const timeStringSchema = z
  .string()
  .regex(/^(0[8-9]|1[0-8]):(00|30)$/, "Time must be in 30-minute increments between 08:00 and 18:00.")
  .refine((val) => val <= "18:00", "Time must not exceed 18:00.");

function validateLocalWindow(date: string, startTime: string, endTime: string) {
  const [sh, sm] = startTime.split(":").map(Number);
  const [eh, em] = endTime.split(":").map(Number);
  const startMin = sh * 60 + sm;
  const endMin = eh * 60 + em;
  const diff = endMin - startMin;

  if (startMin < OPERATING_START_HOUR * 60 || endMin > OPERATING_END_HOUR * 60) {
    return "Reservations must be within operating hours (08:00–18:00 WIB).";
  }
  if (diff <= 0) {
    return "End time must be later than start time.";
  }
  if (diff < MIN_BOOKING_MINUTES) {
    return "Minimum booking duration is 30 minutes.";
  }
  if (diff > MAX_BOOKING_MINUTES) {
    return "Maximum booking duration is 4 hours.";
  }
  // Ensure date is valid calendar date
  const parsed = new Date(buildWibTimestamp(date, startTime));
  if (Number.isNaN(parsed.getTime())) {
    return "Invalid date or time value.";
  }
  return null;
}

export const roomSearchSchema = z
  .object({
    date: dateStringSchema,
    startTime: timeStringSchema,
    endTime: timeStringSchema,
    participants: z.coerce.number().int().min(1, "Participants must be at least 1."),
    buildingId: z.coerce.number().int().positive().optional(),
    typeId: z.coerce.number().int().positive().optional(),
    facilityIds: z.array(z.coerce.number().int().positive()).default([]),
  })
  .superRefine((val, ctx) => {
    const err = validateLocalWindow(val.date, val.startTime, val.endTime);
    if (err) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: err,
        path: ["endTime"],
      });
    }
  });

export const createBookingSchema = z
  .object({
    room_id: z.coerce.number().int().positive("Room selection is required."),
    date: dateStringSchema,
    start_time: timeStringSchema,
    end_time: timeStringSchema,
    participants: z.coerce.number().int().min(1, "Participant count must be at least 1."),
    purpose: nonEmptyTrimmed("Activity purpose", 1000),
  })
  .superRefine((val, ctx) => {
    const err = validateLocalWindow(val.date, val.start_time, val.end_time);
    if (err) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: err,
        path: ["end_time"],
      });
    }
  });

export const rejectBookingSchema = z.object({
  rejection_reason: nonEmptyTrimmed("Rejection reason", 500),
});

export const buildingSchema = z.object({
  name: nonEmptyTrimmed("Building name", 100),
  address: nonEmptyTrimmed("Building address", 500),
});

export const roomTypeSchema = z.object({
  type_name: nonEmptyTrimmed("Room type name", 100),
});

export const facilitySchema = z.object({
  facility_name: nonEmptyTrimmed("Facility name", 100),
});

export const roomFacilityInputSchema = z.object({
  facility_id: z.coerce.number().int().positive(),
  quantity: z.coerce.number().int().min(1, "Quantity must be greater than zero."),
});

export const createRoomSchema = z.object({
  building_id: z.coerce.number().int().positive("Building is required."),
  type_id: z.coerce.number().int().positive("Room type is required."),
  room_code: nonEmptyTrimmed("Room code", 30),
  name: nonEmptyTrimmed("Room name", 100),
  capacity: z.coerce.number().int().min(1, "Capacity must be greater than zero."),
  description: z
    .string()
    .max(1000)
    .optional()
    .nullable()
    .transform((v) => (v && v.trim() ? v.trim() : null)),
  status: z.enum(["active", "inactive"]).default("active"),
  facilities: z.array(roomFacilityInputSchema).optional().default([]),
});

export const updateRoomSchema = z.object({
  building_id: z.coerce.number().int().positive().optional(),
  type_id: z.coerce.number().int().positive().optional(),
  room_code: nonEmptyTrimmed("Room code", 30).optional(),
  name: nonEmptyTrimmed("Room name", 100).optional(),
  capacity: z.coerce.number().int().min(1).optional(),
  description: z
    .string()
    .max(1000)
    .optional()
    .nullable()
    .transform((v) => (v === undefined ? undefined : v && v.trim() ? v.trim() : null)),
  status: z.enum(["active", "inactive"]).optional(),
  facilities: z.array(roomFacilityInputSchema).optional(),
});

export const updateProfileSchema = z.object({
  name: nonEmptyTrimmed("Name", 100),
});
