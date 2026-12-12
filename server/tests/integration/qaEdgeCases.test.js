const mongoose = require('mongoose');
const request = require('supertest');
const { app } = require('../../src/app');

async function registerAndSetupService(userOverrides = {}, serviceOverrides = {}) {
  const agent = request.agent(app);
  const authRes = await agent.post('/api/auth/register').send({
    name: userOverrides.name || 'QA Engineer',
    email: userOverrides.email || 'qa@opspulse.dev',
    password: userOverrides.password || 'StrongPass123',
  });

  const serviceRes = await agent.post('/api/services').send({
    name: serviceOverrides.name || 'core-billing-api',
    environment: serviceOverrides.environment || 'production',
    owner: serviceOverrides.owner || 'Platform Team',
  });

  return {
    agent,
    user: authRes.body.data.user,
    service: serviceRes.body.data.service,
  };
}

describe('QA Review: Concurrency, Security, Validation & Referential Integrity', () => {
  describe('P0: Concurrent Lifecycle State Machine & Timeline Atomic Guarantees', () => {
    it('prevents double rollback on concurrent PATCH /api/deployments/:id/status requests', async () => {
      const { agent, service } = await registerAndSetupService({
        email: 'qa-dep-race@opspulse.dev',
      });

      const created = await agent.post('/api/deployments').send({
        serviceId: service.id,
        version: 'v5.0.0',
        environment: 'production',
      });
      const deploymentId = created.body.data.deployment.id;

      await agent
        .patch(`/api/deployments/${deploymentId}/status`)
        .send({ status: 'in_progress' });
      await agent
        .patch(`/api/deployments/${deploymentId}/status`)
        .send({ status: 'succeeded' });

      const [r1, r2] = await Promise.all([
        agent.patch(`/api/deployments/${deploymentId}/status`).send({
          status: 'rolled_back',
          rollbackReason: 'First rollback request won',
        }),
        agent.patch(`/api/deployments/${deploymentId}/status`).send({
          status: 'rolled_back',
          rollbackReason: 'Second rollback request raced',
        }),
      ]);

      const statuses = [r1.status, r2.status].sort((a, b) => a - b);
      expect(statuses).toEqual([200, 409]);

      const conflictRes = r1.status === 409 ? r1 : r2;
      expect(conflictRes.body.error.code).toBe('INVALID_STATE_TRANSITION');
    });

    it('enforces single-winner transition when two incompatible deployment transitions race', async () => {
      const { agent, service } = await registerAndSetupService({
        email: 'qa-dep-split@opspulse.dev',
      });

      const created = await agent.post('/api/deployments').send({
        serviceId: service.id,
        version: 'v5.1.0',
        environment: 'production',
      });
      const deploymentId = created.body.data.deployment.id;

      await agent
        .patch(`/api/deployments/${deploymentId}/status`)
        .send({ status: 'in_progress' });

      const [winOrFailA, winOrFailB] = await Promise.all([
        agent
          .patch(`/api/deployments/${deploymentId}/status`)
          .send({ status: 'succeeded' }),
        agent.patch(`/api/deployments/${deploymentId}/status`).send({
          status: 'failed',
          failureReason: 'Readiness probe timeout',
        }),
      ]);

      const statuses = [winOrFailA.status, winOrFailB.status].sort((a, b) => a - b);
      expect(statuses).toEqual([200, 409]);

      const winner = winOrFailA.status === 200 ? winOrFailA : winOrFailB;
      const latest = await agent.get(`/api/deployments/${deploymentId}`);
      expect(latest.status).toBe(200);
      expect(latest.body.data.deployment.status).toBe(winner.body.data.deployment.status);
    });

    it('preserves all concurrent incident timeline notes without VersionError 500s', async () => {
      const { agent, service } = await registerAndSetupService({
        email: 'qa-inc-notes-race@opspulse.dev',
      });

      const created = await agent.post('/api/incidents').send({
        serviceId: service.id,
        title: 'Concurrent log burst',
        description: 'Multiple engineers posting updates simultaneously.',
        severity: 'SEV2',
      });
      const incidentId = created.body.data.incident.id;

      const responses = await Promise.all([
        agent
          .post(`/api/incidents/${incidentId}/updates`)
          .send({ message: 'Engineer A: checked database CPU' }),
        agent
          .post(`/api/incidents/${incidentId}/updates`)
          .send({ message: 'Engineer B: checked Redis memory' }),
        agent
          .post(`/api/incidents/${incidentId}/updates`)
          .send({ message: 'Engineer C: checked edge CDN logs' }),
      ]);

      for (const res of responses) {
        expect(res.status).toBe(201);
        expect(res.body.success).toBe(true);
      }

      const timeline = await agent.get(`/api/incidents/${incidentId}/updates`);
      expect(timeline.status).toBe(200);
      expect(timeline.body.data.updates).toHaveLength(4);
      const messages = timeline.body.data.updates.map((u) => u.message);
      expect(messages).toEqual(
        expect.arrayContaining([
          'Incident opened',
          'Engineer A: checked database CPU',
          'Engineer B: checked Redis memory',
          'Engineer C: checked edge CDN logs',
        ])
      );
    });

    it('rejects conflicting concurrent incident status transitions cleanly with 409 instead of 500 VersionError', async () => {
      const { agent, service } = await registerAndSetupService({
        email: 'qa-inc-status-race@opspulse.dev',
      });

      const created = await agent.post('/api/incidents').send({
        serviceId: service.id,
        title: 'Duplicate status race',
        description: 'Verify optimistic locking prevents double-resolve.',
        severity: 'SEV1',
      });
      const incidentId = created.body.data.incident.id;

      const [r1, r2] = await Promise.all([
        agent.patch(`/api/incidents/${incidentId}/status`).send({
          status: 'resolved',
          message: 'Resolved by Engineer A',
        }),
        agent.patch(`/api/incidents/${incidentId}/status`).send({
          status: 'resolved',
          message: 'Resolved by Engineer B',
        }),
      ]);

      const statuses = [r1.status, r2.status].sort((a, b) => a - b);
      expect(statuses).toEqual([200, 409]);

      const conflict = r1.status === 409 ? r1 : r2;
      expect(conflict.body.error.code).toBe('INVALID_STATE_TRANSITION');

      const latest = await agent.get(`/api/incidents/${incidentId}`);
      expect(latest.status).toBe(200);
      expect(latest.body.data.incident.status).toBe('resolved');
      expect(latest.body.data.incident.updates).toHaveLength(2);
    });
  });

  describe('P0: Security, CORS, Oversized Payload & Cross-User Deployment Isolation', () => {
    it('returns 413 PAYLOAD_TOO_LARGE instead of 500 when JSON payload exceeds 100kb limit', async () => {
      const { agent } = await registerAndSetupService({
        email: 'qa-payload@opspulse.dev',
      });

      const oversized = 'x'.repeat(120 * 1024);
      const res = await agent.post('/api/services').send({
        name: 'big-payload-service',
        environment: 'production',
        description: oversized,
      });

      expect(res.status).toBe(413);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
    });

    it('blocks disallowed CORS origins with 403 CORS_FORBIDDEN', async () => {
      const res = await request(app)
        .get('/api/health')
        .set('Origin', 'https://malicious.example.com');

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('CORS_FORBIDDEN');
    });

    it('prevents linking another user deploymentId when creating an incident on an owned service', async () => {
      const { agent: agentA, service: serviceA } = await registerAndSetupService(
        { email: 'qa-idor-a@opspulse.dev' },
        { name: 'alpha-svc' }
      );
      const { agent: agentB, service: serviceB } = await registerAndSetupService(
        { email: 'qa-idor-b@opspulse.dev' },
        { name: 'beta-svc' }
      );

      const depA = await agentA.post('/api/deployments').send({
        serviceId: serviceA.id,
        version: 'v1.0.0',
        environment: 'production',
      });

      const crossLink = await agentB.post('/api/incidents').send({
        serviceId: serviceB.id,
        deploymentId: depA.body.data.deployment.id,
        title: 'Attempt cross-user deployment link',
        description: 'Must reject foreign deploymentId even for owned service.',
        severity: 'SEV2',
      });

      expect(crossLink.status).toBe(404);
      expect(crossLink.body.error.code).toBe('DEPLOYMENT_NOT_FOUND');
    });
  });

  describe('P1: Referential Integrity, Lifecycle Variants & Query Boundary Edge Cases', () => {
    it('supports pending -> failed -> rolled_back without in_progress and reports dashboard metrics accurately', async () => {
      const { agent, service } = await registerAndSetupService({
        email: 'qa-pending-fail@opspulse.dev',
      });

      const created = await agent.post('/api/deployments').send({
        serviceId: service.id,
        version: 'v0.1.0-aborted',
        environment: 'staging',
      });
      const deploymentId = created.body.data.deployment.id;

      const failRes = await agent
        .patch(`/api/deployments/${deploymentId}/status`)
        .send({
          status: 'failed',
          failureReason: 'Pre-deploy artifact signature check failed.',
        });
      expect(failRes.status).toBe(200);
      expect(failRes.body.data.deployment.startedAt).toBeNull();
      expect(failRes.body.data.deployment.completedAt).not.toBeNull();

      const rbRes = await agent
        .patch(`/api/deployments/${deploymentId}/status`)
        .send({
          status: 'rolled_back',
          rollbackReason: 'Marked aborted release rolled back.',
        });
      expect(rbRes.status).toBe(200);
      expect(rbRes.body.data.deployment.startedAt).toBeNull();
      expect(rbRes.body.data.deployment.rolledBackAt).not.toBeNull();

      const dash = await agent.get('/api/dashboard/summary');
      expect(dash.status).toBe(200);
      expect(dash.body.data.deployments.completedInWindow).toBe(1);
      expect(dash.body.data.deployments.rolledBackInWindow).toBe(1);
      expect(dash.body.data.deployments.successRate).toBe(0);
    });

    it('gracefully serializes resolved incidents and dashboard feed after their parent service is deleted', async () => {
      const { agent, service } = await registerAndSetupService({
        email: 'qa-deleted-svc@opspulse.dev',
      });

      const incRes = await agent.post('/api/incidents').send({
        serviceId: service.id,
        title: 'Transient cache glitch',
        description: 'Resolved prior to decommissioning service.',
        severity: 'SEV4',
      });
      const incidentId = incRes.body.data.incident.id;

      await agent
        .patch(`/api/incidents/${incidentId}/status`)
        .send({ status: 'resolved', message: 'Cache cleared cleanly.' });

      const delRes = await agent.delete(`/api/services/${service.id}`);
      expect(delRes.status).toBe(200);

      const listRes = await agent.get('/api/incidents');
      expect(listRes.status).toBe(200);
      expect(listRes.body.data.incidents).toHaveLength(1);
      expect(listRes.body.data.incidents[0].serviceId).toBeNull();
      expect(listRes.body.data.incidents[0].service).toBeUndefined();

      const detailRes = await agent.get(`/api/incidents/${incidentId}`);
      expect(detailRes.status).toBe(200);
      expect(detailRes.body.data.incident.updates).toHaveLength(2);

      const dashRes = await agent.get('/api/dashboard/summary');
      expect(dashRes.status).toBe(200);
      expect(dashRes.body.data.services.total).toBe(0);
      expect(dashRes.body.data.incidents.resolved).toBe(1);
      expect(dashRes.body.data.recentIncidentActivity[0].serviceName).toBeNull();
    });

    it('handles whitespace search, regex metacharacters, and invalid query boundaries safely', async () => {
      const { agent } = await registerAndSetupService(
        { email: 'qa-query-bounds@opspulse.dev' },
        { name: 'regex-svc[a+b*?(c)]$' }
      );

      const whitespaceRes = await agent.get('/api/services?q=%20%20%20');
      expect(whitespaceRes.status).toBe(200);
      expect(whitespaceRes.body.data.services).toHaveLength(1);

      const regexRes = await agent.get(
        `/api/services?q=${encodeURIComponent('[a+b*?(c)]$')}`
      );
      expect(regexRes.status).toBe(200);
      expect(regexRes.body.data.services).toHaveLength(1);

      const badDeployQuery = await agent.get('/api/deployments?sortBy=ownerId&page=0');
      expect(badDeployQuery.status).toBe(400);
      expect(badDeployQuery.body.error.code).toBe('VALIDATION_ERROR');

      const badIncidentQuery = await agent.get('/api/incidents?limit=51');
      expect(badIncidentQuery.status).toBe(400);
      expect(badIncidentQuery.body.error.code).toBe('VALIDATION_ERROR');
    });
  });
});
