/**
 * SpaceSync v2.0 — Database Integrity, Business Rules & Concurrency Test Suite
 * Tests PRD Section 30 scenarios directly against PostgreSQL using real transactions
 * and multiple concurrent database sessions.
 *
 * Usage: TEST_DATABASE_URL=postgresql://... npx tsx tests/db-integration.test.ts
 */

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Client, Pool } from "pg";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (!TEST_DATABASE_URL) {
  console.error("ERROR: TEST_DATABASE_URL environment variable is required.");
  process.exit(1);
}
if (/supabase\.(co|com)|pooler\.supabase\.com/i.test(new URL(TEST_DATABASE_URL).hostname)) {
  console.error("ERROR: Database integration tests must use an isolated local test database, not Supabase.");
  process.exit(1);
}

const pool = new Pool({ connectionString: TEST_DATABASE_URL });

const ADMIN_ID = randomUUID();
const USER_1_ID = randomUUID();
const USER_2_ID = randomUUID();
const TEST_BUILDING = `Integration Building ${randomUUID().slice(0, 8)}`;
const TEST_TYPE = `Integration Room Type ${randomUUID().slice(0, 8)}`;
const TEST_FACILITIES = [`Integration Projector ${randomUUID().slice(0, 8)}`, `Integration Computer ${randomUUID().slice(0, 8)}`];
const TEST_ROOM_CODES = ["A-101", "A-102", "A-201", "A-301", "B-101", "B-102", "B-201", "B-202", "C-101", "C-201", "C-202", "C-304"];
let testBuildingId = 0;
let testTypeId = 0;
let testFacilityIds: number[] = [];

let passed = 0;
let failed = 0;

async function test(id: string, name: string, fn: () => Promise<void>) {
  try {
    await fn();
    passed++;
    console.log(`  PASS  [${id}] ${name}`);
  } catch (err) {
    failed++;
    console.error(`  FAIL  [${id}] ${name}`);
    console.error("       ", err instanceof Error ? err.message : err);
  }
}

async function prepareTestFixtures() {
  const counts = await pool.query(`
    SELECT
      (SELECT COUNT(*)::int FROM public.users) AS users,
      (SELECT COUNT(*)::int FROM public.buildings) AS buildings,
      (SELECT COUNT(*)::int FROM public.room_types) AS room_types,
      (SELECT COUNT(*)::int FROM public.rooms) AS rooms,
      (SELECT COUNT(*)::int FROM public.facilities) AS facilities,
      (SELECT COUNT(*)::int FROM public.bookings) AS bookings
  `);
  const existing = Object.values(counts.rows[0]).some((count) => Number(count) > 0);
  if (existing) {
    throw new Error("Database integration tests require an empty, isolated database.");
  }

  for (const [id, name, email] of [
    [ADMIN_ID, "Integration Admin", `admin-${ADMIN_ID}@example.invalid`],
    [USER_1_ID, "Integration User One", `user1-${USER_1_ID}@example.invalid`],
    [USER_2_ID, "Integration User Two", `user2-${USER_2_ID}@example.invalid`],
  ]) {
    await pool.query(
      `INSERT INTO auth.users (id, email, raw_user_meta_data)
       VALUES ($1, $3, jsonb_build_object('name', $2))`,
      [id, name, email]
    );
  }
  await pool.query(`UPDATE public.users SET role = 'admin' WHERE user_id = $1`, [ADMIN_ID]);

  testBuildingId = Number((await pool.query(
    `INSERT INTO public.buildings (name, address) VALUES ($1, 'Integration test address') RETURNING building_id`,
    [TEST_BUILDING]
  )).rows[0].building_id);
  testTypeId = Number((await pool.query(
    `INSERT INTO public.room_types (type_name) VALUES ($1) RETURNING type_id`,
    [TEST_TYPE]
  )).rows[0].type_id);
  for (const facilityName of TEST_FACILITIES) {
    const result = await pool.query(
      `INSERT INTO public.facilities (facility_name) VALUES ($1) RETURNING facility_id`,
      [facilityName]
    );
    testFacilityIds.push(Number(result.rows[0].facility_id));
  }

  const capacities = [8, 16, 30, 60, 10, 20, 80, 12, 25, 15, 12, 18];
  const roomIds = new Map<string, number>();
  for (let index = 0; index < TEST_ROOM_CODES.length; index += 1) {
    const code = TEST_ROOM_CODES[index];
    const result = await pool.query(
      `INSERT INTO public.rooms (building_id, type_id, room_code, name, capacity, status)
       VALUES ($1, $2, $3, $3, $4, $5) RETURNING room_id`,
      [testBuildingId, testTypeId, code, capacities[index], code === "C-304" ? "inactive" : "active"]
    );
    roomIds.set(code, Number(result.rows[0].room_id));
  }

  const links: [string, number][] = [
    ["A-101", 0], ["A-102", 0], ["A-201", 0], ["A-201", 1],
    ["C-101", 0], ["C-101", 1], ["B-101", 0], ["B-201", 0],
  ];
  for (const [roomCode, facilityIndex] of links) {
    await pool.query(
      `INSERT INTO public.room_facilities (room_id, facility_id, quantity) VALUES ($1, $2, 1)`,
      [roomIds.get(roomCode), testFacilityIds[facilityIndex]]
    );
  }

  await pool.query(
    `INSERT INTO public.bookings (user_id, room_id, start_time, end_time, participants, purpose, status)
     VALUES ($1, $2, $3, $4, 4, 'Expired integration test request', 'pending')`,
    [USER_1_ID, roomIds.get("A-101"), wibTs(-2, "09:00"), wibTs(-2, "10:00")]
  );
}

async function cleanupTestFixtures() {
  await pool.query(`DELETE FROM public.bookings WHERE user_id = ANY($1::uuid[])`, [[ADMIN_ID, USER_1_ID, USER_2_ID]]);
  await pool.query(`DELETE FROM auth.users WHERE id = ANY($1::uuid[])`, [[ADMIN_ID, USER_1_ID, USER_2_ID]]);
  await pool.query(`DELETE FROM public.rooms WHERE room_code = ANY($1::text[])`, [TEST_ROOM_CODES]);
  await pool.query(`DELETE FROM public.buildings WHERE building_id = $1`, [testBuildingId]);
  await pool.query(`DELETE FROM public.room_types WHERE type_id = $1`, [testTypeId]);
  await pool.query(`DELETE FROM public.facilities WHERE facility_id = ANY($1::bigint[])`, [testFacilityIds]);
}

/** Returns YYYY-MM-DD in Asia/Jakarta offset by daysFromToday */
function wibDate(daysFromToday: number): string {
  const now = new Date();
  const wibMs = now.getTime() + 7 * 60 * 60 * 1000 + daysFromToday * 86400 * 1000;
  return new Date(wibMs).toISOString().slice(0, 10);
}

function wibTs(daysFromToday: number, hhmm: string): string {
  return `${wibDate(daysFromToday)}T${hhmm}:00+07:00`;
}

async function run() {
  console.log("\n=== SpaceSync Database Integration & Concurrency Tests ===\n");

  await prepareTestFixtures();

  // 1. Schema Verification
  await test("SCHEMA-01", "Exactly 8 application tables exist in public schema", async () => {
    const res = await pool.query(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
      ORDER BY table_name
    `);
    const names = res.rows.map((r) => r.table_name);
    assert.deepEqual(names, [
      "bookings",
      "buildings",
      "facilities",
      "room_facilities",
      "room_types",
      "rooms",
      "user_presence",
      "users",
    ]);
  });

  console.log("  INFO  Created disposable fixtures in the isolated test database.");

  // Fetch helper IDs
  const roomRes = await pool.query(
    `SELECT room_id, room_code, capacity, status FROM rooms ORDER BY room_code`
  );
  const roomsByCode = new Map(roomRes.rows.map((r) => [r.room_code, r]));
  const a101 = roomsByCode.get("A-101")!;
  const a102 = roomsByCode.get("A-102")!;
  const c304 = roomsByCode.get("C-304")!; // inactive

  const projectorId = testFacilityIds[0];
  const computerId = testFacilityIds[1];

  // 2. Smart Room Finder (TC-05 .. TC-09)
  await test("TC-05", "Valid room search returns matching rooms sorted by unused_capacity ASC, room_id ASC", async () => {
    const res = await pool.query(
      `SELECT * FROM find_available_rooms($1, $2, $3, $4::bigint[], NULL, NULL)`,
      [10, wibTs(20, "09:00"), wibTs(20, "11:00"), [projectorId]]
    );
    assert.ok(res.rows.length > 0);
    for (let i = 1; i < res.rows.length; i++) {
      const prev = res.rows[i - 1];
      const curr = res.rows[i];
      assert.ok(
        prev.unused_capacity < curr.unused_capacity ||
          (prev.unused_capacity === curr.unused_capacity && Number(prev.room_id) < Number(curr.room_id))
      );
    }
  });

  await test("TC-06", "Missing required facility excludes room (relational division)", async () => {
    const res = await pool.query(
      `SELECT room_code FROM find_available_rooms($1, $2, $3, $4::bigint[], NULL, NULL)`,
      [5, wibTs(20, "09:00"), wibTs(20, "11:00"), [computerId, projectorId]]
    );
    const codes = res.rows.map((r) => r.room_code);
    assert.ok(codes.includes("A-201"));
    assert.ok(codes.includes("C-101"));
    assert.ok(!codes.includes("A-101"));
  });

  await test("TC-07", "Empty facility filter applies no facility restriction", async () => {
    const res = await pool.query(
      `SELECT room_code FROM find_available_rooms($1, $2, $3, $4::bigint[], NULL, NULL)`,
      [5, wibTs(20, "09:00"), wibTs(20, "11:00"), []]
    );
    assert.equal(res.rows.length, 11); // all 11 active rooms
  });

  await test("TC-08", "Insufficient capacity excludes smaller rooms", async () => {
    const res = await pool.query(
      `SELECT capacity FROM find_available_rooms($1, $2, $3, $4::bigint[], NULL, NULL)`,
      [50, wibTs(20, "09:00"), wibTs(20, "11:00"), []]
    );
    assert.ok(res.rows.length > 0);
    assert.ok(res.rows.every((r) => r.capacity >= 50));
  });

  await test("TC-09", "Inactive room is excluded from search and cannot be booked", async () => {
    const search = await pool.query(
      `SELECT room_code FROM find_available_rooms($1, $2, $3, $4::bigint[], NULL, NULL)`,
      [1, wibTs(20, "09:00"), wibTs(20, "11:00"), []]
    );
    assert.ok(!search.rows.some((r) => r.room_code === "C-304"));
    await assert.rejects(
      pool.query(`SELECT * FROM create_booking($1, $2, $3, $4, $5, $6)`, [
        USER_1_ID,
        c304.room_id,
        wibTs(20, "09:00"),
        wibTs(20, "10:00"),
        4,
        "Attempt inactive booking",
      ]),
      /ROOM_INACTIVE/
    );
  });

  // 3. Booking Submission Validation (TC-10 .. TC-15)
  let createdBookingId = 0;
  await test("TC-10", "Valid booking request creates pending booking", async () => {
    const res = await pool.query(`SELECT * FROM create_booking($1, $2, $3, $4, $5, $6)`, [
      USER_1_ID,
      a101.room_id,
      wibTs(15, "09:00"),
      wibTs(15, "11:00"),
      6,
      "Valid Test Booking",
    ]);
    assert.equal(res.rows[0].status, "pending");
    createdBookingId = Number(res.rows[0].booking_id);
  });

  await test("TC-11", "End time before start time is rejected", async () => {
    await assert.rejects(
      pool.query(`SELECT * FROM create_booking($1, $2, $3, $4, $5, $6)`, [
        USER_1_ID,
        a101.room_id,
        wibTs(15, "11:00"),
        wibTs(15, "09:00"),
        4,
        "Invalid range",
      ]),
      /INVALID_TIME_RANGE/
    );
  });

  await test("TC-12", "Start time in the past is rejected", async () => {
    await assert.rejects(
      pool.query(`SELECT * FROM create_booking($1, $2, $3, $4, $5, $6)`, [
        USER_1_ID,
        a101.room_id,
        wibTs(-2, "09:00"),
        wibTs(-2, "10:00"),
        4,
        "Past booking",
      ]),
      /PAST_START_TIME/
    );
  });

  await test("TC-13", "Outside operational hours (08:00-18:00 WIB) is rejected", async () => {
    await assert.rejects(
      pool.query(`SELECT * FROM create_booking($1, $2, $3, $4, $5, $6)`, [
        USER_1_ID,
        a101.room_id,
        wibTs(15, "17:00"),
        wibTs(15, "19:00"),
        4,
        "After hours",
      ]),
      /OUTSIDE_OPERATING_HOURS/
    );
  });

  await test("TC-14", "Invalid time increment (non-30-minute) is rejected", async () => {
    await assert.rejects(
      pool.query(`SELECT * FROM create_booking($1, $2, $3, $4, $5, $6)`, [
        USER_1_ID,
        a101.room_id,
        wibTs(15, "09:15"),
        wibTs(15, "10:15"),
        4,
        "Bad increment",
      ]),
      /INVALID_TIME_INCREMENT/
    );
  });

  await test("TC-15", "Duration exceeding 4 hours is rejected", async () => {
    await assert.rejects(
      pool.query(`SELECT * FROM create_booking($1, $2, $3, $4, $5, $6)`, [
        USER_1_ID,
        a101.room_id,
        wibTs(15, "09:00"),
        wibTs(15, "14:00"),
        4,
        "Too long",
      ]),
      /INVALID_DURATION/
    );
  });

  // 4. Approval, Adjacent & Conflict Prevention (TC-16 .. TC-19)
  await test("TC-03", "Regular user cannot approve booking (FORBIDDEN)", async () => {
    await assert.rejects(
      pool.query(`SELECT * FROM approve_booking($1, $2)`, [createdBookingId, USER_1_ID]),
      /FORBIDDEN/
    );
  });

  await test("TC-16", "Valid administrator approval succeeds and records reviewer", async () => {
    const res = await pool.query(`SELECT * FROM approve_booking($1, $2)`, [
      createdBookingId,
      ADMIN_ID,
    ]);
    assert.equal(res.rows[0].status, "approved");
    assert.equal(res.rows[0].reviewed_by, ADMIN_ID);
    assert.ok(res.rows[0].reviewed_at !== null);
  });

  await test("TC-17", "Overlapping booking approval is rejected with conflict", async () => {
    // Insert a pending booking manually (as if submitted before TC-16 was approved)
    const pendingRes = await pool.query(
      `INSERT INTO bookings (user_id, room_id, start_time, end_time, participants, purpose, status)
       VALUES ($1, $2, $3, $4, 4, 'Competing overlap', 'pending') RETURNING booking_id`,
      [USER_2_ID, a101.room_id, wibTs(15, "10:00"), wibTs(15, "12:00")]
    );
    const conflictId = Number(pendingRes.rows[0].booking_id);
    await assert.rejects(
      pool.query(`SELECT * FROM approve_booking($1, $2)`, [conflictId, ADMIN_ID]),
      /BOOKING_CONFLICT/
    );
    // Verify it remained pending
    const check = await pool.query(`SELECT status FROM bookings WHERE booking_id = $1`, [conflictId]);
    assert.equal(check.rows[0].status, "pending");
  });

  await test("TC-18", "Adjacent reservation [11:00, 12:00) after [09:00, 11:00) is allowed", async () => {
    const req = await pool.query(`SELECT * FROM create_booking($1, $2, $3, $4, $5, $6)`, [
      USER_2_ID,
      a101.room_id,
      wibTs(15, "11:00"),
      wibTs(15, "12:00"),
      5,
      "Adjacent slot booking",
    ]);
    const app = await pool.query(`SELECT * FROM approve_booking($1, $2)`, [
      req.rows[0].booking_id,
      ADMIN_ID,
    ]);
    assert.equal(app.rows[0].status, "approved");
  });

  await test("TC-19", "Concurrent approvals from 2 separate sessions: exactly 1 succeeds, 1 conflicts", async () => {
    // Create two competing pending bookings on A-102 on day +16
    const b1 = await pool.query(
      `INSERT INTO bookings (user_id, room_id, start_time, end_time, participants, purpose, status)
       VALUES ($1, $2, $3, $4, 8, 'Concurrent A', 'pending') RETURNING booking_id`,
      [USER_1_ID, a102.room_id, wibTs(16, "13:00"), wibTs(16, "15:00")]
    );
    const b2 = await pool.query(
      `INSERT INTO bookings (user_id, room_id, start_time, end_time, participants, purpose, status)
       VALUES ($1, $2, $3, $4, 10, 'Concurrent B', 'pending') RETURNING booking_id`,
      [USER_2_ID, a102.room_id, wibTs(16, "14:00"), wibTs(16, "16:00")]
    );
    const id1 = Number(b1.rows[0].booking_id);
    const id2 = Number(b2.rows[0].booking_id);

    const c1 = new Client({ connectionString: TEST_DATABASE_URL });
    const c2 = new Client({ connectionString: TEST_DATABASE_URL });
    await Promise.all([c1.connect(), c2.connect()]);

    try {
      const results = await Promise.allSettled([
        c1.query(`SELECT * FROM approve_booking($1, $2)`, [id1, ADMIN_ID]),
        c2.query(`SELECT * FROM approve_booking($1, $2)`, [id2, ADMIN_ID]),
      ]);

      const fulfilled = results.filter((r) => r.status === "fulfilled");
      const rejected = results.filter((r) => r.status === "rejected");
      assert.equal(fulfilled.length, 1, "Expected exactly 1 concurrent approval to succeed");
      assert.equal(rejected.length, 1, "Expected exactly 1 concurrent approval to fail");

      const statuses = await pool.query(
        `SELECT status FROM bookings WHERE booking_id IN ($1, $2) ORDER BY status`,
        [id1, id2]
      );
      assert.deepEqual(
        statuses.rows.map((r) => r.status),
        ["approved", "pending"]
      );
    } finally {
      await Promise.all([c1.end(), c2.end()]);
    }
  });

  // 5. Cancellation, Rejection, Completion, Expiration (TC-20..TC-26, TC-38)
  await test("TC-20 & TC-22", "Valid cancellation before start time & rebooking cancelled interval allowed", async () => {
    const cancelRes = await pool.query(`SELECT * FROM cancel_booking($1, $2)`, [
      createdBookingId,
      USER_1_ID,
    ]);
    assert.equal(cancelRes.rows[0].status, "cancelled");
    assert.ok(cancelRes.rows[0].cancelled_at !== null);

    // Rebook the exact same interval
    const rebook = await pool.query(`SELECT * FROM create_booking($1, $2, $3, $4, $5, $6)`, [
      USER_2_ID,
      a101.room_id,
      wibTs(15, "09:00"),
      wibTs(15, "11:00"),
      5,
      "Rebooked after cancellation",
    ]);
    const approved = await pool.query(`SELECT * FROM approve_booking($1, $2)`, [
      rebook.rows[0].booking_id,
      ADMIN_ID,
    ]);
    assert.equal(approved.rows[0].status, "approved");
  });

  await test("TC-21", "Cancel after start time is rejected", async () => {
    const pastApproved = await pool.query(
      `INSERT INTO bookings (user_id, room_id, start_time, end_time, participants, purpose, status, reviewed_by, reviewed_at)
       VALUES ($1, $2, $3, $4, 4, 'Past approved for cancel/complete test', 'approved', $5, NOW() - INTERVAL '3 days')
       RETURNING booking_id`,
      [USER_1_ID, a102.room_id, wibTs(-3, "08:00"), wibTs(-3, "09:00"), ADMIN_ID]
    );
    const pastId = Number(pastApproved.rows[0].booking_id);
    await assert.rejects(
      pool.query(`SELECT * FROM cancel_booking($1, $2)`, [pastId, USER_1_ID]),
      /CANCELLATION_WINDOW_PASSED/
    );

    // Also test TC-25: Complete after end time succeeds
    const comp = await pool.query(`SELECT * FROM complete_booking($1, $2)`, [pastId, ADMIN_ID]);
    assert.equal(comp.rows[0].status, "completed");
    assert.ok(comp.rows[0].completed_at !== null);
  });

  await test("TC-24", "Complete before end time is rejected", async () => {
    const futureApproved = await pool.query(
      `SELECT booking_id FROM bookings WHERE status = 'approved' AND end_time > NOW() LIMIT 1`
    );
    await assert.rejects(
      pool.query(`SELECT * FROM complete_booking($1, $2)`, [
        futureApproved.rows[0].booking_id,
        ADMIN_ID,
      ]),
      /COMPLETION_TOO_EARLY/
    );
  });

  await test("TC-26 & TC-23", "Reject without reason fails; approving a rejected booking fails", async () => {
    const req = await pool.query(`SELECT * FROM create_booking($1, $2, $3, $4, $5, $6)`, [
      USER_1_ID,
      a102.room_id,
      wibTs(18, "09:00"),
      wibTs(18, "10:00"),
      4,
      "Will be rejected",
    ]);
    const reqId = Number(req.rows[0].booking_id);

    await assert.rejects(
      pool.query(`SELECT * FROM reject_booking($1, $2, $3)`, [reqId, ADMIN_ID, "   "]),
      /REJECTION_REASON_REQUIRED/
    );

    const rej = await pool.query(`SELECT * FROM reject_booking($1, $2, $3)`, [
      reqId,
      ADMIN_ID,
      "Room scheduled for faculty maintenance review.",
    ]);
    assert.equal(rej.rows[0].status, "rejected");

    await assert.rejects(
      pool.query(`SELECT * FROM approve_booking($1, $2)`, [reqId, ADMIN_ID]),
      /INVALID_STATUS_TRANSITION/
    );
  });

  await test("TC-38", "Expired pending request cannot be approved", async () => {
    const expired = await pool.query(
      `SELECT booking_id FROM v_booking_details WHERE is_expired = true LIMIT 1`
    );
    assert.ok(expired.rows.length === 1);
    await assert.rejects(
      pool.query(`SELECT * FROM approve_booking($1, $2)`, [expired.rows[0].booking_id, ADMIN_ID]),
      /BOOKING_EXPIRED/
    );
  });

  // 6. Integrity & Master Data Constraints (TC-28 .. TC-32)
  await test("TC-28", "Duplicate room code is rejected", async () => {
    await assert.rejects(
      pool.query(
        `INSERT INTO rooms (building_id, type_id, room_code, name, capacity)
         SELECT building_id, type_id, 'A-101', 'Duplicate Code Room', 10 FROM rooms LIMIT 1`
      ),
      /unique/i
    );
  });

  await test("TC-29", "Duplicate room-facility pair is rejected", async () => {
    await assert.rejects(
      pool.query(
        `INSERT INTO room_facilities (room_id, facility_id, quantity)
         SELECT room_id, facility_id, 1 FROM room_facilities LIMIT 1`
      ),
      /unique|primary key/i
    );
  });

  await test("TC-30", "Invalid foreign key is rejected", async () => {
    await assert.rejects(
      pool.query(
        `INSERT INTO rooms (building_id, type_id, room_code, name, capacity)
         VALUES (999999, 1, 'Z-999', 'Ghost Building Room', 10)`
      ),
      /foreign key/i
    );
  });

  await test("TC-31 & TC-32", "Cannot reduce capacity below future booking or deactivate room with future booking", async () => {
    // A-101 has upcoming approved bookings with >= 5 participants
    await assert.rejects(
      pool.query(`SELECT * FROM update_room_safe($1, $2, NULL, NULL, NULL, NULL, 2, NULL, NULL)`, [
        a101.room_id,
        ADMIN_ID,
      ]),
      /CAPACITY_BELOW_RESERVATION/
    );
    await assert.rejects(
      pool.query(`SELECT * FROM update_room_safe($1, $2, NULL, NULL, NULL, NULL, NULL, NULL, 'inactive')`, [
        a101.room_id,
        ADMIN_ID,
      ]),
      /ROOM_HAS_ACTIVE_BOOKINGS/
    );
  });

  // 7. Views & EXPLAIN ANALYZE (TC-37)
  await test("TC-37", "Required SQL views return consistent aggregates", async () => {
    const cat = await pool.query(`SELECT COUNT(*)::int AS cnt FROM v_room_catalog`);
    const det = await pool.query(`SELECT COUNT(*)::int AS cnt FROM v_booking_details`);
    const stats = await pool.query(
      `SELECT SUM(total_bookings)::int AS sum_b FROM v_room_booking_statistics`
    );
    assert.equal(cat.rows[0].cnt, 12);
    assert.equal(det.rows[0].cnt, stats.rows[0].sum_b);
  });

  // Print EXPLAIN ANALYZE summary for academic documentation
  console.log("\n--- EXPLAIN ANALYZE: Smart Room Finder ---");
  const plan1 = await pool.query(
    `EXPLAIN ANALYZE SELECT r.room_id, r.room_code, r.name, r.capacity, r.capacity - $1 AS unused_capacity
     FROM rooms r
     WHERE r.status = 'active' AND r.capacity >= $1
       AND NOT EXISTS (
         SELECT 1 FROM bookings b
         WHERE b.room_id = r.room_id AND b.status IN ('approved', 'completed')
           AND b.start_time < $3 AND b.end_time > $2
       )
       AND NOT EXISTS (
         SELECT 1 FROM unnest($4::bigint[]) AS req(facility_id)
         WHERE NOT EXISTS (
           SELECT 1 FROM room_facilities rf
           WHERE rf.room_id = r.room_id AND rf.facility_id = req.facility_id
         )
       )
     ORDER BY unused_capacity ASC, r.room_id ASC`,
    [10, wibTs(20, "09:00"), wibTs(20, "11:00"), [projectorId]]
  );
  console.log(plan1.rows.map((r) => "  " + r["QUERY PLAN"]).join("\n"));

  await cleanupTestFixtures();

  console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
  await pool.end();
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
