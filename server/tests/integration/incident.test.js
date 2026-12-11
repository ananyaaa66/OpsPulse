const mongoose = require('mongoose');
const request = require('supertest');
const { app } = require('../../src/app');

async function registerAndSetupService(userOverrides = {}, serviceOverrides = {}) {
  const agent = request.agent(app);
  const authRes = await agent.post('/api/auth/register').send({
    name: userOverrides.name || 'On-Call Engineer',
    email: userOverrides.email || 'oncall@opspulse.dev',
    password: userOverrides.password || 'StrongPass123',
  });

  const serviceRes = await agent.post('/api/services').send({
    name: serviceOverrides.name || 'orders-api',
    environment: serviceOverrides.environment || 'production',
    owner: serviceOverrides.owner || 'Orders Team',
  });

  return {
    agent,
    user: authRes.body.data.user,
    service: serviceRes.body.data.service,
  };
}

describe('Incidents API (/api/incidents)', () => {
  describe('Authentication Enforcement', () => {
    it('rejects unauthenticated requests across all incident endpoints with 401', async () => {
      const id = new mongoose.Types.ObjectId().toString();

      const responses = await Promise.all([
        request(app).get('/api/incidents'),
        request(app).post('/api/incidents').send({}),
        request(app).get(`/api/incidents/${id}`),
        request(app).patch(`/api/incidents/${id}`).send({ title: 'Update' }),
        request(app)
          .patch(`/api/incidents/${id}/status`)
          .send({ status: 'investigating' }),
        request(app).get(`/api/incidents/${id}/updates`),
        request(app).post(`/api/incidents/${id}/updates`).send({ message: 'Ping' }),
      ]);

      for (const res of responses) {
        expect(res.status).toBe(401);
        expect(res.body.error.code).toBe('AUTH_REQUIRED');
      }
    });
  });

  describe('POST /api/incidents', () => {
    it('creates an incident with SEV1-SEV4, initial timeline entry, and blocks service deletion until resolved', async () => {
      const { agent, user, service } = await registerAndSetupService();

      const res = await agent.post('/api/incidents').send({
        serviceId: service.id,
        title: 'Database connection pool exhaustion',
        description: 'Primary Postgres pool reached 100% saturation in us-east.',
        severity: 'SEV2',
      });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.incident).toMatchObject({
        ownerId: user.id,
        serviceId: service.id,
        title: 'Database connection pool exhaustion',
        severity: 'SEV2',
        status: 'open',
        resolvedAt: null,
        service: {
          id: service.id,
          name: service.name,
        },
      });
      expect(res.body.data.incident.startedAt).toBeDefined();
      expect(res.body.data.incident.updates).toHaveLength(1);
      expect(res.body.data.incident.updates[0]).toMatchObject({
        message: 'Incident opened',
        status: 'open',
        createdBy: user.id,
        author: {
          id: user.id,
          name: user.name,
        },
      });

      // Active incident blocks deleting the referenced service
      const blockedDelete = await agent.delete(`/api/services/${service.id}`);
      expect(blockedDelete.status).toBe(409);
      expect(blockedDelete.body.error.code).toBe('SERVICE_HAS_DEPENDENCIES');

      // Resolving incident unblocks deleting the service
      await agent
        .patch(`/api/incidents/${res.body.data.incident.id}/status`)
        .send({ status: 'resolved', message: 'Pool limits increased and traffic stabilized' });

      const allowedDelete = await agent.delete(`/api/services/${service.id}`);
      expect(allowedDelete.status).toBe(200);
    });

    it('supports all valid severities SEV1-SEV4 and rejects invalid severity or cross-user serviceId', async () => {
      const { agent: agentA, service: serviceA } = await registerAndSetupService({
        email: 'a-sev@opspulse.dev',
      });
      const { agent: agentB, service: serviceB } = await registerAndSetupService({
        email: 'b-sev@opspulse.dev',
      });

      for (const sev of ['SEV1', 'SEV2', 'SEV3', 'SEV4']) {
        const res = await agentA.post('/api/incidents').send({
          serviceId: serviceA.id,
          title: `Test incident ${sev}`,
          description: 'Testing supported severity levels.',
          severity: sev,
        });
        expect(res.status).toBe(201);
        expect(res.body.data.incident.severity).toBe(sev);
      }

      const invalidSev = await agentA.post('/api/incidents').send({
        serviceId: serviceA.id,
        title: 'Invalid severity',
        description: 'Should be rejected.',
        severity: 'CRITICAL',
      });
      expect(invalidSev.status).toBe(400);

      const idorCreate = await agentB.post('/api/incidents').send({
        serviceId: serviceA.id,
        title: 'Cross user attempt',
        description: 'Should not link to User A service.',
        severity: 'SEV1',
      });
      expect(idorCreate.status).toBe(404);
      expect(idorCreate.body.error.code).toBe('SERVICE_NOT_FOUND');

      // Ensure serviceB remains clean
      const listB = await agentB.get(`/api/incidents?serviceId=${serviceB.id}`);
      expect(listB.status).toBe(200);
      expect(listB.body.data.incidents).toHaveLength(0);
    });
  });

  describe('Complete Incident Workflow & Chronological Timeline Retention', () => {
    it('retains all prior timeline entries across notes, severity updates, status transitions, resolution, and reopen', async () => {
      const { agent, user, service } = await registerAndSetupService();

      const createRes = await agent.post('/api/incidents').send({
        serviceId: service.id,
        title: 'Checkout 502 spike',
        description: 'Upstream gateway timeouts exceeded 15%.',
        severity: 'SEV2',
      });
      const incidentId = createRes.body.data.incident.id;

      // 1. Add investigation note
      const noteRes = await agent.post(`/api/incidents/${incidentId}/updates`).send({
        message: 'Confirmed error spike started immediately after shard failover.',
      });
      expect(noteRes.status).toBe(201);
      expect(noteRes.body.data.update).toMatchObject({
        message: 'Confirmed error spike started immediately after shard failover.',
        status: null,
        createdBy: user.id,
      });

      // 2. Transition open -> investigating
      const invRes = await agent.patch(`/api/incidents/${incidentId}/status`).send({
        status: 'investigating',
        message: 'On-call engineer isolating unhealthy read replica.',
      });
      expect(invRes.status).toBe(200);
      expect(invRes.body.data.incident.status).toBe('investigating');
      expect(invRes.body.data.incident.resolvedAt).toBeNull();

      // 3. Escalate severity via metadata PATCH (appends audit entry without losing history)
      const escalateRes = await agent.patch(`/api/incidents/${incidentId}`).send({
        severity: 'SEV1',
      });
      expect(escalateRes.status).toBe(200);
      expect(escalateRes.body.data.incident.severity).toBe('SEV1');

      // 4. Transition investigating -> mitigated (auto-message when message omitted)
      const mitRes = await agent.patch(`/api/incidents/${incidentId}/status`).send({
        status: 'mitigated',
      });
      expect(mitRes.status).toBe(200);
      expect(mitRes.body.data.incident.status).toBe('mitigated');

      // 5. Add post-mitigation monitoring note
      await agent.post(`/api/incidents/${incidentId}/updates`).send({
        message: 'Error rate dropped below 0.1%; monitoring stability.',
      });

      // 6. Transition mitigated -> resolved (records resolvedAt)
      const resolveRes = await agent.patch(`/api/incidents/${incidentId}/status`).send({
        status: 'resolved',
        message: 'Failback completed and latency returned to baseline.',
      });
      expect(resolveRes.status).toBe(200);
      expect(resolveRes.body.data.incident.status).toBe('resolved');
      expect(resolveRes.body.data.incident.resolvedAt).not.toBeNull();
      expect(
        new Date(resolveRes.body.data.incident.resolvedAt).getTime()
      ).toBeGreaterThanOrEqual(
        new Date(resolveRes.body.data.incident.startedAt).getTime()
      );

      // Verify full preserved chronological timeline via GET /:id/updates
      const timelineRes = await agent.get(`/api/incidents/${incidentId}/updates`);
      expect(timelineRes.status).toBe(200);
      const updates = timelineRes.body.data.updates;
      expect(updates).toHaveLength(7);

      expect(updates.map((u) => [u.message, u.status])).toEqual([
        ['Incident opened', 'open'],
        ['Confirmed error spike started immediately after shard failover.', null],
        ['On-call engineer isolating unhealthy read replica.', 'investigating'],
        ['Severity changed from SEV2 to SEV1', null],
        ['Status changed from investigating to mitigated', 'mitigated'],
        ['Error rate dropped below 0.1%; monitoring stability.', null],
        ['Failback completed and latency returned to baseline.', 'resolved'],
      ]);

      for (let i = 1; i < updates.length; i += 1) {
        expect(new Date(updates[i].createdAt).getTime()).toBeGreaterThanOrEqual(
          new Date(updates[i - 1].createdAt).getTime()
        );
      }

      // 7. Reopening clears resolvedAt while preserving all 7 prior entries + adding entry #8
      const reopenRes = await agent.patch(`/api/incidents/${incidentId}/status`).send({
        status: 'investigating',
        message: 'Intermittent errors reappeared in eu-west.',
      });
      expect(reopenRes.status).toBe(200);
      expect(reopenRes.body.data.incident.status).toBe('investigating');
      expect(reopenRes.body.data.incident.resolvedAt).toBeNull();
      expect(reopenRes.body.data.incident.updates).toHaveLength(8);
    });
  });

  describe('GET /api/incidents (Filtering & Pagination)', () => {
    it('filters incidents by severity, status, serviceId, search q, and paginates safely', async () => {
      const { agent: agentA, service: serviceA1 } = await registerAndSetupService(
        { email: 'filter-a@opspulse.dev' },
        { name: 'billing-service' }
      );
      const serviceA2Res = await agentA.post('/api/services').send({
        name: 'email-dispatcher',
        environment: 'production',
      });
      const serviceA2 = serviceA2Res.body.data.service;

      const { agent: agentB, service: serviceB } = await registerAndSetupService(
        { email: 'filter-b@opspulse.dev' },
        { name: 'foreign-service' }
      );
      await agentB.post('/api/incidents').send({
        serviceId: serviceB.id,
        title: 'Foreign SEV1 outage',
        description: 'Should never appear for User A.',
        severity: 'SEV1',
      });

      const i1 = await agentA.post('/api/incidents').send({
        serviceId: serviceA1.id,
        title: 'Stripe webhook timeouts',
        description: 'Delayed payment confirmation callbacks.',
        severity: 'SEV1',
      });
      await agentA
        .patch(`/api/incidents/${i1.body.data.incident.id}/status`)
        .send({ status: 'investigating' });

      await agentA.post('/api/incidents').send({
        serviceId: serviceA1.id,
        title: 'Minor cache miss rate increase',
        description: 'Redis eviction slightly elevated.',
        severity: 'SEV3',
      });
      await agentA.post('/api/incidents').send({
        serviceId: serviceA2.id,
        title: 'SMTP queue backlog',
        description: 'Transactional email delivery lagging.',
        severity: 'SEV2',
      });

      const allA = await agentA.get('/api/incidents');
      expect(allA.status).toBe(200);
      expect(allA.body.data.incidents).toHaveLength(3);

      const filtered = await agentA.get(
        `/api/incidents?serviceId=${serviceA1.id}&severity=SEV1&status=investigating`
      );
      expect(filtered.status).toBe(200);
      expect(filtered.body.data.incidents).toHaveLength(1);
      expect(filtered.body.data.incidents[0].title).toBe('Stripe webhook timeouts');

      const searchQ = await agentA.get('/api/incidents?q=SMTP');
      expect(searchQ.status).toBe(200);
      expect(searchQ.body.data.incidents).toHaveLength(1);
      expect(searchQ.body.data.incidents[0].serviceId).toBe(serviceA2.id);

      const paginated = await agentA.get('/api/incidents?page=2&limit=2');
      expect(paginated.status).toBe(200);
      expect(paginated.body.data.incidents).toHaveLength(1);
      expect(paginated.body.meta).toEqual({
        page: 2,
        limit: 2,
        total: 3,
        totalPages: 2,
      });
    });
  });

  describe('Invalid Updates, Missing Incidents & Cross-User Isolation (IDOR)', () => {
    it('rejects invalid transitions, invalid payloads, bad ObjectIds, and missing incidents', async () => {
      const { agent, service } = await registerAndSetupService();
      const created = await agent.post('/api/incidents').send({
        serviceId: service.id,
        title: 'API latency degradation',
        description: 'P95 response times above 2s.',
        severity: 'SEV3',
      });
      const incidentId = created.body.data.incident.id;
      const missingId = new mongoose.Types.ObjectId().toString();

      // Invalid status transition (same-state open -> open)
      const sameState = await agent
        .patch(`/api/incidents/${incidentId}/status`)
        .send({ status: 'open' });
      expect(sameState.status).toBe(409);
      expect(sameState.body.error.code).toBe('INVALID_STATE_TRANSITION');

      // Trying to bypass lifecycle via PATCH /:id or POST /:id/updates
      const statusViaPatch = await agent
        .patch(`/api/incidents/${incidentId}`)
        .send({ status: 'resolved' });
      expect(statusViaPatch.status).toBe(400);

      const statusViaUpdates = await agent
        .post(`/api/incidents/${incidentId}/updates`)
        .send({ message: 'Trying to force status', status: 'resolved' });
      expect(statusViaUpdates.status).toBe(400);

      // Empty metadata patch or empty update message
      const emptyPatch = await agent.patch(`/api/incidents/${incidentId}`).send({});
      expect(emptyPatch.status).toBe(400);

      const emptyNote = await agent
        .post(`/api/incidents/${incidentId}/updates`)
        .send({ message: ' ' });
      expect(emptyNote.status).toBe(400);

      // Invalid ObjectId and missing IDs
      const badId = await agent.get('/api/incidents/not-valid-id');
      expect(badId.status).toBe(400);

      const missingGet = await agent.get(`/api/incidents/${missingId}`);
      expect(missingGet.status).toBe(404);
      expect(missingGet.body.error.code).toBe('INCIDENT_NOT_FOUND');

      const missingUpdate = await agent
        .post(`/api/incidents/${missingId}/updates`)
        .send({ message: 'Should fail cleanly' });
      expect(missingUpdate.status).toBe(404);
    });

    it('prevents cross-user access across view, update, status transition, and timeline APIs', async () => {
      const { agent: ownerAgent, service } = await registerAndSetupService({
        email: 'inc-owner@opspulse.dev',
      });
      const { agent: attackerAgent } = await registerAndSetupService({
        email: 'inc-attacker@opspulse.dev',
      });

      const created = await ownerAgent.post('/api/incidents').send({
        serviceId: service.id,
        title: 'Private incident',
        description: 'Restricted to owner workspace.',
        severity: 'SEV1',
      });
      const incidentId = created.body.data.incident.id;

      const attempts = await Promise.all([
        attackerAgent.get(`/api/incidents/${incidentId}`),
        attackerAgent.patch(`/api/incidents/${incidentId}`).send({ title: 'Hacked' }),
        attackerAgent
          .patch(`/api/incidents/${incidentId}/status`)
          .send({ status: 'resolved' }),
        attackerAgent.get(`/api/incidents/${incidentId}/updates`),
        attackerAgent
          .post(`/api/incidents/${incidentId}/updates`)
          .send({ message: 'Injected note' }),
      ]);

      for (const res of attempts) {
        expect(res.status).toBe(404);
        expect(res.body.error.code).toBe('INCIDENT_NOT_FOUND');
      }

      // Verify owner's incident and timeline remain unaltered
      const verifyOwner = await ownerAgent.get(`/api/incidents/${incidentId}`);
      expect(verifyOwner.status).toBe(200);
      expect(verifyOwner.body.data.incident.title).toBe('Private incident');
      expect(verifyOwner.body.data.incident.status).toBe('open');
      expect(verifyOwner.body.data.incident.updates).toHaveLength(1);
    });
  });
});
