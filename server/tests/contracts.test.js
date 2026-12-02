import test from 'node:test';
import assert from 'node:assert/strict';

// Unit tests for contract state machine transitions (no DB needed)
var VALID_TRANSITIONS = {
  draft: ['in_review', 'cancelled'],
  in_review: ['draft', 'pending_acceptance', 'cancelled'],
  pending_acceptance: ['in_review', 'pending_signature', 'cancelled'],
  pending_signature: ['in_review', 'signed'],
  signed: ['active'],
  active: ['terminated'],
  terminated: [],
  cancelled: []
};

var TRANSITION_ROLES = {
  'draft->in_review': 'owner',
  'draft->cancelled': 'either',
  'in_review->draft': 'owner',
  'in_review->pending_acceptance': 'owner',
  'in_review->cancelled': 'either',
  'pending_acceptance->in_review': 'tenant',
  'pending_acceptance->pending_signature': 'tenant',
  'pending_acceptance->cancelled': 'either',
  'pending_signature->in_review': 'either',
  'pending_signature->signed': 'either',
  'signed->active': 'owner',
  'active->terminated': 'either'
};

function canTransition(from, to) {
  var allowed = VALID_TRANSITIONS[from] || [];
  return allowed.includes(to);
}

function checkRole(from, to, isOwner) {
  var key = from + '->' + to;
  var required = TRANSITION_ROLES[key];
  if (!required || required === 'either') return true;
  if (required === 'owner') return isOwner;
  return !isOwner;
}

// V5 §81: 7 valid states + cancelled
test('all 8 states defined', () => {
  var states = Object.keys(VALID_TRANSITIONS);
  assert.equal(states.length, 8);
  assert.ok(states.includes('draft'));
  assert.ok(states.includes('in_review'));
  assert.ok(states.includes('pending_acceptance'));
  assert.ok(states.includes('pending_signature'));
  assert.ok(states.includes('signed'));
  assert.ok(states.includes('active'));
  assert.ok(states.includes('terminated'));
  assert.ok(states.includes('cancelled'));
});

// Happy path: draft -> ... -> active
test('happy path: draft to active', () => {
  assert.ok(canTransition('draft', 'in_review'));
  assert.ok(canTransition('in_review', 'pending_acceptance'));
  assert.ok(canTransition('pending_acceptance', 'pending_signature'));
  assert.ok(canTransition('pending_signature', 'signed'));
  assert.ok(canTransition('signed', 'active'));
});

// Terminal states have no outgoing transitions
test('terminated is terminal', () => {
  assert.equal(VALID_TRANSITIONS.terminated.length, 0);
});

test('cancelled is terminal', () => {
  assert.equal(VALID_TRANSITIONS.cancelled.length, 0);
});

// Invalid transitions blocked
test('draft cannot go directly to signed', () => {
  assert.ok(!canTransition('draft', 'signed'));
});

test('draft cannot go directly to active', () => {
  assert.ok(!canTransition('draft', 'active'));
});

test('active cannot go back to draft', () => {
  assert.ok(!canTransition('active', 'draft'));
});

test('signed cannot be cancelled', () => {
  assert.ok(!canTransition('signed', 'cancelled'));
});

// Role guards
test('only owner can send draft to in_review', () => {
  assert.ok(checkRole('draft', 'in_review', true));
  assert.ok(!checkRole('draft', 'in_review', false));
});

test('only tenant can accept (pending_acceptance to pending_signature)', () => {
  assert.ok(checkRole('pending_acceptance', 'pending_signature', false));
  assert.ok(!checkRole('pending_acceptance', 'pending_signature', true));
});

test('only owner can activate signed contract', () => {
  assert.ok(checkRole('signed', 'active', true));
  assert.ok(!checkRole('signed', 'active', false));
});

test('either party can cancel from draft', () => {
  assert.ok(checkRole('draft', 'cancelled', true));
  assert.ok(checkRole('draft', 'cancelled', false));
});

test('either party can terminate active', () => {
  assert.ok(checkRole('active', 'terminated', true));
  assert.ok(checkRole('active', 'terminated', false));
});

// Revision loop
test('in_review can go back to draft', () => {
  assert.ok(canTransition('in_review', 'draft'));
});

test('pending_acceptance can go back to in_review', () => {
  assert.ok(canTransition('pending_acceptance', 'in_review'));
});

test('pending_signature can go back to in_review', () => {
  assert.ok(canTransition('pending_signature', 'in_review'));
});
