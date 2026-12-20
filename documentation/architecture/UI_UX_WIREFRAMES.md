# FieldPro — Unified Design System & UI/UX Wireframes

## 1. Unified Brand & Design System (Web Tailwind + Android Material 3)

HVAC technicians work outdoors in bright sunlight, on rooftops, and in cramped mechanical rooms, often on budget Android phones. FieldPro's visual system prioritizes **high contrast, large tap targets (min 48dp / 44px), instant status scannability, and zero visual clutter**.

### Color Tokens
| Token | Hex | Usage |
| :--- | :---: | :--- |
| `primary` (Field Blue) | `#1D4ED8` | Primary actions, active nav, brand header |
| `primary-dark` (Deep Navy) | `#0F172A` | Sidebar chrome, dark headings, high-contrast cards |
| `accent` (Cooling Cyan) | `#0284C7` | Secondary links, HVAC accents, sync indicators |
| `surface` (Crisp Canvas) | `#F8FAFC` | App background canvas (Web & Android) |
| `surface-card` | `#FFFFFF` | Cards, forms, modals (`1px solid #E2E8F0`) |
| `status-scheduled` | `#2563EB` | Scheduled jobs |
| `status-in-progress` | `#D97706` | En-route / In-progress jobs, Free quota 80% warning |
| `status-completed` | `#16A34A` | Completed jobs, Paid invoices, Pro active badge |
| `status-overdue` | `#DC2626` | Overdue invoices, Urgent jobs, Payment failed alerts |

### Typography & Accessibility
- **Font Family**: `Inter` (Web) / `Roboto` + `Noto Sans Tamil` fallback (Android) for clean numeric alignment (`tabular-nums`) on invoices and currency amounts.
- **Contrast**: WCAG 2.1 AA minimum (`>= 4.5:1` body text, `>= 3:1` UI components).
- **Currency & Locale Formatting**: `Intl.NumberFormat` (Web & Dart `intl`) formatting `₹1,770.00` (India grouping) and `$177.00` (US grouping).

---

## 2. Web Application Screen Structure (18 Core Pages + Admin Portal)

### Responsive Layout Breakpoints
- **Desktop (`>= 1024px`)**: Fixed `240px` left sidebar + top bar (Business Switcher, Global Search, Quick `+ New Job`, Notifications bell, Profile menu) + fluid workspace.
- **Tablet (`768px–1023px`)**: Collapsible `72px` icon rail + drawer toggle + 2-column KPI grids.
- **Mobile Web (`< 768px`)**: Top header + slide-over navigation drawer + sticky 4-item bottom bar (`Dashboard`, `Jobs`, `Customers`, `Invoices`).

### Complete Web Screen Map

| # | Route | Screen | Key Components & Actions |
| :-: | :--- | :--- | :--- |
| 1 | `/` | **Landing Page** | Hero ("Manage your entire service business from one simple platform"), Web+Android showcase, HVAC workflow highlights, geo-aware CTA, lead capture, SEO schema |
| 2 | `/features` | **Features Page** | Deep-dive sections: Jobs & Dispatch, Mobile Offline & Photos, PDF Quotes/Invoices (GST & Sales Tax), Automated Reminders, AI Support |
| 3 | `/pricing` | **Pricing Page** | Auto-detected India (`₹0` / `₹299/mo`) & USA (`$0` / `$9.99/mo`) toggle, Monthly/Annual switch, transparent Free vs. Pro comparison table, FAQ |
| 4 | `/register` | **Registration Page** | Email/Password + "Continue with Google" CTA, referral code auto-capture, Terms/Privacy consent checkbox |
| 5 | `/login` | **Login Page** | Email/Password + Google Sign-In, remember session, unverified-email resend banner |
| 6 | `/forgot-password` | **Password Recovery** | Email input -> Firebase reset link confirmation + return to login |
| 7 | `/onboarding` | **Business Onboarding** | 4-step progress wizard (< 5 min): Identity/Country/Currency -> Contact/Address -> Team/Services -> Defaults & Launch |
| 8 | `/dashboard` | **Dashboard** | KPI cards (Today's Jobs, Open Quotes, Unpaid Invoices, Monthly Revenue), Interactive Setup Checklist, Today's Schedule list, Free-Plan Quota meter |
| 9 | `/customers` | **Customer Management** | Searchable table/cards, Residential/Commercial filter, Equipment profile drawer (AC brand/tonnage/serial), Job & Invoice history tab |
| 10 | `/jobs` | **Service Job Management** | List + Kanban/Calendar view, Create/Assign Job modal, Job Detail drawer with checklist, before/after photo gallery, status timeline, 1-click Quote/Invoice |
| 11 | `/technicians` | **Technician Management** | Team roster, Invite Technician modal (role: Admin/Technician), availability badges, active vs. completed job metrics, Pro seat upgrade prompt |
| 12 | `/quotations` | **Quotations** | Status tabs (Draft/Sent/Approved/Converted), Line-item builder with auto tax calc, Live PDF preview, Share/Download PDF, 1-click "Convert to Invoice" |
| 13 | `/invoices` | **Invoices** | Status tabs (Draft/Sent/Partial/Paid/Overdue), Balance due summary, PDF download/share, "Record Payment" modal |
| 14 | `/payments` | **Payments** | Customer invoice payment ledger filtered by Cash/UPI/Bank/Card/Check + date range + CSV export |
| 15 | `/reports` | **Reports** | Revenue trend chart, Jobs by category/technician, Quotation conversion rate, Overdue aging (Basic on Free, Detailed + Export on Pro) |
| 16 | `/subscription` | **Subscription Management** | Current Plan & Usage progress bars, Monthly/Annual Pro upgrade button (Razorpay IN / Stripe US), Manage Billing / Cancel, Billing Receipts history |
| 17 | `/settings` | **Business Settings** | Business profile, Tax ID & default rate (GST/Sales Tax), Quote/Invoice prefixes & footer, Custom Logo upload (Pro), Notification & Data Export/Delete |
| 18 | `/support` | **Help & Support** | Grounded Gemini AI Support Chat with doc citations, Help Center articles, 1-click Escalate to Human Ticket, Ticket status tracker |
| — | `/admin/*` | **Owner Admin Dashboard** | *(Super Admin only)* Platform KPIs (MRR, IN vs US revenue, Free/Pro ratio, retention), Business & Subscription search, Payment event log, Escalated tickets, Live Pricing & Feature Flag editor |

### Web Dashboard Wireframe (Desktop)
```text
+--------------------+--------------------------------------------------------------------+
| [FieldPro Logo]    |  CoolAir HVAC Services [FREE]   [Search...]   [+ New Job]  [🔔] [👤]|
+--------------------+--------------------------------------------------------------------+
| Dashboard      [●] |  Good morning, Ravi                       Free Plan: 18/30 jobs    |
| Customers          |  +--------------+ +--------------+ +--------------+ +------------+ |
| Service Jobs       |  | Today's Jobs | | Open Quotes  | | Unpaid Inv.  | | This Month | |
| Technicians        |  |      6       | |      4       | |   ₹24,500    | |  ₹1,42,000 | |
| Quotations         |  +--------------+ +--------------+ +--------------+ +------------+ |
| Invoices           |                                                                    |
| Payments           |  +----------------------------------------+ +--------------------+ |
| Reports            |  | Today's Service Schedule               | | Setup & Quota      | |
| ------------------ |  | 09:30 | Split AC Repair | Arun K.  [En]| | [✓] Profile ready  | |
| Subscription       |  | 11:00 | Gas Refill 1.5T | Priya S. [Sc]| | [✓] 1st Customer   | |
| Settings           |  | 14:30 | Central HVAC PM | Apex Off [Sc]| | [ ] 1st Quotation  | |
| Help & Support     |  |                                        | | Customers: 19/25   | |
|                    |  | [View All Jobs ->]                     | | [Upgrade to Pro]   | |
+--------------------+--------------------------------------------------------------------+
```

---

## 3. Android Application Screen Structure (Flutter Material 3)

### Navigation Architecture (Role-Aware)
- **Bottom Navigation Bar (5 primary destinations for thumb reach)**:
  1. **Dashboard**
  2. **Jobs**
  3. **Customers**
  4. **Invoices** *(or Quotations/Invoices switcher for Owner; hidden/scoped for Technician)*
  5. **More / Drawer** -> **Quotations**, **Notifications** (also accessible via top-right bell badge on every screen), **Settings** (Business Profile, Subscription status, Language, Offline Sync status, AI Help & Support).
- All 7 required sections (`Dashboard`, `Customers`, `Jobs`, `Quotations`, `Invoices`, `Notifications`, `Settings`) are 1-tap accessible via bottom bar + top app bar bell + clean Material 3 navigation drawer.

### Android Key Screen Wireframes

#### A. Owner Dashboard & Offline Indicator
```text
+-----------------------------------+
| ☰  FieldPro      [☁ Synced] [🔔2] |
+-----------------------------------+
| CoolAir HVAC • Free Plan (19/25)  |
| +---------------+ +-------------+ |
| | Today's Jobs  | | Unpaid      | |
| |      6        | |  ₹24,500    | |
| +---------------+ +-------------+ |
| Quick Actions:                    |
| [+ Job] [+ Customer] [+ Quote]    |
|                                   |
| Upcoming Jobs                     |
| +-------------------------------+ |
| | 09:30 • Split AC Gas Refill   | |
| | Arun Kumar • Anna Nagar       | |
| | Tech: Karthik     [In Prog]   | |
| +-------------------------------+ |
| | 11:30 • Ductless AC Install   | |
| | Meena R. • Adyar              | |
| | Tech: Unassigned  [Scheduled] | |
| +-------------------------------+ |
+-----------------------------------+
| [Home] [Jobs] [Cust] [Bills] [⚙]  |
+-----------------------------------+
```

#### B. Technician Field Job Execution Screen (Offline-First)
```text
+-----------------------------------+
| ←  JOB-2026-0142      [Offline ●] |
+-----------------------------------+
| Split AC Not Cooling (1.5T Daikin)|
| Arun Kumar • +91 98400 XXXXX  [📞]|
| 14, 2nd Cross, Anna Nagar    [🗺] |
|                                   |
| Status Stepper:                   |
| (✓) Sched -> (✓) EnRoute -> (●) InProg
| [  COMPLETE JOB & RECORD WORK  ]  |
|                                   |
| Service Checklist                 |
| [x] Check indoor filter & coil    |
| [x] Measure refrigerant pressure  |
| [ ] Verify outlet air temperature |
|                                   |
| Before Photos (2)       [+ Camera]|
| [img1] [img2]                     |
|                                   |
| After Photos (1 queued) [+ Camera]|
| [img3 ⏳]                          |
|                                   |
| Notes: Replaced capacitor & topped|
| R32 gas.                          |
+-----------------------------------+
```

#### C. Quotation / Invoice PDF & Instant Share Screen
```text
+-----------------------------------+
| ←  QT-0048 • Approved             |
+-----------------------------------+
| Customer: Arun Kumar              |
| Total: ₹4,720.00 (incl. 18% GST)  |
| Valid Until: 27 Dec 2026          |
| +-------------------------------+ |
| | 1. Split AC Servicing  ₹1,500 | |
| | 2. R32 Gas Top-up      ₹2,500 | |
| | GST (18%)                ₹720 | |
| +-------------------------------+ |
|                                   |
| [📄 Preview PDF]  [↗ Share PDF]   |
| [    Convert to Invoice ->     ]  |
+-----------------------------------+
```

### Technician vs. Business Owner Experience on Android
| Feature | Business Owner / Admin | Technician |
| :--- | :---: | :---: |
| View all business jobs & assign techs | Yes | Assigned jobs only |
| Manage customers & equipment | Full CRUD | View customers on assigned jobs |
| Update job status, checklist, before/after photos | Yes | Assigned jobs only |
| Generate PDF quotes/invoices & record payments | Yes | Optional on assigned job (if owner permits) |
| View revenue KPIs & reports | Yes | Own completed job count only |
| Manage subscription & team settings | Yes | Hidden |
