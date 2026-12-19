/**
 * Day 2–4 end-to-end verification (Member B checklist).
 *
 *   npm run test:flow
 */

const { memoryStore } = require('../services/memoryStore');
const agent = require('../controllers/agentController');
const requests = require('../controllers/requestsController');
const matches = require('../controllers/matchesController');
const tasks = require('../controllers/tasksController');
const inventory = require('../controllers/inventoryController');
const admin = require('../controllers/adminController');

function assert(cond, msg) {
  if (!cond) throw new Error(`FAIL: ${msg}`);
}

async function call(handler, event) {
  return await handler(event);
}

function section(title) {
  console.log(`\n== ${title}`);
}

async function main() {
  memoryStore.reset();
  let passed = 0;

  section('Location missing → assistant asks');
  {
    const r = await call(agent.parseAgent, {
      body: { message: 'हमें 40 कंबल चाहिए' },
    });
    assert(r.statusCode === 200, 'parse ok');
    assert(r.body.missing_fields.includes('location'), 'location missing');
    console.log('  OK missing_fields:', r.body.missing_fields);
    passed++;
  }

  section('Agent coordinate + tools guardrail');
  {
    const c = await call(agent.coordinateAgent, {
      body: {
        message: 'Please 25 jackets chahiye Lashkar night shelter ke liye urgently',
      },
    });
    assert(c.statusCode === 200, 'coordinate ok');
    assert(c.body.draft.item === 'jacket', 'jacket');
    assert(c.body.match && c.body.match.centres.length > 0, 'has centres');
    assert(c.body.priority && c.body.priority.suggestionOnly, 'priority suggestion');
    const forbidden = await call(agent.invokeAgentTool, {
      body: { tool: 'write_stock', args: {} },
    });
    assert(forbidden.statusCode === 403, 'write tool forbidden');
    console.log('  OK coordinate + write guardrail');
    passed++;
  }

  section('Shortage / partial match (need 40, Asha has 30)');
  {
    memoryStore.reset();
    const created = await call(requests.createRequest, {
      body: {
        item: 'blanket',
        quantity: 40,
        location: {
          lat: 26.2124,
          lng: 78.1772,
          label: 'Lashkar shelter',
          city: 'Gwalior',
        },
        urgency: 'high',
        requesterId: 'user-requester-1',
      },
    });
    assert(created.statusCode === 201, 'created');
    assert(created.body.priority, 'priority attached');
    const requestId = created.body.request.id;

    const m = await call(matches.getMatches, {
      pathParameters: { requestId },
    });
    const asha = m.body.centres.find((c) => c.organisationId === 'ngo-shelter-aid');
    assert(asha && asha.partial && asha.shortage === 10, 'Asha partial shortage 10');
    assert(m.body.priority, 'match includes priority reason');
    console.log('  OK Asha partial + priority');
    passed++;
  }

  section('Approve → double claim (only one wins)');
  let taskId;
  let requestId;
  {
    memoryStore.reset();
    const created = await call(requests.createRequest, {
      body: {
        item: 'blanket',
        quantity: 40,
        location: {
          lat: 26.2183,
          lng: 78.1828,
          label: 'Thatipur shelter',
          city: 'Gwalior',
        },
        urgency: 'high',
        requesterId: 'user-requester-1',
      },
    });
    requestId = created.body.request.id;

    const approved = await call(requests.approveRequest, {
      pathParameters: { id: requestId },
      body: { orgId: 'ngo-gwalior-relief', quantity: 40 },
    });
    assert(approved.statusCode === 200, 'approve ok');
    assert(approved.body.resource.available === 60, '100-40=60 available');
    assert(approved.body.resource.reserved === 40, '40 reserved');
    assert(approved.body.notifications?.length >= 1, 'notifications fired');
    taskId = approved.body.assignment.id;
    console.log('  OK reserved + notifications');

    const claim1 = await call(tasks.claimTask, {
      pathParameters: { id: taskId },
      body: { volunteerId: 'user-vol-1' },
    });
    assert(claim1.statusCode === 200, 'first claim wins');

    const claim2 = await call(tasks.claimTask, {
      pathParameters: { id: taskId },
      body: { volunteerId: 'user-vol-2' },
    });
    assert(claim2.statusCode === 409, 'second claim 409');
    console.log('  OK claim race: 200 then 409');
    passed++;
  }

  section('Quantity change mid-route 40 → 25');
  {
    const patched = await call(requests.patchRequest, {
      pathParameters: { id: requestId },
      body: { newQuantity: 25 },
    });
    assert(patched.statusCode === 200, 'patch ok');
    const inv = await call(inventory.getInventory, {
      queryStringParameters: { orgId: 'ngo-gwalior-relief', type: 'blanket' },
    });
    const blanket = inv.body.inventory.find((r) => r.type === 'blanket');
    assert(blanket.reserved === 25, `reserved 25 got ${blanket.reserved}`);
    assert(blanket.available === 75, `available 75 got ${blanket.available}`);
    console.log('  OK available=75 reserved=25');
    passed++;
  }

  section('In transit → completed (distributed)');
  {
    const transit = await call(tasks.updateTaskStatus, {
      pathParameters: { id: taskId },
      body: { status: 'in_transit' },
    });
    assert(transit.statusCode === 200, 'in_transit');

    const done = await call(tasks.updateTaskStatus, {
      pathParameters: { id: taskId },
      body: { status: 'completed' },
    });
    assert(done.statusCode === 200, 'completed');
    assert(done.body.resource.distributed === 25, `distributed 25 got ${done.body.resource.distributed}`);
    assert(done.body.resource.reserved === 0, `reserved 0 got ${done.body.resource.reserved}`);
    assert(done.body.notification, 'completion notification');
    console.log('  OK distributed=25 reserved=0 + notify');
    passed++;
  }

  section('Volunteer cancel → task reopens');
  {
    memoryStore.reset();
    const created = await call(requests.createRequest, {
      body: {
        item: 'jacket',
        quantity: 10,
        location: {
          lat: 26.2183,
          lng: 78.1828,
          label: 'Thatipur',
          city: 'Gwalior',
        },
        urgency: 'medium',
        requesterId: 'user-requester-1',
      },
    });
    const approved = await call(requests.approveRequest, {
      pathParameters: { id: created.body.request.id },
      body: { orgId: 'ngo-gwalior-relief' },
    });
    const tid = approved.body.assignment.id;
    await call(tasks.claimTask, {
      pathParameters: { id: tid },
      body: { volunteerId: 'user-vol-1' },
    });
    const cancelled = await call(tasks.updateTaskStatus, {
      pathParameters: { id: tid },
      body: { status: 'cancelled' },
    });
    assert(cancelled.body.assignment.status === 'open', 'reopened');
    console.log('  OK task reopened');
    passed++;
  }

  section('NGO decline → back to matching');
  {
    memoryStore.reset();
    const created = await call(requests.createRequest, {
      body: {
        item: 'sweater',
        quantity: 5,
        location: {
          lat: 26.2183,
          lng: 78.1828,
          label: 'Thatipur',
          city: 'Gwalior',
        },
        urgency: 'low',
        requesterId: 'user-requester-1',
      },
    });
    const declined = await call(requests.declineRequest, {
      pathParameters: { id: created.body.request.id },
      body: { reason: 'cannot fulfill today' },
    });
    assert(declined.body.request.status === 'matched', 'back to matched');
    console.log('  OK declined → matched');
    passed++;
  }

  section('Unverified organisation excluded');
  {
    memoryStore.reset();
    const created = await call(requests.createRequest, {
      body: {
        item: 'blanket',
        quantity: 10,
        location: { lat: 26.205, lng: 78.19, label: 'Morar', city: 'Gwalior' },
        urgency: 'medium',
        requesterId: 'user-requester-1',
      },
    });
    const m = await call(matches.getMatches, {
      pathParameters: { requestId: created.body.request.id },
    });
    const uv = m.body.centres.find((c) => c.organisationId === 'ngo-unverified-x');
    assert(!uv, 'unverified not listed');
    console.log('  OK unverified excluded');
    passed++;
  }

  section('Request cancel releases reserved stock');
  {
    memoryStore.reset();
    const created = await call(requests.createRequest, {
      body: {
        item: 'blanket',
        quantity: 40,
        location: {
          lat: 26.2183,
          lng: 78.1828,
          label: 'Thatipur',
          city: 'Gwalior',
        },
        urgency: 'high',
        requesterId: 'user-requester-1',
      },
    });
    await call(requests.approveRequest, {
      pathParameters: { id: created.body.request.id },
      body: { orgId: 'ngo-gwalior-relief', quantity: 40 },
    });
    const cancelled = await call(requests.cancelRequest, {
      pathParameters: { id: created.body.request.id },
      body: {},
    });
    assert(cancelled.body.request.status === 'cancelled', 'cancelled');
    const inv = await call(inventory.getInventory, {
      queryStringParameters: { orgId: 'ngo-gwalior-relief', type: 'blanket' },
    });
    const blanket = inv.body.inventory.find((r) => r.type === 'blanket');
    assert(blanket.available === 100, `stock restored got ${blanket.available}`);
    console.log('  OK stock restored to 100');
    passed++;
  }

  section('Duplicate flag + admin overview');
  {
    memoryStore.reset();
    const body = {
      item: 'blanket',
      quantity: 15,
      location: { lat: 26.2183, lng: 78.1828, label: 'Dup Shelter', city: 'Gwalior' },
      urgency: 'medium',
      requesterId: 'user-requester-1',
    };
    await call(requests.createRequest, { body });
    const dup = await call(requests.createRequest, { body });
    assert(dup.body.request.duplicateFlag === true, 'duplicate flagged');
    const overview = await call(admin.adminOverview, {});
    assert(overview.body.summary.duplicateCount >= 1, 'admin sees duplicates');
    assert(overview.body.safetyNotice.includes('112'), '112 notice');
    console.log('  OK duplicate + admin');
    passed++;
  }

  console.log(`\nAll ${passed} Day 2–4 checks passed.\n`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
