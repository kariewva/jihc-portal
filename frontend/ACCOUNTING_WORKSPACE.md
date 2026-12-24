# Payments and Accountant workspace — agreed direction (2026-12-24)

## Student: Payments, not a cafeteria menu
- One section for meals, dormitory fees (residents only), and tuition (fee-paying students only). Grant-funded students do not see tuition as an amount due unless an actual charge is assigned.
- Students see applicable charges, due dates, payment status, history, receipts, and their electronic meal ticket with eligibility/status. Exact meal entitlements and tariffs for grant-funded and fee-paying students must be confirmed against college rules; do not assume prices or automatically assign fees.
- Support card and other approved payment methods, plus cash recorded/confirmed by accounting. Card linking and real payment processing require a secure provider and backend; never collect or store full card details or CVV in the frontend. Cash is not marked paid merely when a student selects it.
- No food menu, no cafeteria staff login or operational responsibilities for cafeteria workers. Electronic ticket supersedes the earlier paper-ticket-only direction; validation workflow remains to be confirmed with the college.

## Accountant: separate role and login
- Independent accountant authorization and role-scoped workspace, not a teacher, curator or tutor role.
- Overview focused on incoming payments, outstanding balances, reconciliation, exceptions and payment history. Filter by student, group, funding type, dorm residency, charge type, method, and status.
- Student account detail: applicable tuition, dorm, meals, receipts, payment/eligibility status; record cash payments, reconcile provider payments, handle corrections/refunds with permission and audit history.
- Successful payments must be confirmed by the backend/provider before updating the balance or ticket. No card details visible to accountants. Access to financial information is limited to authorized roles.

## Before implementation
- Confirm fee schedules, exact meal options and grant/paid-student eligibility, dorm fee rules, accepted payment methods, cash verification and ticket validation, accountant reporting needs, and permissions with college staff.
- Frontend first: use clearly labeled demo data and non-charging controls. Production payment integration and real transactions are out of scope while backend development is frozen.
- Schedule redesign precedes accountant implementation; do not alter the landing, logo or current visual identity.