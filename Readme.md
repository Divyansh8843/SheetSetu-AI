<div align="center">
  <img src="https://readme-typing-svg.demolab.com?font=Fira+Code&size=32&pause=1000&color=38BDF8&background=00000000&center=true&vCenter=true&width=760&lines=SheetSetu+AI;Har+Zaroorat+Tak%2C+Sahi+Samay+Par+Madad;Multilingual+Agentic+Winter+Relief+Network;Built+on+AWS+Serverless+%26+Amazon+Bedrock" alt="Typing SVG" />
</div>

<div align="center">
  <h3>❄️ A multilingual, agentic winter relief network connecting people in need with verified NGOs, volunteers, donors & relief centres ❄️</h3>
</div>

<div align="center">
  <img src="https://user-images.githubusercontent.com/74038190/212284087-bbe7e430-757e-4901-90bf-4cd2ce3e1852.gif" width="100">
</div>

---

<div align="center">
<img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/nextjs/nextjs-original.svg" width="28"/> <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/react/react-original.svg" width="28"/> <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/typescript/typescript-original.svg" width="28"/> <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/tailwindcss/tailwindcss-original.svg" width="28"/> <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/nodejs/nodejs-original.svg" width="28"/> <img src="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/python/python-original.svg" width="28"/> <img src="https://www.svgrepo.com/show/331300/aws.svg" width="28"/>
</div>

<h3 align="center">
  <a href="#-about-sheetsetu-ai">About</a> •
  <a href="#-the-problem">Problem</a> •
  <a href="#-features">Features</a> •
  <a href="#%EF%B8%8F-cloud-architecture">Architecture</a> •
  <a href="#%EF%B8%8F-tech-stack">Tech Stack</a> •
  <a href="#-project-structure">Structure</a> •
  <a href="#%EF%B8%8F-installation--local-setup">Installation</a>
</h3>

---

<div align="center">
  <img src="https://user-images.githubusercontent.com/74038190/212284115-f47cd8ff-2ffb-4b04-b5bf-4d1c14c0247f.gif" width="1000">
</div>

## 🚀 **About SheetSetu AI**

> **Tagline:** *Har Zaroorat Tak, Sahi Samay Par Madad.*

**SheetSetu AI** is a multilingual, agentic winter relief coordination platform built for **AWS Winter Hacks 2026 (Blanket Run theme)**. During severe cold waves, vulnerable citizens and shelters urgently need blankets, jackets, sweaters, and winter kits—yet available stock is often trapped in isolated spreadsheets and WhatsApp groups. SheetSetu AI bridges that gap by turning natural-language **Hindi, Hinglish, and English** requests into structured, trackable, and safely allocated relief deliveries.

Built on a **serverless AWS architecture** powered by **Amazon Bedrock**, **Strands Agents**, **AWS Lambda**, **Amazon DynamoDB**, and **Next.js on AWS Amplify**, the system keeps humans in complete control: **the AI agent extracts and suggests, while deterministic backend rules and verified NGOs approve and update stock.**

### ✨ **Key Highlights**

- 🗣️ **Multilingual Intake (Hindi / Hinglish / English)** — Citizens, shelters, or volunteers can submit requests in natural Hindi, Hinglish, or English (with optional voice support via Amazon Transcribe & Polly).
- 🤖 **Human-in-the-Loop Agentic AI** — A single orchestrating Strands Agent calls approved backend tools to extract items, quantities, locations, and urgency, then asks for confirmation before saving. AI never rejects a request or modifies stock directly.
- 🔒 **Zero Double-Allocation** — DynamoDB transactions (`available → reserved → distributed`) and conditional writes ensure stock is never over-allocated and only one volunteer can win a delivery claim (`409` on race).
- 🔄 **Full Request Lifecycle Tracking** — Every request moves transparently through `Submitted → Matched → Approved → Assigned → In Transit → Completed`, with automatic stock release on decline or cancellation and mid-route quantity adjustments.
- 👥 **4 Role-Based Portals** — Tailored workflows for **Requesters**, **NGOs / Relief Centres**, **Volunteers**, and **Administrators** backed by Amazon Cognito.
- 🛡️ **Privacy & Safety First** — No photos or identity documents of people in need are collected, audio is deleted immediately after transcription, and exact contact/location details are restricted to handlers of that request.

---

<div align="center">
  <img src="https://user-images.githubusercontent.com/74038190/212284158-e840e285-664b-44d7-b79b-e264b5e54825.gif" width="400">
</div>

## 🧩 **The Problem**

During cold waves, resources often exist, but need and supply remain disconnected. The 2011 Census counted 17,73,040 houseless people in India (PIB)—an older figure representing only one affected group.

<div align="center">

| Gap | Real-World Effect |
| --- | --- |
| **Scattered Information** | People do not know which nearby centre can help |
| **Separate Inventory Records** | One centre holds surplus while another runs out |
| **Requests Over Calls & Chats** | Urgent winter requests get buried or missed |
| **No Shared Claim System** | Two volunteers accidentally handle the same delivery |
| **English-Only Forms** | Many people cannot easily ask for help |
| **No Status Updates** | Requesters and NGOs never know whether help arrived |

</div>

### 📍 **Illustrative End-to-End Flow (Gwalior Scenario)**

1. **Stock Exists:** An NGO in Gwalior has 100 blankets, 50 jackets, 30 sweaters, and 20 winter kits.
2. **Request Arrives:** A nearby shelter asks for **40 blankets** in Hindi, Hinglish, or English.
3. **Agent Extracts & Confirms:** The AI assistant parses item, quantity, location, and urgency (asking if anything like location is missing) and lets the user confirm.
4. **Smart Match:** The system finds verified NGOs with sufficient stock and distance fit (showing partial matches and shortages if stock is low).
5. **Atomic Approval:** The NGO representative approves; **40 blankets** move atomically from `available` to `reserved`.
6. **Single-Winner Claim:** Volunteers see the task; the first to accept claims it via a DynamoDB conditional write (any concurrent claim receives `409 Already Claimed`).
7. **Delivery Confirmed:** The volunteer marks `In Transit` → the shelter confirms receipt (`Completed`) → the NGO's live inventory updates to **60 blankets available**.

---

<div align="center">
  <img src="https://user-images.githubusercontent.com/74038190/212284115-f47cd8ff-2ffb-4b04-b5bf-4d1c14c0247f.gif" width="1000">
</div>

## 🎯 **Features**

<div align="center">

| Feature | Description |
| --- | --- |
| 🗣️ **Multilingual Assistant** | Understands Hindi, Hinglish, and English requests and prompts for missing details |
| 🎙️ **Voice Access** | Optional speech-to-text & audio replies via Amazon Transcribe and Amazon Polly |
| 📦 **Smart Inventory** | Tracks `available`, `reserved`, and `distributed` stock with low-stock alerts |
| 🎯 **Resource Matching** | Suggests verified centres by stock availability, distance, and shortage visibility |
| ⚡ **Priority Suggestions** | Ranks requests by urgency, people affected, and wait time with transparent reasons |
| 🚴 **Safe Volunteer Claiming** | Conditional DynamoDB writes guarantee one task goes to only one volunteer |
| 🔁 **Mid-Route Adjustments** | Supports quantity updates mid-route, automatically returning unused stock |
| 📍 **Centre Discovery** | Displays verified relief centres, contacts, and directions |
| 🔔 **Notifications & Reminders** | EventBridge & SNS alerts for new requests, approvals, and pending deliveries |
| 🛡️ **Admin Control View** | Verify organisations, review duplicate/suspicious flags, and track unmet needs |

</div>

### 👥 **User Roles**

| Role | Capabilities |
| --- | --- |
| **Requester (Citizen / Shelter)** | Submit requests in Hindi/Hinglish/English, find verified centres, confirm receipt, track status |
| **NGO / Relief Centre** | Manage live stock, approve or decline matched requests, track active deliveries |
| **Volunteer** | Set availability, claim open delivery tasks, update transit status, adjust mid-route quantities |
| **Administrator** | Verify NGOs, review flagged duplicate/suspicious requests, monitor unmet regional needs |

---

<div align="center">
  <img src="https://user-images.githubusercontent.com/74038190/212284115-f47cd8ff-2ffb-4b04-b5bf-4d1c14c0247f.gif" width="1000">
</div>

## ☁️ **Cloud Architecture**

SheetSetu AI uses a **serverless, event-driven AWS architecture** designed for low latency, strict data consistency, and least-privilege security.

```text
                                 ┌──────────────────────────┐
                                 │      Amazon Cognito      │
                                 │   (Auth & Role Claims)   │
                                 └────────────┬─────────────┘
                                              │ JWT
┌────────────────────────────┐   ┌────────────▼─────────────┐
│   Next.js + Tailwind UI    │──▶│    Amazon API Gateway    │
│       (AWS Amplify)        │   └────────────┬─────────────┘
└────────────────────────────┘                │
                                 ┌────────────▼─────────────┐
                                 │        AWS Lambda        │
                                 │ (Business Rules & APIs)  │
                                 └──────┬─────────────┬─────┘
                                        │             │
                 ┌──────────────────────▼───┐     ┌───▼────────────────────────┐
                 │ Amazon Bedrock + Strands │     │      Amazon DynamoDB       │
                 │   Orchestrator Agent     │────▶│  Users | Organisations     │
                 │ (Approved Read/Suggest   │     │  Resources | Requests      │
                 │         Tools)           │     │  Assignments | Alerts      │
                 └──────────────────────────┘     └────────────────────────────┘
                          │                                    │
        ┌─────────────────┴─────────────────┐     ┌────────────▼───────────────┐
        │   Amazon Transcribe & Polly       │     │     Amazon S3              │
        │   (Hindi/English Voice I/O)       │     │  (NGO Verification Docs)   │
        └───────────────────────────────────┘     └────────────────────────────┘
                                                               │
                                                  ┌────────────▼───────────────┐
                                                  │  EventBridge + SNS +       │
                                                  │  CloudWatch + AWS IAM      │
                                                  └────────────────────────────┘
```

### 🔑 **Key Architecture Decisions**

| Decision | Why |
| --- | --- |
| **Agent Suggests, Backend Enforces** | The Strands Agent only extracts fields and recommends matches; deterministic Lambda rules mutate stock so AI can never hallucinate or corrupt inventory |
| **DynamoDB Transactions & Conditional Writes** | Prevents double-reservation of NGO stock and guarantees single-winner volunteer task claims (`409` on conflict) |
| **Amazon Bedrock + Strands Agents** | Structured tool orchestration for Hindi/Hinglish/English request parsing, missing-field follow-ups, and explainable match reasons |
| **Amazon Cognito RBAC + Least-Privilege IAM** | Enforces strict separation between Requesters, NGOs, Volunteers, and Admins; hides contact details outside active handlers |
| **Serverless Pay-Per-Use Stack** | Amplify + API Gateway + Lambda + DynamoDB minimizes idle cost and scales automatically during cold-wave spikes |

### 🔌 **Core API Contract**

| Endpoint | Purpose | Key Payload / Outcome |
| --- | --- | --- |
| `POST /agent/parse` | Parse Hindi/Hinglish/English message | `message, language` → `item, quantity, location, urgency, missing_fields` |
| `POST /requests` | Save a confirmed relief request | `item, quantity, location, urgency` |
| `GET /requests?status=` | List requests filtered by role or status | `status`, `requesterId` or `orgId` |
| `GET /matches/{requestId}` | Suggest centres by stock & distance | `centres[]`, `shortage` |
| `POST /requests/{id}/approve` | NGO approves & reserves stock | `orgId, quantity` (atomic reservation) |
| `POST /requests/{id}/decline` | NGO declines; returns to matching | `reason` |
| `POST /tasks/{id}/claim` | Volunteer claims delivery task | `volunteerId` → `200 OK` or `409 Already Claimed` |
| `POST /tasks/{id}/status` | Update delivery progress | `status` (`in_transit` / `completed`) |
| `PATCH /requests/{id}` | Adjust quantity mid-route | `newQuantity` → adjusts reservation automatically |
| `GET / PUT /inventory` | NGO reads or updates stock | `type, available, reserved, distributed` |

---

<div align="center">
  <img src="https://user-images.githubusercontent.com/74038190/212284158-e840e285-664b-44d7-b79b-e264b5e54825.gif" width="400">
</div>

## 🛠️ **Tech Stack**

<div align="center">

| Category | Technologies |
| --- | --- |
| **Frontend** | Next.js 16, React 19, TypeScript 5, Tailwind CSS 4 |
| **Frontend Hosting** | AWS Amplify |
| **Authentication** | Amazon Cognito (Role-based sign-in) |
| **Backend & APIs** | AWS Lambda, Amazon API Gateway (Node.js / Python) |
| **Agentic AI** | Amazon Bedrock, Strands Agents |
| **Voice (Optional)** | Amazon Transcribe, Amazon Polly |
| **Database & Storage** | Amazon DynamoDB (Transactions & Conditional Writes), Amazon S3 |
| **Automation & Alerts** | Amazon EventBridge, Amazon SNS |
| **Observability & Security** | Amazon CloudWatch, AWS IAM (Least Privilege) |
| **CI/CD** | GitHub Actions |

</div>

---

<div align="center">
  <img src="https://user-images.githubusercontent.com/74038190/212284115-f47cd8ff-2ffb-4b04-b5bf-4d1c14c0247f.gif" width="1000">
</div>

## 📁 **Project Structure**

```text
SheetSetu-AI/
├── frontend/                     # Next.js 16 + TypeScript + Tailwind CSS web app
│   ├── app/                      # App Router screens (layout, pages, global styles)
│   ├── public/                   # Static icons and assets
│   ├── next.config.ts
│   ├── tsconfig.json
│   └── package.json
│
├── backend/                      # Serverless APIs, Lambda handlers & AI agents
│   ├── agents/                   # Amazon Bedrock + Strands orchestrator & tools
│   ├── config/                   # AWS SDK, DynamoDB & Cognito configuration
│   ├── controllers/              # Request, inventory, matching & claim logic
│   ├── lambdas/                  # AWS Lambda entrypoints for API Gateway
│   ├── services/                 # Transactions, notifications & validation rules
│   ├── package.json
│   └── requirements.txt
│
├── docs/                         # Project Brief & Two-Member Team Work Plan PDFs
│   ├── SheetSetu AI Project Brief.pdf
│   └── SheetSetu_AI_Team_Work_Plan.pdf
│
├── .github/
│   └── workflows/                # CI/CD automation pipelines
│
├── .gitignore
└── Readme.md
```

---

<div align="center">
  <img src="https://user-images.githubusercontent.com/74038190/212284115-f47cd8ff-2ffb-4b04-b5bf-4d1c14c0247f.gif" width="1000">
</div>

## ⚙️ **Installation & Local Setup**

Follow these steps to run **SheetSetu AI** locally.

### 1. Clone the Repository

```bash
git clone https://github.com/Divyansh8843/AWS_Winter_Hacks_Tech-Titans.git
cd AWS_Winter_Hacks_Tech-Titans
```

### 2. Configure Environment Variables

Create local `.env` files (never commit real credentials—`.env*` is ignored by `.gitignore`):

**`frontend/.env`**

```env
VITE_API_BASE_URL=https://t1alj8tq43.execute-api.ap-south-1.amazonaws.com
VITE_USE_MOCK=false
VITE_AWS_REGION=ap-south-1
VITE_COGNITO_USER_POOL_ID=ap-south-1_6tmeBNFp8
VITE_COGNITO_CLIENT_ID=581rkt2dd0dfcand622iadspkt
```

**`backend/.env`**

```env
AWS_REGION=ap-south-1
BEDROCK_MODEL_ID=anthropic.claude-3-5-sonnet-20241022-v2:0
DYNAMODB_USERS_TABLE=SheetSetu_Users
DYNAMODB_ORGS_TABLE=SheetSetu_Organisations
DYNAMODB_RESOURCES_TABLE=SheetSetu_Resources
DYNAMODB_REQUESTS_TABLE=SheetSetu_Requests
DYNAMODB_ASSIGNMENTS_TABLE=SheetSetu_Assignments
S3_DOCS_BUCKET=sheetsetu-verification-docs
```

### 3. Start the Frontend (`frontend/`)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

### 4. Set Up the Backend (`backend/`)

```bash
cd ../backend
npm install

# If using Python Lambda / Strands Agents:
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1
# macOS/Linux:        source .venv/bin/activate
pip install -r requirements.txt
```

---

<div align="center">
  <img src="https://user-images.githubusercontent.com/74038190/212284115-f47cd8ff-2ffb-4b04-b5bf-4d1c14c0247f.gif" width="1000">
</div>

## 🌐 **Live Submission Links**

- **Frontend:** https://main.dyjszfbb28jve.amplifyapp.com
- **Login:** https://main.dyjszfbb28jve.amplifyapp.com/login
- **Signup:** https://main.dyjszfbb28jve.amplifyapp.com/signup
- **Live API:** https://t1alj8tq43.execute-api.ap-south-1.amazonaws.com
- **Repository:** https://github.com/Divyansh8843/AWS_Winter_Hacks_Tech-Titans

### **Demo Accounts**

Use password `SheetSetu!2026` privately for testing:

| Role | Cognito username |
|---|---|
| Requester | `requester@example.com` |
| NGO | `ngo@example.com` |
| Volunteer | `volunteer@example.com` |
| Admin | `admin@example.com` |

## 🧪 **Verification Checklist & Guardrails**

Core edge cases verified across the vertical slice:

- ✅ **Missing Location:** Assistant detects missing location and asks the user before saving.
- ✅ **Partial Match / Shortage:** When an NGO has 30 blankets for a request of 40, a partial match and shortage are clearly surfaced.
- ✅ **Concurrent Volunteer Claim:** Two volunteers claiming simultaneously results in one success (`200`) and one `409 Already Claimed`.
- ✅ **Mid-Route Quantity Change:** Reducing a 40-blanket delivery to 25 returns 15 blankets to `available` stock.
- ✅ **Volunteer Cancel / NGO Decline:** Reopens the task or returns the request to matching while releasing reserved stock.
- ✅ **Unverified Organisations & Duplicates:** Unverified NGOs are excluded from provider matches; duplicate requests are flagged for admin review.
- ✅ **Profile:** Signed-in users can edit display name, phone, organisation, and profile image.
- ✅ **Theme:** Light/dark preference persists across reloads.
- ✅ **Navigation:** Pre-login links open landing sections; signed-in links follow the user's role.
- ✅ **Signup:** Public signup collects full name, email, password, and role, then requires Cognito email verification.

### **Complete 0-to-100 Test**

```bash
cd backend
powershell -ExecutionPolicy Bypass -File scripts/submission-smoke-test.ps1
```

The smoke test validates health, live inventory, matched creation, NGO approval, volunteer claim, in-transit status, completion, and HTTP `409` duplicate-claim protection.

### **Browser Test Sequence**

1. Open `/`, verify Hero, How It Works, Features, Get Started, and footer.
2. Open `/login`, select each role, and verify its role-specific dashboard redirect.
3. Open `/signup`, select a role, submit full name/email/password, and verify the email confirmation step.
4. Create a multilingual request in `/request`.
5. Approve it in `/ngo` and confirm stock reservation.
6. Claim and update it in `/volunteer`.
7. Confirm completion and distributed stock in `/admin` and `/status`.
8. Open `/profile`, upload an image, edit details, and switch themes.

> [!IMPORTANT]
> **Safety & Demo Notice:** Demonstration NGOs and inventory entries are clearly labelled as demo data. **SheetSetu AI is not an emergency service—for danger to life, please call `112`.** No photos or identity documents of people in need are collected, and voice audio is deleted immediately after transcription.

---

## 🗺️ **Roadmap**

- 🌍 Expansion to more Indian cities and regional languages
- 🌡️ Integration with official cold-wave alerts and public night-shelter directories
- 📶 Offline-friendly request capture for low-connectivity zones
- 📊 Winter demand forecasting using **Amazon SageMaker**
- 🤝 Onboarding verified NGO and municipal community partnerships across India

---

<div align="center">
  <img src="https://user-images.githubusercontent.com/74038190/212284115-f47cd8ff-2ffb-4b04-b5bf-4d1c14c0247f.gif" width="1000">
</div>

## 👥 **Team**

- **Divyansh Agrawal**
- **Vanapalli Lakshmi Sai Sri**

## 🤝 **Contributing**

Contributions, issues, and feature requests are welcome!

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

---

<div align="center">
  <img src="https://user-images.githubusercontent.com/74038190/212284158-e840e285-664b-44d7-b79b-e264b5e54825.gif" width="400">
</div>

## 📄 **License**

Built by **Team Tech-Titans** for **AWS Winter Hacks 2026**. Licensed under the **ISC License** (see `backend/package.json`).

---

<div align="center">
  <h3>🌟 Star this repository if you support connecting winter relief faster! 🌟</h3>
  <img src="https://forthebadge.com/images/badges/built-with-love.svg" alt="Built with Love">
  <img src="https://forthebadge.com/images/badges/made-with-python.svg" alt="Made with Python">
  <br>
  <img src="https://user-images.githubusercontent.com/74038190/212284100-561aa473-3905-4a80-b561-0d28506553ee.gif" width="700">
</div>

