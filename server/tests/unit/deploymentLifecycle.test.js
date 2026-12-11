const {
  assertValidDeploymentTransition,
} = require('../../src/services/deployment.service');
const { ConflictError } = require('../../src/utils/errors');

describe('Deployment Lifecycle State Machine', () => {
  it.each([
    ['pending', 'in_progress'],
    ['pending', 'failed'],
    ['in_progress', 'succeeded'],
    ['in_progress', 'failed'],
    ['succeeded', 'rolled_back'],
    ['failed', 'rolled_back'],
  ])('allows transition from %s to %s', (from, to) => {
    expect(() => assertValidDeploymentTransition(from, to)).not.toThrow();
  });

  it.each([
    ['pending', 'succeeded'],
    ['pending', 'rolled_back'],
    ['pending', 'pending'],
    ['in_progress', 'pending'],
    ['in_progress', 'rolled_back'],
    ['succeeded', 'in_progress'],
    ['succeeded', 'failed'],
    ['failed', 'succeeded'],
    ['rolled_back', 'pending'],
    ['rolled_back', 'in_progress'],
    ['rolled_back', 'succeeded'],
  ])('rejects invalid transition from %s to %s with ConflictError', (from, to) => {
    expect(() => assertValidDeploymentTransition(from, to)).toThrow(ConflictError);
  });
});
