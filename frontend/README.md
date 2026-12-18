Tagline: Har Zaroorat Tak, Sahi Samay Par Madad.

SheetSetu AI is a multilingual, agentic winter relief coordination platform built for AWS Winter Hacks 2026 (Blanket Run theme). During severe cold waves, vulnerable citizens and shelters urgently need blankets, jackets, sweaters, and winter kits—yet available stock is often trapped in isolated spreadsheets and WhatsApp groups. SheetSetu AI bridges that gap by turning natural-language Hindi, Hinglish, and English requests into structured, trackable, and safely allocated relief deliveries.

Built on a serverless AWS architecture powered by Amazon Bedrock, Strands Agents, AWS Lambda, Amazon DynamoDB, and Next.js on AWS Amplify, the system keeps humans in complete control: the AI agent extracts and suggests, while deterministic backend rules and verified NGOs approve and update stock.

✨ Key Highlights
🗣️ Multilingual Intake (Hindi / Hinglish / English) — Citizens, shelters, or volunteers can submit requests in natural Hindi, Hinglish, or English (with optional voice support via Amazon Transcribe & Polly).
🤖 Human-in-the-Loop Agentic AI — A single orchestrating Strands Agent calls approved backend tools to extract items, quantities, locations, and urgency, then asks for confirmation before saving. AI never rejects a request or modifies stock directly.
🔒 Zero Double-Allocation — DynamoDB transactions (available → reserved → distributed) and conditional writes ensure stock is never over-allocated and only one volunteer can win a delivery claim (409 on race).
🔄 Full Request Lifecycle Tracking — Every request moves transparently through Submitted → Matched → Approved → Assigned → In Transit → Completed, with automatic stock release on decline or cancellation and mid-route quantity adjustments.
👥 4 Role-Based Portals — Tailored workflows for Requesters, NGOs / Relief Centres, Volunteers, and Administrators backed by Amazon Cognito.
🛡️ Privacy & Safety First — No photos or identity documents of people in need are collected, audio is deleted immediately after transcription, and exact contact/location details are restricted to handlers of that request.

🧩 The Problem
During cold waves, resources often exist, but need and supply remain disconnected. The 2011 Census counted 17,73,040 houseless people in India (PIB)—an older figure representing only one affected group.

Gap	Real-World Effect
Scattered Information	People do not know which nearby centre can help
Separate Inventory Records	One centre holds surplus while another runs out
Requests Over Calls & Chats	Urgent winter requests get buried or missed
No Shared Claim System	Two volunteers accidentally handle the same delivery
English-Only Forms	Many people cannot easily ask for help
No Status Updates	Requesters and NGOs never know whether help arrived
📍 Illustrative End-to-End Flow (Gwalior Scenario)
Stock Exists: An NGO in Gwalior has 100 blankets, 50 jackets, 30 sweaters, and 20 winter kits.
Request Arrives: A nearby shelter asks for 40 blankets in Hindi, Hinglish, or English.
Agent Extracts & Confirms: The AI assistant parses item, quantity, location, and urgency (asking if anything like location is missing) and lets the user confirm.
Smart Match: The system finds verified NGOs with sufficient stock and distance fit (showing partial matches and shortages if stock is low).
Atomic Approval: The NGO representative approves; 40 blankets move atomically from available to reserved.
Single-Winner Claim: Volunteers see the task; the first to accept claims it via a DynamoDB conditional write (any concurrent claim receives 409 Already Claimed).
Delivery Confirmed: The volunteer marks In Transit → the shelter confirms receipt (Completed) → the NGO's live inventory updates to 60 blankets available.

🎯 Features
Feature	Description
🗣️ Multilingual Assistant	Understands Hindi, Hinglish, and English requests and prompts for missing details
🎙️ Voice Access	Optional speech-to-text & audio replies via Amazon Transcribe and Amazon Polly
📦 Smart Inventory	Tracks available, reserved, and distributed stock with low-stock alerts
🎯 Resource Matching	Suggests verified centres by stock availability, distance, and shortage visibility
⚡ Priority Suggestions	Ranks requests by urgency, people affected, and wait time with transparent reasons
🚴 Safe Volunteer Claiming	Conditional DynamoDB writes guarantee one task goes to only one volunteer
🔁 Mid-Route Adjustments	Supports quantity updates mid-route, automatically returning unused stock
📍 Centre Discovery	Displays verified relief centres, contacts, and directions
🔔 Notifications & Reminders	EventBridge & SNS alerts for new requests, approvals, and pending deliveries
🛡️ Admin Control View	Verify organisations, review duplicate/suspicious flags, and track unmet needs
👥 User Roles
Role	Capabilities
Requester (Citizen / Shelter)	Submit requests in Hindi/Hinglish/English, find verified centres, confirm receipt, track status
NGO / Relief Centre	Manage live stock, approve or decline matched requests, track active deliveries
Volunteer	Set availability, claim open delivery tasks, update transit status, adjust mid-route quantities
Administrator	Verify NGOs, review flagged duplicate/suspicious requests, monitor unmet regional needs

☁️ Cloud Architecture
SheetSetu AI uses a serverless, event-driven AWS architecture designed for low latency, strict data consistency, and least-privilege security.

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
🔑 Key Architecture Decisions
Decision	Why
Agent Suggests, Backend Enforces	The Strands Agent only extracts fields and recommends matches; deterministic Lambda rules mutate stock so AI can never hallucinate or corrupt inventory
DynamoDB Transactions & Conditional Writes	Prevents double-reservation of NGO stock and guarantees single-winner volunteer task claims (409 on conflict)
Amazon Bedrock + Strands Agents	Structured tool orchestration for Hindi/Hinglish/English request parsing, missing-field follow-ups, and explainable match reasons
Amazon Cognito RBAC + Least-Privilege IAM	Enforces strict separation between Requesters, NGOs, Volunteers, and Admins; hides contact details outside active handlers
Serverless Pay-Per-Use Stack	Amplify + API Gateway + Lambda + DynamoDB minimizes idle cost and scales automatically during cold-wave spikes
🔌 Core API Contract
Endpoint	Purpose	Key Payload / Outcome
POST /agent/parse	Parse Hindi/Hinglish/English message	message, language → item, quantity, location, urgency, missing_fields
POST /requests	Save a confirmed relief request	item, quantity, location, urgency
GET /requests?status=	List requests filtered by role or status	status, requesterId or orgId
GET /matches/{requestId}	Suggest centres by stock & distance	centres[], shortage
POST /requests/{id}/approve	NGO approves & reserves stock	orgId, quantity (atomic reservation)
POST /requests/{id}/decline	NGO declines; returns to matching	reason
POST /tasks/{id}/claim	Volunteer claims delivery task	volunteerId → 200 OK or 409 Already Claimed
POST /tasks/{id}/status	Update delivery progress	status (in_transit / completed)
PATCH /requests/{id}	Adjust quantity mid-route	newQuantity → adjusts reservation automatically
GET / PUT /inventory	NGO reads or updates stock	type, available, reserved, distributed

🛠️ Tech Stack
Category	Technologies
Frontend	Next.js 16, React 19, TypeScript 5, Tailwind CSS 4
Frontend Hosting	AWS Amplify
Authentication	Amazon Cognito (Role-based sign-in)
Backend & APIs	AWS Lambda, Amazon API Gateway (Node.js / Python)
Agentic AI	Amazon Bedrock, Strands Agents
Voice (Optional)	Amazon Transcribe, Amazon Polly
Database & Storage	Amazon DynamoDB (Transactions & Conditional Writes), Amazon S3
Automation & Alerts	Amazon EventBridge, Amazon SNS
Observability & Security	Amazon CloudWatch, AWS IAM (Least Privilege)
CI/CD	GitHub Actions

📁 Project Structure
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

⚙️ Installation & Local Setup
Follow these steps to run SheetSetu AI locally.

1. Clone the Repository
git clone https://github.com/Divyansh8843/AWS_Winter_Hacks_Tech-Titans.git
cd AWS_Winter_Hacks_Tech-Titans
2. Configure Environment Variables
Create local .env files (never commit real credentials—.env* is ignored by .gitignore):

frontend/.env.local

NEXT_PUBLIC_API_BASE_URL=http://localhost:4000
NEXT_PUBLIC_AWS_REGION=ap-south-1
NEXT_PUBLIC_COGNITO_USER_POOL_ID=your_user_pool_id
NEXT_PUBLIC_COGNITO_CLIENT_ID=your_cognito_client_id
backend/.env

AWS_REGION=ap-south-1
BEDROCK_MODEL_ID=anthropic.claude-3-5-sonnet-20241022-v2:0
DYNAMODB_USERS_TABLE=SheetSetu_Users
DYNAMODB_ORGS_TABLE=SheetSetu_Organisations
DYNAMODB_RESOURCES_TABLE=SheetSetu_Resources
DYNAMODB_REQUESTS_TABLE=SheetSetu_Requests
DYNAMODB_ASSIGNMENTS_TABLE=SheetSetu_Assignments
S3_DOCS_BUCKET=sheetsetu-verification-docs
3. Start the Frontend (frontend/)
cd frontend
npm install
npm run dev
Open http://localhost:3000 in your browser.

4. Set Up the Backend (backend/)
cd ../backend
npm install

# If using Python Lambda / Strands Agents:
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1
# macOS/Linux:        source .venv/bin/activate
pip install -r requirements.txt

🧪 Verification Checklist & Guardrails
Core edge cases verified across the vertical slice:

✅ Missing Location: Assistant detects missing location and asks the user before saving.
✅ Partial Match / Shortage: When an NGO has 30 blankets for a request of 40, a partial match and shortage are clearly surfaced.
✅ Concurrent Volunteer Claim: Two volunteers claiming simultaneously results in one success (200) and one 409 Already Claimed.
✅ Mid-Route Quantity Change: Reducing a 40-blanket delivery to 25 returns 15 blankets to available stock.
✅ Volunteer Cancel / NGO Decline: Reopens the task or returns the request to matching while releasing reserved stock.
✅ Unverified Organisations & Duplicates: Unverified NGOs are excluded from provider matches; duplicate requests are flagged for admin review.
Important

Safety & Demo Notice: Demonstration NGOs and inventory entries are clearly labelled as demo data. SheetSetu AI is not an emergency service—for danger to life, please call 112. No photos or identity documents of people in need are collected, and voice audio is deleted immediately after transcription.

🗺️ Roadmap
🌍 Expansion to more Indian cities and regional languages
🌡️ Integration with official cold-wave alerts and public night-shelter directories
📶 Offline-friendly request capture for low-connectivity zones
📊 Winter demand forecasting using Amazon SageMaker
🤝 Onboarding verified NGO and municipal community partnerships across India

🤝 Contributing
Contributions, issues, and feature requests are welcome!

Fork the repository
Create your feature branch (git checkout -b feature/AmazingFeature)
Commit your changes (git commit -m 'Add some AmazingFeature')
Push to the branch (git push origin feature/AmazingFeature)
Open a Pull Request
  
