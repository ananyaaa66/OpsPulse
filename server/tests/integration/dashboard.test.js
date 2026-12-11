const mongoose = require('mongoose');
const request = require('supertest');
const { app } = require('../../src/app');
const { Deployment } = require('../../src/models/Deployment');

async function registerUser(overrides = {}) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/register').send({
    name: overrides.name || 'SRE Lead',
    email: overrides.email || 'sre@opspulse.dev',
    password: overrides.password || 'StrongPass123',
  });

  return { agent, user: res.body.data.user };
}

describe('Dashboard Summary API (/api/dashboard/summary)', () => {
  it('requires authentication and returns 401 when unauthenticated', async () => {
    const res = await request(app).get('/api/dashboard/summary');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('AUTH_REQUIRED');
  });

  it('rejects invalid query parameters with 400 VALIDATION_ERROR', async () => {
    const { agent } = await registerUser();

    const res = await agent.get('/api/dashboard/summary?windowDays=0&recentLimit=99');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('handles an empty database gracefully with zeroed metrics and null successRate', async () => {
    const { agent } = await registerUser();

    const res = await agent.get('/api/dashboard/summary');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toMatchObject({
      services: {
        total: 0,
        operational: 0,
        degraded: 0,
        down: 0,
        maintenance: 0,
      },
      incidents: {
        total: 0,
        active: 0,
        resolved: 0,
        byStatus: {
          open: 0,
          investigating: 0,
          mitigated: 0,
          resolved: 0,
        },
        bySeverity: {
          SEV1: 0,
          SEV2: 0,
          SEV3: 0,
          SEV4: 0,
        },
        activeBySeverity: {
          SEV1: 0,
          SEV2: 0,
          SEV3: 0,
          SEV4: 0,
        },
      },
      deployments: {
        total: 0,
        byStatus: {
          pending: 0,
          in_progress: 0,
          succeeded: 0,
          failed: 0,
          rolled_back: 0,
        },
        windowDays: 30,
        completedInWindow: 0,
        succeededInWindow: 0,
        failedInWindow: 0,
        rolledBackInWindow: 0,
        unsuccessfulInWindow: 0,
        successRate: null,
      },
      recentDeployments: [],
      recentIncidentActivity: [],
    });
  });

  it('excludes pending and in_progress deployments from the success rate denominator', async () => {
    const { agent } = await registerUser();

    const serviceRes = await agent.post('/api/services').send({
      name: 'core-api',
      environment: 'production',
    });
    const serviceId = serviceRes.body.data.service.id;

    await agent.post('/api/deployments').send({
      serviceId,
      version: 'v1.0.0',
      environment: 'production',
    });

    const inProgDep = await agent.post('/api/deployments').send({
      serviceId,
      version: 'v1.0.1',
      environment: 'production',
    });
    await agent
      .patch(`/api/deployments/${inProgDep.body.data.deployment.id}/status`)
      .send({ status: 'in_progress' });

    const res = await agent.get('/api/dashboard/summary');

    expect(res.status).toBe(200);
    expect(res.body.data.deployments.total).toBe(2);
    expect(res.body.data.deployments.byStatus.pending).toBe(1);
    expect(res.body.data.deployments.byStatus.in_progress).toBe(1);
    expect(res.body.data.deployments.completedInWindow).toBe(0);
    expect(res.body.data.deployments.successRate).toBeNull();
  });

  it('aggregates services, incidents, deployments, success rate, and recent feeds scoped strictly to the authenticated user', async () => {
    const { agent: agentA, user: userA } = await registerUser({
      name: 'Alice SRE',
      email: 'alice@opspulse.dev',
    });
    const { agent: agentB } = await registerUser({
      name: 'Bob SRE',
      email: 'bob@opspulse.dev',
    });

    // User B data that must NOT bleed into User A summary
    const bobServiceRes = await agentB.post('/api/services').send({
      name: 'bob-outage-service',
      environment: 'production',
      operationalStatus: 'outage',
    });
    await agentB.post('/api/deployments').send({
      serviceId: bobServiceRes.body.data.service.id,
      version: 'v9.0.0',
      environment: 'production',
    });
    await agentB.post('/api/incidents').send({
      serviceId: bobServiceRes.body.data.service.id,
      title: 'Bob private SEV1',
      description: 'Should never count in Alice summary.',
      severity: 'SEV1',
    });

    // User A services: 2 operational, 1 degraded, 1 outage (down), 1 maintenance = 5 total
    const svc1 = (
      await agentA.post('/api/services').send({
        name: 'auth-api',
        environment: 'production',
        operationalStatus: 'operational',
      })
    ).body.data.service;
    const svc2 = (
      await agentA.post('/api/services').send({
        name: 'billing-api',
        environment: 'production',
        operationalStatus: 'operational',
      })
    ).body.data.service;
    await agentA.post('/api/services').send({
      name: 'search-api',
      environment: 'production',
      operationalStatus: 'degraded',
    });
    const svcDown = (
      await agentA.post('/api/services').send({
        name: 'webhook-relay',
        environment: 'production',
        operationalStatus: 'outage',
      })
    ).body.data.service;
    await agentA.post('/api/services').send({
      name: 'analytics-etl',
      environment: 'staging',
      operationalStatus: 'maintenance',
    });

    // User A deployments: 2 succeeded, 1 failed, 1 rolled_back, 1 in_progress => 50% success rate
    const d1 = (
      await agentA.post('/api/deployments').send({
        serviceId: svc1.id,
        version: 'v1.0.0',
        environment: 'production',
      })
    ).body.data.deployment;
    await agentA
      .patch(`/api/deployments/${d1.id}/status`)
      .send({ status: 'in_progress' });
    await agentA
      .patch(`/api/deployments/${d1.id}/status`)
      .send({ status: 'succeeded' });

    const d2 = (
      await agentA.post('/api/deployments').send({
        serviceId: svc2.id,
        version: 'v1.1.0',
        environment: 'production',
      })
    ).body.data.deployment;
    await agentA
      .patch(`/api/deployments/${d2.id}/status`)
      .send({ status: 'in_progress' });
    await agentA
      .patch(`/api/deployments/${d2.id}/status`)
      .send({ status: 'succeeded' });

    const d3 = (
      await agentA.post('/api/deployments').send({
        serviceId: svc1.id,
        version: 'v1.2.0',
        environment: 'production',
      })
    ).body.data.deployment;
    await agentA
      .patch(`/api/deployments/${d3.id}/status`)
      .send({ status: 'in_progress' });
    await agentA.patch(`/api/deployments/${d3.id}/status`).send({
      status: 'failed',
      failureReason: 'Health check timed out.',
    });

    const d4 = (
      await agentA.post('/api/deployments').send({
        serviceId: svc2.id,
        version: 'v1.3.0',
        environment: 'production',
      })
    ).body.data.deployment;
    await agentA
      .patch(`/api/deployments/${d4.id}/status`)
      .send({ status: 'in_progress' });
    await agentA
      .patch(`/api/deployments/${d4.id}/status`)
      .send({ status: 'succeeded' });
    await agentA.patch(`/api/deployments/${d4.id}/status`).send({
      status: 'rolled_back',
      rollbackReason: 'Memory leak detected in prod canary.',
    });

    const d5 = (
      await agentA.post('/api/deployments').send({
        serviceId: svcDown.id,
        version: 'v1.4.0',
        environment: 'production',
      })
    ).body.data.deployment;
    await agentA
      .patch(`/api/deployments/${d5.id}/status`)
      .send({ status: 'in_progress' });

    // User A incidents: 1 open SEV1, 1 investigating SEV2, 1 mitigated SEV3, 1 resolved SEV1, 1 resolved SEV4
    await agentA.post('/api/incidents').send({
      serviceId: svcDown.id,
      title: 'Webhook relay outage',
      description: 'All outbound deliveries failing.',
      severity: 'SEV1',
    });

    const inc2 = (
      await agentA.post('/api/incidents').send({
        serviceId: svc1.id,
        title: 'Token refresh latency',
        description: 'Elevated auth latency.',
        severity: 'SEV2',
      })
    ).body.data.incident;
    await agentA
      .patch(`/api/incidents/${inc2.id}/status`)
      .send({ status: 'investigating', message: 'Inspecting Redis cluster.' });

    const inc3 = (
      await agentA.post('/api/incidents').send({
        serviceId: svc2.id,
        title: 'Invoice PDF slowdown',
        description: 'Slow background worker queue.',
        severity: 'SEV3',
      })
    ).body.data.incident;
    await agentA
      .patch(`/api/incidents/${inc3.id}/status`)
      .send({ status: 'mitigated', message: 'Scaled worker pool.' });

    const inc4 = (
      await agentA.post('/api/incidents').send({
        serviceId: svc1.id,
        title: 'Resolved critical issue',
        description: 'Earlier outage fixed.',
        severity: 'SEV1',
      })
    ).body.data.incident;
    await agentA
      .patch(`/api/incidents/${inc4.id}/status`)
      .send({ status: 'resolved', message: 'Patched config.' });

    const inc5 = (
      await agentA.post('/api/incidents').send({
        serviceId: svc2.id,
        title: 'Minor log format warning',
        description: 'Non-critical parser noise.',
        severity: 'SEV4',
      })
    ).body.data.incident;
    await agentA
      .patch(`/api/incidents/${inc5.id}/status`)
      .send({ status: 'resolved', message: 'Cleaned up log format.' });

    const summaryRes = await agentA.get('/api/dashboard/summary?recentLimit=3');
    expect(summaryRes.status).toBe(200);

    const data = summaryRes.body.data;
    expect(data.services).toEqual({
      total: 5,
      operational: 2,
      degraded: 1,
      down: 1,
      maintenance: 1,
    });

    expect(data.incidents).toEqual({
      total: 5,
      active: 3,
      resolved: 2,
      byStatus: {
        open: 1,
        investigating: 1,
        mitigated: 1,
        resolved: 2,
      },
      bySeverity: {
        SEV1: 2,
        SEV2: 1,
        SEV3: 1,
        SEV4: 1,
      },
      activeBySeverity: {
        SEV1: 1,
        SEV2: 1,
        SEV3: 1,
        SEV4: 0,
      },
    });

    expect(data.deployments).toMatchObject({
      total: 5,
      byStatus: {
        pending: 0,
        in_progress: 1,
        succeeded: 2,
        failed: 1,
        rolled_back: 1,
      },
      windowDays: 30,
      completedInWindow: 4,
      succeededInWindow: 2,
      failedInWindow: 1,
      rolledBackInWindow: 1,
      unsuccessfulInWindow: 2,
      successRate: 50,
    });

    expect(data.recentDeployments).toHaveLength(3);
    expect(data.recentDeployments[0].version).toBe('v1.4.0');
    expect(data.recentDeployments[0].service.name).toBe('webhook-relay');

    expect(data.recentIncidentActivity).toHaveLength(3);
    expect(data.recentIncidentActivity[0]).toMatchObject({
      incidentId: inc5.id,
      incidentTitle: 'Minor log format warning',
      serviceName: 'billing-api',
      message: 'Cleaned up log format.',
      status: 'resolved',
      createdBy: userA.id,
      authorName: 'Alice SRE',
    });
  });

  it('enforces exact 30-day date boundaries and respects custom windowDays', async () => {
    const { agent, user } = await registerUser({ email: 'dates@opspulse.dev' });
    const service = (
      await agent.post('/api/services').send({
        name: 'boundary-service',
        environment: 'production',
      })
    ).body.data.service;

    const nowMs = Date.now();
    const hourMs = 60 * 60 * 1000;
    const dayMs = 24 * hourMs;
    const ownerObjectId = new mongoose.Types.ObjectId(user.id);
    const serviceObjectId = new mongoose.Types.ObjectId(service.id);

    await Deployment.collection.insertMany([
      // Just inside 30-day boundary (29d 23h ago) -> INCLUDED in 30d, EXCLUDED in 7d
      {
        ownerId: ownerObjectId,
        serviceId: serviceObjectId,
        version: 'v1.0.0-inside-30d',
        environment: 'production',
        status: 'succeeded',
        releaseNotes: '',
        startedAt: new Date(nowMs - (29 * dayMs + 23 * hourMs + 60_000)),
        completedAt: new Date(nowMs - (29 * dayMs + 23 * hourMs)),
        rolledBackAt: null,
        failureReason: '',
        rollbackReason: '',
        createdAt: new Date(nowMs - 30 * dayMs),
        updatedAt: new Date(nowMs - (29 * dayMs + 23 * hourMs)),
      },
      // Just outside 30-day boundary (30d 1h ago) -> EXCLUDED from 30d
      {
        ownerId: ownerObjectId,
        serviceId: serviceObjectId,
        version: 'v0.9.0-outside-30d',
        environment: 'production',
        status: 'failed',
        releaseNotes: '',
        startedAt: new Date(nowMs - (30 * dayMs + 2 * hourMs)),
        completedAt: new Date(nowMs - (30 * dayMs + hourMs)),
        rolledBackAt: null,
        failureReason: 'Old failure',
        rollbackReason: '',
        createdAt: new Date(nowMs - 31 * dayMs),
        updatedAt: new Date(nowMs - (30 * dayMs + hourMs)),
      },
      // Rolled back 45 days ago -> EXCLUDED from 30d
      {
        ownerId: ownerObjectId,
        serviceId: serviceObjectId,
        version: 'v0.8.0-old-rollback',
        environment: 'production',
        status: 'rolled_back',
        releaseNotes: '',
        startedAt: new Date(nowMs - 45 * dayMs),
        completedAt: new Date(nowMs - 45 * dayMs),
        rolledBackAt: new Date(nowMs - 44 * dayMs),
        failureReason: '',
        rollbackReason: 'Old rollback',
        createdAt: new Date(nowMs - 45 * dayMs),
        updatedAt: new Date(nowMs - 44 * dayMs),
      },
      // Recent rolled_back (4 days ago) -> INCLUDED in both 30d and 7d as unsuccessful
      {
        ownerId: ownerObjectId,
        serviceId: serviceObjectId,
        version: 'v1.1.0-recent-rollback',
        environment: 'production',
        status: 'rolled_back',
        releaseNotes: '',
        startedAt: new Date(nowMs - 5 * dayMs),
        completedAt: new Date(nowMs - 5 * dayMs),
        rolledBackAt: new Date(nowMs - 4 * dayMs),
        failureReason: '',
        rollbackReason: 'Recent rollback',
        createdAt: new Date(nowMs - 5 * dayMs),
        updatedAt: new Date(nowMs - 4 * dayMs),
      },
      // Recent succeeded (2 days ago) -> INCLUDED in both 30d and 7d as successful
      {
        ownerId: ownerObjectId,
        serviceId: serviceObjectId,
        version: 'v1.2.0-recent-success',
        environment: 'production',
        status: 'succeeded',
        releaseNotes: '',
        startedAt: new Date(nowMs - 2 * dayMs - 60_000),
        completedAt: new Date(nowMs - 2 * dayMs),
        rolledBackAt: null,
        failureReason: '',
        rollbackReason: '',
        createdAt: new Date(nowMs - 2 * dayMs),
        updatedAt: new Date(nowMs - 2 * dayMs),
      },
    ]);

    // Default 30-day window: 2 succeeded + 1 rolled_back = 3 completed -> 66.67%
    const res30d = await agent.get('/api/dashboard/summary');
    expect(res30d.status).toBe(200);
    expect(res30d.body.data.deployments).toMatchObject({
      total: 5,
      byStatus: {
        pending: 0,
        in_progress: 0,
        succeeded: 2,
        failed: 1,
        rolled_back: 2,
      },
      windowDays: 30,
      completedInWindow: 3,
      succeededInWindow: 2,
      failedInWindow: 0,
      rolledBackInWindow: 1,
      unsuccessfulInWindow: 1,
      successRate: 66.67,
    });
    expect(res30d.body.data.deployments.dailyTrend).toHaveLength(3);
    expect(
      res30d.body.data.deployments.dailyTrend.reduce(
        (acc, day) => acc + day.totalCompleted,
        0
      )
    ).toBe(3);

    // 7-day window: 1 succeeded + 1 rolled_back = 2 completed -> 50%
    const res7d = await agent.get('/api/dashboard/summary?windowDays=7');
    expect(res7d.status).toBe(200);
    expect(res7d.body.data.deployments).toMatchObject({
      total: 5,
      windowDays: 7,
      completedInWindow: 2,
      succeededInWindow: 1,
      rolledBackInWindow: 1,
      unsuccessfulInWindow: 1,
      successRate: 50,
    });
  });
});
