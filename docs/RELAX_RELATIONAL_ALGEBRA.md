# RelaX — Relational Algebra Dataset & Queries (SpaceSync)

Buka **RelaX** di https://dbis-uibk.github.io/relax/calc/local/uibk/local/0 → klik tab **Group Editor** → paste seluruh **Dataset** di bawah → klik **Preview** → **Use Group in editor**, lalu jalankan query-query Aljabar Relasional di Bagian 2.

---

## Bagian 1: Dataset RelaX (Copy–Paste ke Group Editor)

```text
group: SpaceSync

users = {
  user_id:number, user_name:string, role:string
  1, 'Dr. Hendra Wijaya', 'admin'
  2, 'Siti Rahmawati', 'admin'
  101, 'Andi Pratama', 'user'
  102, 'Budi Santoso', 'user'
  103, 'Citra Dewi', 'user'
  104, 'Dimas Saputra', 'user'
}

buildings = {
  building_id:number, building_name:string, address:string
  1, 'Gedung A - Fakultas MIPA', 'Sekip Utara Bulaksumur'
  2, 'Gedung B - Kuliah Umum', 'Jl. Persatuan No. 1'
  3, 'Gedung C - Pusat Inovasi', 'Jl. Grafika No. 2'
}

room_types = {
  type_id:number, type_name:string
  1, 'Study Room'
  2, 'Meeting Room'
  3, 'Seminar Room'
  4, 'Laboratory'
  5, 'Creative Studio'
}

rooms = {
  room_id:number, building_id:number, type_id:number, room_code:string, room_name:string, capacity:number, room_status:string
  1, 1, 1, 'A-101', 'Ruang Diskusi Alpha', 8, 'active'
  2, 1, 2, 'A-102', 'Ruang Rapat Departemen', 16, 'active'
  3, 1, 4, 'A-201', 'Lab Basis Data', 30, 'active'
  4, 2, 3, 'B-201', 'Ruang Seminar Utama', 80, 'active'
  5, 2, 1, 'B-202', 'Ruang Diskusi Beta', 12, 'active'
  6, 3, 4, 'C-101', 'Lab Sistem Operasi', 25, 'active'
  7, 3, 5, 'C-304', 'Studio Renovasi', 18, 'inactive'
}

facilities = {
  facility_id:number, facility_name:string
  1, 'Wi-Fi'
  2, 'Air Conditioning'
  3, 'Projector'
  4, 'Whiteboard'
  5, 'Computer'
}

room_facilities = {
  room_id:number, facility_id:number, quantity:number
  1, 1, 1
  1, 2, 1
  1, 4, 1
  2, 1, 1
  2, 2, 2
  2, 3, 1
  2, 4, 1
  3, 1, 2
  3, 2, 2
  3, 3, 1
  3, 5, 30
  4, 1, 2
  4, 2, 4
  4, 3, 2
  5, 1, 1
  5, 2, 1
  5, 4, 2
  6, 1, 2
  6, 2, 2
  6, 3, 1
  6, 5, 25
}

bookings = {
  booking_id:number, user_id:number, room_id:number, booking_date:string, start_wib:number, end_wib:number, participants:number, booking_status:string, reviewed_by:number
  1, 101, 2, '2026-12-20', 900, 1100, 12, 'approved', 1
  2, 102, 2, '2026-12-20', 1100, 1200, 10, 'approved', 1
  3, 103, 3, '2026-12-20', 1300, 1500, 20, 'approved', 2
  4, 104, 1, '2026-12-20', 900, 1030, 6, 'pending', 0
  5, 101, 2, '2026-12-10', 900, 1100, 14, 'completed', 1
  6, 102, 3, '2026-12-11', 1000, 1200, 25, 'completed', 2
  7, 103, 3, '2026-12-12', 1300, 1500, 22, 'completed', 1
  8, 104, 4, '2026-12-13', 900, 1130, 60, 'completed', 2
  9, 101, 6, '2026-12-20', 900, 1100, 18, 'cancelled', 0
  10, 102, 5, '2026-12-14', 1400, 1600, 8, 'rejected', 1
}
```

---

## Bagian 2: Query Aljabar Relasional (Siap Copy–Paste di RelaX)

### Query 1: Selection & Projection (`σ`, `π`)
```text
π room_code, room_name, capacity (
  σ room_status = 'active' ∧ capacity ≥ 15 (rooms)
)
```

### Query 2: Natural Join (`⋈`) — Katalog Ruangan
```text
π room_code, room_name, building_name, type_name, capacity, room_status (
  rooms ⋈ buildings ⋈ room_types
)
```

### Query 3: Set Difference (`-`) — Deteksi Konflik Jadwal (Anti-Join)
```text
active_rooms = σ room_status = 'active' (rooms)

conflicting_room_ids = π room_id (
  σ booking_date = '2026-12-20'
    ∧ (booking_status = 'approved' ∨ booking_status = 'completed')
    ∧ start_wib < 1100
    ∧ end_wib > 900 (bookings)
)

π room_id, room_code, room_name, capacity (
  (π room_id (active_rooms) - conflicting_room_ids) ⋈ rooms
)
```

### Query 4: Relational Division (`÷`) — Pencocokan Fasilitas Wajib
```text
required_facilities = π facility_id (
  σ facility_name = 'Wi-Fi' ∨ facility_name = 'Projector' (facilities)
)

matching_room_ids = (π room_id, facility_id (room_facilities)) ÷ required_facilities

π room_code, room_name, capacity (matching_room_ids ⋈ rooms)
```

### Query 5: Smart Room Finder Lengkap (`σ`, `-`, `÷`, `⋈`, `τ`)
```text
eligible_rooms = π room_id (
  σ room_status = 'active' ∧ capacity ≥ 10 (rooms)
)

conflicting_rooms = π room_id (
  σ booking_date = '2026-12-20'
    ∧ (booking_status = 'approved' ∨ booking_status = 'completed')
    ∧ start_wib < 1100
    ∧ end_wib > 900 (bookings)
)

required_facilities = π facility_id (
  σ facility_name = 'Wi-Fi' ∨ facility_name = 'Projector' (facilities)
)

facility_matched_rooms = (π room_id, facility_id (room_facilities)) ÷ required_facilities

candidate_ids = (eligible_rooms - conflicting_rooms) ∩ facility_matched_rooms

τ unused_capacity asc, room_id asc (
  π room_id, room_code, room_name, capacity, capacity - 10 → unused_capacity (
    candidate_ids ⋈ rooms
  )
)
```

### Query 6: Grouping & Aggregation (`γ`) — Most Popular Rooms
```text
completed_bookings = σ booking_status = 'completed' (bookings)

popular = γ room_id; count(booking_id) → total_completed (completed_bookings)

τ total_completed desc, room_code asc (
  π room_code, room_name, total_completed (popular ⋈ rooms)
)
```

### Query 7: Rename (`ρ`) & Self-Join — Audit Pemohon vs Admin Reviewer
```text
approved_bk = σ booking_status = 'approved' (bookings)

reviewers = π user_id→reviewer_id, user_name→reviewer_name (users)

π booking_id, room_code, booking_date, start_wib, end_wib, user_name, reviewer_name (
  (approved_bk ⋈ rooms ⋈ users) ⋈ reviewed_by = reviewer_id reviewers
)
```
