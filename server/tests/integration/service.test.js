const mongoose = require('mongoose');
const request = require('supertest');
const { app } = require('../../src/app');

async function registerAndGetAgent(userOverrides = {}) {
  const agent = request.agent(app);
  const payload = {
    name: userOverrides.name || 'Primary Engineer',
    email: userOverrides.email || 'primary@opspulse.dev',
    password: userOverrides.password || 'StrongPass123',
  };

  const res = await agent.post('/api/auth/register').send(payload);
  return { agent, user: res.body.data.user };
}

describe('Services API (/api/services)', () => {
  const sampleService = {
    name: 'payments-api',
    description: 'Handles card authorizations and settlement webhooks.',
    environment: 'production',
    operationalStatus: 'operational',
    owner: 'Checkout Squad',
    repositoryUrl: 'https://github.com/opspulse/payments-api',
  };

  describe('Authentication Enforcement', () => {
    it('rejects unauthenticated access to all service endpoints with 401', async () => {
      const validObjectId = new mongoose.Types.ObjectId().toString();

      const responses = await Promise.all([
        request(app).get('/api/services'),
        request(app).post('/api/services').send(sampleService),
        request(app).get(`/api/services/${validObjectId}`),
        request(app).patch(`/api/services/${validObjectId}`).send({ name: 'updated' }),
        request(app).delete(`/api/services/${validObjectId}`),
      ]);

      for (const res of responses) {
        expect(res.status).toBe(401);
        expect(res.body.error.code).toBe('AUTH_REQUIRED');
      }
    });
  });

  describe('POST /api/services', () => {
    it('creates a service scoped to the authenticated user', async () => {
      const { agent, user } = await registerAndGetAgent();

      const res = await agent.post('/api/services').send(sampleService);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.service).toMatchObject({
        ...sampleService,
        ownerId: user.id,
      });
      expect(res.body.data.service.id).toBeDefined();
      expect(res.body.data.service.createdAt).toBeDefined();
    });

    it('defaults owner to the authenticated user name and operationalStatus to operational', async () => {
      const { agent, user } = await registerAndGetAgent({ name: 'Platform Lead' });

      const res = await agent.post('/api/services').send({
        name: 'auth-gateway',
        environment: 'staging',
      });

      expect(res.status).toBe(201);
      expect(res.body.data.service.owner).toBe(user.name);
      expect(res.body.data.service.operationalStatus).toBe('operational');
    });

    it('prevents duplicate service names for the same user with 409', async () => {
      const { agent } = await registerAndGetAgent();

      await agent.post('/api/services').send(sampleService);
      const duplicateRes = await agent.post('/api/services').send(sampleService);

      expect(duplicateRes.status).toBe(409);
      expect(duplicateRes.body.error.code).toBe('SERVICE_NAME_EXISTS');
    });

    it('allows two different users to own services with the same name', async () => {
      const { agent: agentA, user: userA } = await registerAndGetAgent({
        email: 'usera@opspulse.dev',
      });
      const { agent: agentB, user: userB } = await registerAndGetAgent({
        email: 'userb@opspulse.dev',
      });

      const resA = await agentA.post('/api/services').send(sampleService);
      const resB = await agentB.post('/api/services').send(sampleService);

      expect(resA.status).toBe(201);
      expect(resB.status).toBe(201);
      expect(resA.body.data.service.ownerId).toBe(userA.id);
      expect(resB.body.data.service.ownerId).toBe(userB.id);
    });

    it('rejects invalid payloads, unsafe URLs, and injected ownerId fields', async () => {
      const { agent } = await registerAndGetAgent();

      const res = await agent.post('/api/services').send({
        name: 'x',
        environment: 'qa',
        operationalStatus: 'broken',
        repositoryUrl: 'javascript:alert(1)',
        ownerId: new mongoose.Types.ObjectId().toString(),
      });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.details.length).toBeGreaterThanOrEqual(4);
    });
  });

  describe('GET /api/services (Listing, Search, Filtering, Pagination)', () => {
    it('lists only the authenticated user services with pagination and filters', async () => {
      const { agent: agentA } = await registerAndGetAgent({ email: 'a@opspulse.dev' });
      const { agent: agentB } = await registerAndGetAgent({ email: 'b@opspulse.dev' });

      await agentB.post('/api/services').send({
        name: 'other-user-service',
        environment: 'production',
        owner: 'External Team',
      });

      await agentA.post('/api/services').send({
        name: 'alpha-api (v1.0)',
        description: 'Core identity service',
        environment: 'production',
        operationalStatus: 'operational',
        owner: 'Identity Squad',
      });
      await agentA.post('/api/services').send({
        name: 'beta-worker',
        description: 'Async billing processor',
        environment: 'production',
        operationalStatus: 'degraded',
        owner: 'Billing Squad',
      });
      await agentA.post('/api/services').send({
        name: 'gamma-staging',
        description: 'Staging webhook relay',
        environment: 'staging',
        operationalStatus: 'operational',
        owner: 'Identity Squad',
      });

      const listAll = await agentA.get('/api/services');
      expect(listAll.status).toBe(200);
      expect(listAll.body.data.services).toHaveLength(3);
      expect(listAll.body.meta).toEqual({
        page: 1,
        limit: 10,
        total: 3,
        totalPages: 1,
      });

      const filteredEnvStatus = await agentA.get(
        '/api/services?environment=production&operationalStatus=degraded'
      );
      expect(filteredEnvStatus.status).toBe(200);
      expect(filteredEnvStatus.body.data.services).toHaveLength(1);
      expect(filteredEnvStatus.body.data.services[0].name).toBe('beta-worker');

      const searchRegexSafe = await agentA.get('/api/services?q=(v1.0)');
      expect(searchRegexSafe.status).toBe(200);
      expect(searchRegexSafe.body.data.services).toHaveLength(1);
      expect(searchRegexSafe.body.data.services[0].name).toBe('alpha-api (v1.0)');

      const paginated = await agentA.get(
        '/api/services?sortBy=name&sortOrder=asc&page=2&limit=2'
      );
      expect(paginated.status).toBe(200);
      expect(paginated.body.data.services).toHaveLength(1);
      expect(paginated.body.data.services[0].name).toBe('gamma-staging');
      expect(paginated.body.meta).toEqual({
        page: 2,
        limit: 2,
        total: 3,
        totalPages: 2,
      });
    });

    it('rejects invalid query parameters with 400', async () => {
      const { agent } = await registerAndGetAgent();

      const res = await agent.get('/api/services?environment=invalid&limit=200');
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET / PATCH / DELETE /api/services/:id & IDOR Prevention', () => {
    it('gets and updates an owned service, and rejects empty or conflicting updates', async () => {
      const { agent } = await registerAndGetAgent();

      const first = await agent.post('/api/services').send(sampleService);
      const second = await agent.post('/api/services').send({
        name: 'notifications-api',
        environment: 'production',
      });
      const serviceId = first.body.data.service.id;

      const getRes = await agent.get(`/api/services/${serviceId}`);
      expect(getRes.status).toBe(200);
      expect(getRes.body.data.service.name).toBe('payments-api');

      const patchRes = await agent.patch(`/api/services/${serviceId}`).send({
        operationalStatus: 'degraded',
        description: 'Elevated gateway latency observed.',
      });
      expect(patchRes.status).toBe(200);
      expect(patchRes.body.data.service.operationalStatus).toBe('degraded');
      expect(patchRes.body.data.service.description).toBe(
        'Elevated gateway latency observed.'
      );

      const emptyPatch = await agent.patch(`/api/services/${serviceId}`).send({});
      expect(emptyPatch.status).toBe(400);

      const conflictPatch = await agent
        .patch(`/api/services/${serviceId}`)
        .send({ name: second.body.data.service.name });
      expect(conflictPatch.status).toBe(409);
      expect(conflictPatch.body.error.code).toBe('SERVICE_NAME_EXISTS');
    });

    it('returns 400 for invalid ObjectIds and 404 for non-existent services', async () => {
      const { agent } = await registerAndGetAgent();
      const missingId = new mongoose.Types.ObjectId().toString();

      const invalidGet = await agent.get('/api/services/not-an-object-id');
      expect(invalidGet.status).toBe(400);
      expect(invalidGet.body.error.code).toBe('VALIDATION_ERROR');

      const invalidPatch = await agent
        .patch('/api/services/123')
        .send({ name: 'test' });
      expect(invalidPatch.status).toBe(400);

      const invalidDelete = await agent.delete('/api/services/bad-id');
      expect(invalidDelete.status).toBe(400);

      const missingGet = await agent.get(`/api/services/${missingId}`);
      expect(missingGet.status).toBe(404);
      expect(missingGet.body.error.code).toBe('SERVICE_NOT_FOUND');

      const missingPatch = await agent
        .patch(`/api/services/${missingId}`)
        .send({ operationalStatus: 'outage' });
      expect(missingPatch.status).toBe(404);

      const missingDelete = await agent.delete(`/api/services/${missingId}`);
      expect(missingDelete.status).toBe(404);
    });

    it('prevents cross-user read, update, and delete (IDOR) with 404', async () => {
      const { agent: ownerAgent } = await registerAndGetAgent({
        email: 'owner@opspulse.dev',
      });
      const { agent: attackerAgent } = await registerAndGetAgent({
        email: 'attacker@opspulse.dev',
      });

      const created = await ownerAgent.post('/api/services').send(sampleService);
      const serviceId = created.body.data.service.id;

      const getAttempt = await attackerAgent.get(`/api/services/${serviceId}`);
      expect(getAttempt.status).toBe(404);

      const patchAttempt = await attackerAgent
        .patch(`/api/services/${serviceId}`)
        .send({ operationalStatus: 'outage' });
      expect(patchAttempt.status).toBe(404);

      const deleteAttempt = await attackerAgent.delete(`/api/services/${serviceId}`);
      expect(deleteAttempt.status).toBe(404);

      // Verify original owner's service remained intact
      const ownerVerify = await ownerAgent.get(`/api/services/${serviceId}`);
      expect(ownerVerify.status).toBe(200);
      expect(ownerVerify.body.data.service.operationalStatus).toBe('operational');
    });

    it('deletes a service when no related deployments or active incidents exist', async () => {
      const { agent } = await registerAndGetAgent();
      const created = await agent.post('/api/services').send(sampleService);
      const serviceId = created.body.data.service.id;

      const deleteRes = await agent.delete(`/api/services/${serviceId}`);
      expect(deleteRes.status).toBe(200);
      expect(deleteRes.body.data.id).toBe(serviceId);

      const afterGet = await agent.get(`/api/services/${serviceId}`);
      expect(afterGet.status).toBe(404);
    });

    it('prevents deletion when related deployments exist', async () => {
      const { agent, user } = await registerAndGetAgent();
      const created = await agent.post('/api/services').send(sampleService);
      const serviceId = created.body.data.service.id;

      await mongoose.connection.db.collection('deployments').insertOne({
        ownerId: new mongoose.Types.ObjectId(user.id),
        serviceId: new mongoose.Types.ObjectId(serviceId),
        version: 'v1.0.0',
        status: 'succeeded',
      });

      const deleteRes = await agent.delete(`/api/services/${serviceId}`);
      expect(deleteRes.status).toBe(409);
      expect(deleteRes.body.error.code).toBe('SERVICE_HAS_DEPENDENCIES');
      expect(deleteRes.body.error.details).toEqual({
        deploymentCount: 1,
        activeIncidentCount: 0,
      });
    });

    it('prevents deletion when active incidents exist, but allows deletion when only resolved incidents exist', async () => {
      const { agent, user } = await registerAndGetAgent();
      const created = await agent.post('/api/services').send(sampleService);
      const serviceId = created.body.data.service.id;

      const incidentResult = await mongoose.connection.db
        .collection('incidents')
        .insertOne({
          ownerId: new mongoose.Types.ObjectId(user.id),
          serviceId: new mongoose.Types.ObjectId(serviceId),
          title: 'High error rate',
          status: 'investigating',
        });

      const blockedRes = await agent.delete(`/api/services/${serviceId}`);
      expect(blockedRes.status).toBe(409);
      expect(blockedRes.body.error.code).toBe('SERVICE_HAS_DEPENDENCIES');
      expect(blockedRes.body.error.details).toEqual({
        deploymentCount: 0,
        activeIncidentCount: 1,
      });

      await mongoose.connection.db
        .collection('incidents')
        .updateOne({ _id: incidentResult.insertedId }, { $set: { status: 'resolved' } });

      const allowedRes = await agent.delete(`/api/services/${serviceId}`);
      expect(allowedRes.status).toBe(200);
    });
  });
});
