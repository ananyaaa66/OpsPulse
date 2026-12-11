const {
  assertValidIncidentTransition,
} = require('../../src/services/incident.service');
const { ConflictError } = require('../../src/utils/errors');

describe('Incident Lifecycle State Machine', () => {
  it.each([
    ['open', 'investigating'],
    ['open', 'mitigated'],
    ['open', 'resolved'],
    ['investigating', 'open'],
    ['investigating', 'mitigated'],
    ['investigating', 'resolved'],
    ['mitigated', 'investigating'],
    ['mitigated', 'resolved'],
    ['resolved', 'investigating'],
  ])('allows transition from %s to %s', (from, to) => {
    expect(() => assertValidIncidentTransition(from, to)).not.toThrow();
  });

  it.each([
    ['open', 'open'],
    ['investigating', 'investigating'],
    ['mitigated', 'open'],
    ['mitigated', 'mitigated'],
    ['resolved', 'open'],
    ['resolved', 'mitigated'],
    ['resolved', 'resolved'],
  ])('rejects invalid transition from %s to %s with ConflictError', (from, to) => {
    expect(() => assertValidIncidentTransition(from, to)).toThrow(ConflictError);
  });
});
