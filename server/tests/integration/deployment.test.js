const mongoose = require('mongoose');
const request = require('supertest');
const { app } = require('../../src/app');

async function registerAndCreateService(userOverrides = {}, serviceOverrides = {}) {
  const agent = request.agent(app);
  const authRes = await agent.post('/api/auth/register').send({
    name: userOverrides.name || 'Release Engineer',
    email: userOverrides.email || 'release@opspulse.dev',
    password: userOverrides.password || 'StrongPass123',
  });

  const serviceRes = await agent.post('/api/services').send({
    name: serviceOverrides.name || 'checkout-api',
    environment: serviceOverrides.environment || 'production',
    owner: serviceOverrides.owner || 'Checkout Team',
  });

  return {
    agent,
    user: authRes.body.data.user,
    service: serviceRes.body.data.service,
  };
}

describe('Deployments API (/api/deployments)', () => {
  describe('Authentication Enforcement', () => {
    it('rejects unauthenticated requests with 401', async () => {
      const id = new mongoose.Types.ObjectId().toString();

      const responses = await Promise.all([
        request(app).get('/api/deployments'),
        request(app).post('/api/deployments').send({}),
        request(app).get(`/api/deployments/${id}`),
        request(app).patch(`/api/deployments/${id}/status`).send({ status: 'in_progress' }),
      ]);

      for (const res of responses) {
        expect(res.status).toBe(401);
        expect(res.body.error.code).toBe('AUTH_REQUIRED');
      }
    });
  });

  describe('POST /api/deployments', () => {
    it('creates a pending deployment for an owned service and prevents deleting that service', async () => {
      const { agent, user, service } = await registerAndCreateService();

      const res = await agent.post('/api/deployments').send({
        serviceId: service.id,
        version: 'v2.4.0',
        environment: 'production',
        releaseNotes: 'Enable idempotency keys on checkout.',
      });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.deployment).toMatchObject({
        ownerId: user.id,
        serviceId: service.id,
        version: 'v2.4.0',
        environment: 'production',
        status: 'pending',
        releaseNotes: 'Enable idempotency keys on checkout.',
        startedAt: null,
        completedAt: null,
        rolledBackAt: null,
        failureReason: '',
        rollbackReason: '',
        service: {
          id: service.id,
          name: service.name,
        },
      });

      const deleteServiceAttempt = await agent.delete(`/api/services/${service.id}`);
      expect(deleteServiceAttempt.status).toBe(409);
      expect(deleteServiceAttempt.body.error.code).toBe('SERVICE_HAS_DEPENDENCIES');
    });

    it('prevents creating a deployment referencing another user service (IDOR)', async () => {
      const { service: userAService } = await registerAndCreateService({
        email: 'owner-a@opspulse.dev',
      });
      const { agent: userBAgent } = await registerAndCreateService({
        email: 'user-b@opspulse.dev',
      });

      const res = await userBAgent.post('/api/deployments').send({
        serviceId: userAService.id,
        version: 'v1.0.0',
        environment: 'production',
      });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('SERVICE_NOT_FOUND');
    });

    it('rejects invalid deployment bodies and injected status/ownerId fields', async () => {
      const { agent, service } = await registerAndCreateService();

      const res = await agent.post('/api/deployments').send({
        serviceId: service.id,
        version: '',
        environment: 'invalid-env',
        status: 'succeeded',
        ownerId: new mongoose.Types.ObjectId().toString(),
      });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/deployments (Filters & Pagination)', () => {
    it('lists only current user deployments with service, environment, status filters and pagination', async () => {
      const { agent: agentA, service: serviceA1 } = await registerAndCreateService(
        { email: 'a@opspulse.dev' },
        { name: 'api-gateway' }
      );
      const serviceA2Res = await agentA.post('/api/services').send({
        name: 'worker-queue',
        environment: 'staging',
      });
      const serviceA2 = serviceA2Res.body.data.service;

      const { agent: agentB, service: serviceB } = await registerAndCreateService(
        { email: 'b@opspulse.dev' },
        { name: 'foreign-service' }
      );

      await agentB.post('/api/deployments').send({
        serviceId: serviceB.id,
        version: 'v9.9.9',
        environment: 'production',
      });

      const d1 = await agentA.post('/api/deployments').send({
        serviceId: serviceA1.id,
        version: 'v1.0.0',
        environment: 'production',
      });
      await agentA
        .patch(`/api/deployments/${d1.body.data.deployment.id}/status`)
        .send({ status: 'in_progress' });
      await agentA
        .patch(`/api/deployments/${d1.body.data.deployment.id}/status`)
        .send({ status: 'succeeded' });

      await agentA.post('/api/deployments').send({
        serviceId: serviceA1.id,
        version: 'v1.1.0',
        environment: 'staging',
      });
      await agentA.post('/api/deployments').send({
        serviceId: serviceA2.id,
        version: 'v2.0.0',
        environment: 'production',
      });

      const allRes = await agentA.get('/api/deployments');
      expect(allRes.status).toBe(200);
      expect(allRes.body.data.deployments).toHaveLength(3);

      const byServiceAndEnv = await agentA.get(
        `/api/deployments?serviceId=${serviceA1.id}&environment=production&status=succeeded`
      );
      expect(byServiceAndEnv.status).toBe(200);
      expect(byServiceAndEnv.body.data.deployments).toHaveLength(1);
      expect(byServiceAndEnv.body.data.deployments[0].version).toBe('v1.0.0');

      const paginated = await agentA.get('/api/deployments?page=2&limit=2');
      expect(paginated.status).toBe(200);
      expect(paginated.body.data.deployments).toHaveLength(1);
      expect(paginated.body.meta).toEqual({
        page: 2,
        limit: 2,
        total: 3,
        totalPages: 2,
      });
    });
  });

  describe('Lifecycle Transitions & Detail Validation', () => {
    it('executes full successful workflow pending -> in_progress -> succeeded -> rolled_back with timestamps', async () => {
      const { agent, service } = await registerAndCreateService();
      const created = await agent.post('/api/deployments').send({
        serviceId: service.id,
        version: 'v3.0.0',
        environment: 'production',
      });
      const deploymentId = created.body.data.deployment.id;

      const startRes = await agent
        .patch(`/api/deployments/${deploymentId}/status`)
        .send({ status: 'in_progress' });
      expect(startRes.status).toBe(200);
      expect(startRes.body.data.deployment.status).toBe('in_progress');
      expect(startRes.body.data.deployment.startedAt).not.toBeNull();
      expect(startRes.body.data.deployment.completedAt).toBeNull();

      const succeedRes = await agent
        .patch(`/api/deployments/${deploymentId}/status`)
        .send({ status: 'succeeded' });
      expect(succeedRes.status).toBe(200);
      expect(succeedRes.body.data.deployment.status).toBe('succeeded');
      expect(succeedRes.body.data.deployment.startedAt).toBe(
        startRes.body.data.deployment.startedAt
      );
      expect(succeedRes.body.data.deployment.completedAt).not.toBeNull();

      const rollbackRes = await agent
        .patch(`/api/deployments/${deploymentId}/status`)
        .send({
          status: 'rolled_back',
          rollbackReason: 'Elevated p99 latency detected post-release.',
        });
      expect(rollbackRes.status).toBe(200);
      expect(rollbackRes.body.data.deployment.status).toBe('rolled_back');
      expect(rollbackRes.body.data.deployment.rolledBackAt).not.toBeNull();
      expect(rollbackRes.body.data.deployment.rollbackReason).toBe(
        'Elevated p99 latency detected post-release.'
      );
    });

    it('executes failure -> rollback workflow and requires failureReason / rollbackReason', async () => {
      const { agent, service } = await registerAndCreateService();
      const created = await agent.post('/api/deployments').send({
        serviceId: service.id,
        version: 'v3.1.0',
        environment: 'production',
      });
      const deploymentId = created.body.data.deployment.id;

      await agent
        .patch(`/api/deployments/${deploymentId}/status`)
        .send({ status: 'in_progress' });

      const missingFailureReason = await agent
        .patch(`/api/deployments/${deploymentId}/status`)
        .send({ status: 'failed' });
      expect(missingFailureReason.status).toBe(400);
      expect(missingFailureReason.body.error.code).toBe('VALIDATION_ERROR');

      const failRes = await agent
        .patch(`/api/deployments/${deploymentId}/status`)
        .send({
          status: 'failed',
          failureReason: 'Database migration checksum mismatch.',
        });
      expect(failRes.status).toBe(200);
      expect(failRes.body.data.deployment.status).toBe('failed');
      expect(failRes.body.data.deployment.completedAt).not.toBeNull();
      expect(failRes.body.data.deployment.failureReason).toBe(
        'Database migration checksum mismatch.'
      );

      const missingRollbackReason = await agent
        .patch(`/api/deployments/${deploymentId}/status`)
        .send({ status: 'rolled_back' });
      expect(missingRollbackReason.status).toBe(400);

      const rollbackRes = await agent
        .patch(`/api/deployments/${deploymentId}/status`)
        .send({
          status: 'rolled_back',
          rollbackReason: 'Restored v3.0.0 stable image.',
        });
      expect(rollbackRes.status).toBe(200);
      expect(rollbackRes.body.data.deployment.failureReason).toBe(
        'Database migration checksum mismatch.'
      );
      expect(rollbackRes.body.data.deployment.rollbackReason).toBe(
        'Restored v3.0.0 stable image.'
      );
    });

    it('rejects inapplicable failureReason/rollbackReason on other statuses', async () => {
      const { agent, service } = await registerAndCreateService();
      const created = await agent.post('/api/deployments').send({
        serviceId: service.id,
        version: 'v3.2.0',
        environment: 'staging',
      });
      const deploymentId = created.body.data.deployment.id;

      const badStart = await agent
        .patch(`/api/deployments/${deploymentId}/status`)
        .send({ status: 'in_progress', failureReason: 'Should not exist' });
      expect(badStart.status).toBe(400);

      await agent
        .patch(`/api/deployments/${deploymentId}/status`)
        .send({ status: 'in_progress' });

      const badSucceed = await agent
        .patch(`/api/deployments/${deploymentId}/status`)
        .send({ status: 'succeeded', rollbackReason: 'Should not exist' });
      expect(badSucceed.status).toBe(400);
    });

    it('rejects invalid lifecycle transitions with 409 INVALID_STATE_TRANSITION', async () => {
      const { agent, service } = await registerAndCreateService();
      const created = await agent.post('/api/deployments').send({
        serviceId: service.id,
        version: 'v4.0.0',
        environment: 'production',
      });
      const deploymentId = created.body.data.deployment.id;

      const skipToSucceeded = await agent
        .patch(`/api/deployments/${deploymentId}/status`)
        .send({ status: 'succeeded' });
      expect(skipToSucceeded.status).toBe(409);
      expect(skipToSucceeded.body.error.code).toBe('INVALID_STATE_TRANSITION');
      expect(skipToSucceeded.body.error.details.allowedTransitions).toEqual([
        'in_progress',
        'failed',
      ]);

      await agent
        .patch(`/api/deployments/${deploymentId}/status`)
        .send({ status: 'in_progress' });
      await agent
        .patch(`/api/deployments/${deploymentId}/status`)
        .send({ status: 'succeeded' });
      await agent
        .patch(`/api/deployments/${deploymentId}/status`)
        .send({ status: 'rolled_back', rollbackReason: 'Testing terminal state' });

      const fromTerminal = await agent
        .patch(`/api/deployments/${deploymentId}/status`)
        .send({ status: 'in_progress' });
      expect(fromTerminal.status).toBe(409);
      expect(fromTerminal.body.error.details.allowedTransitions).toEqual([]);
    });
  });

  describe('GET & PATCH /:id Edge Cases & Cross-User Isolation', () => {
    it('handles invalid ObjectIds, missing deployments, and prevents cross-user access', async () => {
      const { agent: ownerAgent, service } = await registerAndCreateService({
        email: 'dep-owner@opspulse.dev',
      });
      const { agent: attackerAgent } = await registerAndCreateService({
        email: 'dep-attacker@opspulse.dev',
      });

      const created = await ownerAgent.post('/api/deployments').send({
        serviceId: service.id,
        version: 'v1.2.3',
        environment: 'production',
      });
      const deploymentId = created.body.data.deployment.id;
      const missingId = new mongoose.Types.ObjectId().toString();

      const invalidIdGet = await ownerAgent.get('/api/deployments/not-valid-id');
      expect(invalidIdGet.status).toBe(400);

      const missingGet = await ownerAgent.get(`/api/deployments/${missingId}`);
      expect(missingGet.status).toBe(404);

      const attackerGet = await attackerAgent.get(`/api/deployments/${deploymentId}`);
      expect(attackerGet.status).toBe(404);

      const attackerPatch = await attackerAgent
        .patch(`/api/deployments/${deploymentId}/status`)
        .send({ status: 'in_progress' });
      expect(attackerPatch.status).toBe(404);

      const ownerVerify = await ownerAgent.get(`/api/deployments/${deploymentId}`);
      expect(ownerVerify.status).toBe(200);
      expect(ownerVerify.body.data.deployment.status).toBe('pending');
    });
  });
});
