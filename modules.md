# Hotel PMS Modules (Budget Hotels/Motels)

This document defines the product modules we are building for V1.
Goal: fast front-desk workflow, clean UX, zero clutter, production-ready behavior.

## 1) Dashboard
- Today KPIs: occupancy, check-ins, check-outs, pending dues
- Quick actions: New Booking, Check-in, Collect Payment, Check-out
- Alerts: overstay, unpaid folios, dirty rooms waiting, room outages
- Business date + night audit status

## 2) Reservations
- Create, edit, cancel reservations
- Reservation list filters: Today, Upcoming, In-house, Cancelled, No-show
- Source tracking: Walk-in, Phone, Direct, OTA (manual mapping for now)
- Waitlist basics and simple group booking notes
- No-show and overbooking handling rules

## 3) Front Desk / Check-in
- Arrival queue and check-in flow
- Guest capture: primary guest details + ID upload/record fields
- Room assignment with status validation
- In-stay actions: extend stay, room move, add charges
- Check-out flow with bill preview and payment collection

## 4) Room Management
- Room board with statuses: Available, Occupied, Dirty, OOO/OOS
- Room type, floor, amenities, max occupancy
- Room-level notes and assignment restrictions
- Maintenance block reason + expected release time

## 5) Housekeeping
- Task board by room status and priority
- Assignment to staff with SLA timestamps
- Status flow: Dirty -> Cleaned -> Inspected -> Available
- Housekeeping notes + issue escalation to maintenance

## 6) Billing & Payments
- Folio timeline (room rent, add-ons, taxes, discounts)
- Split and partial payments
- Deposit ledger + adjustment handling
- Refund/void with role-based approval and reason logging
- Invoice/receipt output and audit-safe transaction history

## 7) Guest CRM
- Guest profile, stay history, preferences, notes
- Flags: VIP, blacklist/watchlist, incident history
- Compliance fields for required guest identity details
- Corporate/agent linking (lightweight in V1)

## 8) Reports
- Daily revenue and occupancy summary
- ADR/RevPAR snapshot
- Source-wise booking + revenue performance
- Pending dues aging
- Cashier and payment reconciliation reports

## 9) Staff & Roles
- Staff accounts and role assignment
- Permission matrix for sensitive actions (discount/refund/void/audit close)
- Shift ownership and handover visibility
- Action-level audit trail

## 10) Settings
- Property profile and policy configuration
- Tax/GST setup and invoice configuration
- Charge rules: extra guest, late checkout, damage, custom fees
- Payment methods and operational toggles
- Business date/day-close rules

## Cross-Module Rules (Non-Negotiable)
- Single source of truth for room status
- No destructive financial action without audit log
- Every reservation and payment must have source/user/time metadata
- Minimal clicks for top tasks (book, check-in, collect, check-out)

