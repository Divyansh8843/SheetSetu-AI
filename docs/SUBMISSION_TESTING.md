# SheetSetu AI — Submission Testing Guide

## Exact 0-to-100 submission test

Use this order from a clean browser session. Sign in and sign out as needed.

### 0. Preflight

1. Open the live app: https://main.dyjszfbb28jve.amplifyapp.com
2. Confirm the hero image loads and the page shows live partner/stock values.
3. Confirm the footer shows both team members and the GitHub link.
4. Confirm Home, How it works, Features, and Get Started links scroll to the correct sections.
5. Toggle dark/light theme and reload; the theme preference must remain selected.

### 10. Landing and role routing

1. Signed out, open the NGO role card.
2. Confirm `/login` opens with NGO preselected.
3. Repeat for requester, volunteer, and admin cards.
4. Confirm `/signup` allows role selection and collects full name, email, password, and role.
5. Confirm the signup page has no demo credential shortcut buttons.

### 20. Cognito authentication

1. Sign in with `requester@example.com` and password `SheetSetu!2026`.
2. Confirm redirect to `/request`.
3. Sign out and verify `/ngo`, `/volunteer`, `/admin` are protected for wrong roles.
4. Sign in with all remaining demo accounts and confirm role routing:
   - NGO → `/ngo`
   - Volunteer → `/volunteer`
   - Admin → `/admin`

### 30. Request parsing

1. As requester, enter `Hume 40 kambal chahiye Gwalior shelter ke liye`.
2. Confirm item `blankets`, quantity `40`, location `Gwalior`, urgency `HIGH`, and missing fields `[]`.
3. Enter `मुझे जैकेट चाहिए`.
4. Confirm quantity and location are prompted as missing fields.
5. Confirm the AI agent never exposes a stock-write tool.

### 40. Request creation and matching

1. Submit the complete 40-blanket request.
2. Record the generated request ID.
3. Confirm status becomes `MATCHED` and a verified NGO is suggested.
4. Open `/matches/{requestId}` and confirm stock, shortage, and verified provider data.
5. Confirm an unverified organisation is excluded.

### 50. NGO approval and reserve

1. Sign in as NGO and open `/ngo`.
2. Approve the request.
3. Confirm status becomes `APPROVED`.
4. Confirm `available` decreases and `reserved` increases by the approved quantity.
5. Confirm an open volunteer task is created.

### 60. Single-winner volunteer claim

1. Sign in as volunteer.
2. Open `/volunteer` and claim the approved task.
3. Confirm status becomes `ASSIGNED`.
4. Open a second volunteer/session and try the same claim.
5. Confirm only one claim succeeds and the second receives HTTP `409`.

### 70. Mid-route and lifecycle transitions

1. Use `/requests/{id}` quantity update to reduce the remaining quantity.
2. Confirm the reservation and available stock adjust correctly.
3. Mark the task `IN_TRANSIT`.
4. Confirm requester status becomes `IN_TRANSIT`.
5. Confirm an invalid status or status from an incorrect lifecycle state is rejected.

### 80. Completion and cancellation

1. Mark the task `COMPLETED`.
2. Confirm status becomes `COMPLETED`, reserved becomes `0`, and distributed increases.
3. Open `/status/{requestId}` and confirm the full timeline.
4. Create a second approved request and test cancellation or decline.
5. Confirm reserved stock returns to `available` and the task closes/releases.

### 90. Profile and admin

1. Open `/profile`, upload an image below 2 MB, edit name/phone/organisation, and save.
2. Confirm the image and details persist after reload.
3. Confirm the navbar avatar opens profile and sign-out actions.
4. Switch to dark/light theme and reload.
5. Sign in as admin and verify requests, unmet needs, duplicates, and stock overview.

### 100. Submission evidence

1. Run the automated smoke test and save the PASS JSON.
2. Capture CloudWatch logs for health, approval, claim conflict, transit, and completion.
3. Capture DynamoDB inventory/request/assignment updates.
4. Record the 3-minute demo video.
5. Verify public repo, live app, and signed-out YouTube playback.

## Live endpoints

- Frontend: https://main.dyjszfbb28jve.amplifyapp.com
- Login: https://main.dyjszfbb28jve.amplifyapp.com/login
- API: https://t1alj8tq43.execute-api.ap-south-1.amazonaws.com
- AWS Region: ap-south-1

## Demo sign-in accounts

Use the team password supplied privately. Do not place the password in GitHub or public submission text.

| Role | Cognito username |
|---|---|
| Requester | requester@example.com |
| NGO | ngo@example.com |
| Volunteer | volunteer@example.com |
| Admin | admin@example.com |

## Browser test 1 — Request lifecycle

1. Open `/login` and sign in as the requester.
2. Open the chat and enter: `Hume 40 kambal chahiye Gwalior shelter ke liye`.
3. Confirm item, quantity, location, and urgency.
4. Submit and note the generated request ID.
5. Open `/status/<request-id>` and confirm the status moves through submitted/matched/approved/assigned/in transit/completed.

## Browser test 2 — NGO approval

1. Sign out and sign in as `ngo@example.com`.
2. Open `/ngo` and review live stock.
3. Approve a matched request.
4. Confirm available stock decreases and reserved stock increases.

## Browser test 3 — Volunteer claim

1. Sign out and sign in as `volunteer@example.com`.
2. Open `/volunteer` and claim an approved task.
3. Mark it in transit.
4. Mark it completed.
5. Confirm reserved stock becomes distributed and the requester status becomes completed.

## Browser test 4 — Duplicate claim

1. From `/volunteer`, click claim for an open task.
2. Repeat the claim from another volunteer session.
3. Only the first session must succeed. The second must show an already claimed/conflict result.

## Browser test 5 — Admin and matching

1. Sign out and sign in as `admin@example.com`.
2. Open `/admin` and confirm requests, unmet needs, duplicates, and stock are visible.
3. Confirm unverified organisations are excluded from matching.

## Automated API smoke test

Run from the backend folder:

```powershell
cd backend
powershell -ExecutionPolicy Bypass -File scripts/submission-smoke-test.ps1
```

The script checks API health, live inventory, creation, approval, assignment, in-transit, completion, and duplicate-claim conflict handling.

## AWS service test matrix

| Service | What to verify | Evidence |
|---|---|---|
| Amplify | Public frontend loads; assets and direct routes return 200 | `/`, `/login`, `/request`, `/ngo`, `/volunteer`, `/admin` |
| API Gateway | REST routes respond through the live HTTPS endpoint | `GET /health`, `GET /inventory`, `/requests`, `/tasks` |
| Lambda | Approval, claim, status, and inventory logic execute remotely | CloudWatch execution logs and smoke-test PASS output |
| DynamoDB | Requests, assignments, organisations, and stock persist across browser sessions | Same request ID and stock appear after refresh/reload |
| Cognito | Four demo users authenticate and receive custom roles | requester → `/request`, NGO → `/ngo`, volunteer → `/volunteer`, admin → `/admin` |
| SNS | Approved and completed notifications are published | SNS topic `SheetSetuAlerts` and Lambda notification logs |
| CloudWatch | Lambda errors and route executions are visible | Log group `/aws/lambda/SheetSetuApi` |
| CloudFormation | Infrastructure is deployed as an updateable serverless stack | Stack `sheetsetu-ai`, status `UPDATE_COMPLETE` |

## Complete feature test sequence

### Requester

1. Sign in as `requester@example.com`.
2. Enter Hindi, Hinglish, or English.
3. Verify missing fields are identified and confirmation is requested.
4. Submit a 40-blanket Gwalior request.
5. Verify a request ID and timeline are created.
6. Open the status tracker and refresh it.

### NGO

1. Sign in as `ngo@example.com`.
2. Open the live stock inventory.
3. Edit an available stock value and confirm it changes across sessions.
4. Approve a matched request.
5. Verify `available` decreases and `reserved` increases.
6. Decline a request and verify matching selects another eligible NGO.

### Volunteer

1. Sign in as `volunteer@example.com`.
2. Claim an approved task.
3. Verify one volunteer sees the assignment and another sees a conflict.
4. Mark the task in transit.
5. Mark the task completed.
6. Verify `reserved` becomes `0` and `distributed` increases.

### Admin

1. Sign in as `admin@example.com`.
2. Verify total requests, active dispatches, completed requests, unmet shortages, and duplicate flags.
3. Verify unverified organisations are not offered as matches.

## Edge cases to demonstrate

- Missing location prompts for additional information.
- Partial stock match displays shortage.
- Concurrent claims produce one success and one HTTP `409`.
- Quantity reduction below reservation returns unused stock to available.
- Quantity increase is rejected if the NGO cannot reserve it.
- Decline/cancel releases reserved stock.
- Volunteer cancellation reopens the task.
- Completed/cancelled requests cannot be claimed again.

## Submission evidence capture

Record under three minutes:

1. Live homepage and hero image.
2. Hindi/Hinglish request creation.
3. NGO approval and stock reservation.
4. Concurrent volunteer claim or HTTP `409` evidence.
5. In-transit and completion status.
6. Admin dashboard and DynamoDB-backed live refresh.

Do not disclose AWS access keys or Cognito passwords in the public repository or demo video.
