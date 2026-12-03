# SpaceSync — Normalization Proof (1NF → 3NF)

## 1. Functional Dependencies

Under the SpaceSync business rules (PRD Section 9 & 13):

1. **`users`**
   - `user_id -> name, role, created_at`
   - Candidate Key: `{user_id}`

2. **`buildings`**
   - `building_id -> name, address`
   - `name -> building_id, address`
   - Candidate Keys: `{building_id}`, `{name}`

3. **`room_types`**
   - `type_id -> type_name`
   - `type_name -> type_id`
   - Candidate Keys: `{type_id}`, `{type_name}`

4. **`facilities`**
   - `facility_id -> facility_name`
   - `facility_name -> facility_id`
   - Candidate Keys: `{facility_id}`, `{facility_name}`

5. **`rooms`**
   - `room_id -> building_id, type_id, room_code, name, capacity, description, status, created_at, updated_at`
   - `room_code -> room_id, building_id, type_id, name, capacity, description, status, created_at, updated_at`
   - Candidate Keys: `{room_id}`, `{room_code}`

6. **`room_facilities`**
   - `(room_id, facility_id) -> quantity`
   - Candidate Key: `{(room_id, facility_id)}`

7. **`bookings`**
   - `booking_id -> user_id, room_id, start_time, end_time, participants, purpose, status, reviewed_by, reviewed_at, rejection_reason, cancelled_at, completed_at, created_at, updated_at`
   - Candidate Key: `{booking_id}`

---

## 2. First Normal Form (1NF)

A relation is in 1NF if all attribute domains are atomic and there are no repeating groups.

- Room facilities are NOT stored as comma-separated strings in `rooms`; they are decomposed into `facilities` and the junction table `room_facilities`.

- Booking intervals are stored as two atomic `TIMESTAMPTZ` columns (`start_time`, `end_time`).

- Every table has an explicit primary key.

**Conclusion**: All 7 tables satisfy **1NF**.

---

## 3. Second Normal Form (2NF)

A 1NF relation is in 2NF if no non-prime attribute is partially dependent on any proper subset of a candidate key.

- Six tables (`users`, `buildings`, `room_types`, `facilities`, `rooms`, `bookings`) have single-attribute candidate keys, so partial dependencies are impossible.

- In `room_facilities`, the only candidate key is `(room_id, facility_id)`. The sole non-prime attribute `quantity` depends on both `room_id` and `facility_id` (how many units of facility *F* exist in room *R*). Neither `room_id -> quantity` nor `facility_id -> quantity` holds independently.

**Conclusion**: All 7 tables satisfy **2NF**.

---

## 4. Third Normal Form (3NF)

A 2NF relation is in 3NF if for every nontrivial functional dependency $X \to A$, either $X$ is a superkey or $A$ is a prime attribute (no transitive dependencies of non-prime attributes on candidate keys).

- **`rooms`**: Building details (`name`, `address`) are factored into `buildings`, and category labels (`type_name`) into `room_types`. Only foreign keys `building_id` and `type_id` remain in `rooms`, eliminating transitive dependencies `room_id -> building_id -> address` and `room_id -> type_id -> type_name`.

- **`bookings`**: Requester details (`user_name`) and room details (`room_code`, `capacity`, `building_id`) are not duplicated; only foreign keys (`user_id`, `room_id`, `reviewed_by`) are stored. Derived fields such as `duration_minutes` and `is_expired` are computed dynamically in `v_booking_details` rather than stored redundantly.

- **`buildings`**, **`room_types`**, **`facilities`**, **`users`**, **`room_facilities`**: Every nontrivial determinant is a candidate key (superkey), satisfying both **3NF** and **BCNF**.

**Conclusion**: All 7 application tables satisfy **3NF** (and **BCNF**).
