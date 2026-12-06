# CivicPulse — Smart City Complaint Portal

A responsive web application built with **HTML, CSS, and JavaScript** that connects citizens with local municipal authorities to report, track, manage, and analyze civic infrastructure issues.

## Modules & Features

1. **Multi-Language Support**
   - Instant UI switching between **English**, **Telugu (తెలుగు)**, **Hindi (हिन्दी)**, and **Odia (ଓଡ଼ିଆ)** persisted in `localStorage`

2. **User Registration & Login**
   - Citizen self-registration with Ward/Zone assignment
   - Role-based login (`Citizen` & `Admin`) persisted in `localStorage`
   - One-click Demo Login buttons for quick evaluation

2. **Submit Complaint**
   - Issue categories:
     - Road Damage & Potholes
     - Drainage & Sewage Problem
     - Water Supply Issue
     - Garbage & Sanitation Problem
     - Streetlight Failure
   - Urgency/Priority levels (`Low`, `Medium`, `High`, `Critical`)

3. **Upload Problem Photos**
   - Click or drag-and-drop image upload (up to 3 photos per complaint)
   - Client-side Canvas image compression and instant preview

4. **Location Tracking & GPS Detection**
   - HTML5 `navigator.geolocation` GPS coordinate detection
   - Interactive city pin map for manual spot selection + external OpenStreetMap link

5. **Complaint Tracking & Real-Time Status**
   - Unique Complaint IDs (`SCC-2026-XXXX`)
   - 3-stage status timeline (`Pending` → `In Progress` → `Resolved`) with timestamped audit log
   - Cross-tab real-time updates via browser `storage` events

6. **Admin Dashboard**
   - KPI summary cards (`Total`, `Pending`, `In Progress`, `Resolved`)
   - Multi-filter search by keyword, status, category, priority, and ward
   - Update status, assign department, add official resolution remarks, or delete records

7. **Analytics & Reports**
   - Interactive pure-SVG/HTML charts: Category breakdown, Status Donut chart, 7-day Trend line, and Ward Hotspots
   - Department performance summary table
   - Export complaints to **CSV** and **Print Summary Report**

## Demo Credentials

- **Citizen:** `aarav@citizen.city` / `citizen123`
- **Admin:** `admin@smartcity.gov` / `admin123`

## How to Run

Open `index.html` directly in any modern web browser, or serve the folder locally:

```bash
npx serve .
# or
python -m http.server 8080
```
