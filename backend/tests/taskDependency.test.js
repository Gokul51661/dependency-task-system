const request = require('supertest');
require('./setup');
const app = require('../app');
const { Task } = require('../models/Task');

const registerAndLogin = async ({ name, email, role }) => {
  const res = await request(app).post('/api/auth/register').send({
    name,
    email,
    password: 'password123',
    role,
  });
  return {
    token: res.body.data.token,
    user: res.body.data.user,
  };
};

describe('Task Dependency & Execution Enforcement APIs', () => {
  test('CREATOR can create a task, EXECUTOR cannot create tasks', async () => {
    const creator = await registerAndLogin({
      name: 'Creator One',
      email: 'creator1@example.com',
      role: 'CREATOR',
    });
    const executor = await registerAndLogin({
      name: 'Executor One',
      email: 'executor1@example.com',
      role: 'EXECUTOR',
    });

    const createRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${creator.token}`)
      .send({
        title: 'Task A',
        description: 'Root task',
      });

    expect(createRes.statusCode).toBe(201);
    expect(createRes.body.data.task.title).toBe('Task A');
    expect(createRes.body.data.task.effectiveStatus).toBe('PENDING');

    const forbiddenRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${executor.token}`)
      .send({
        title: 'Illegal Task',
      });

    expect(forbiddenRes.statusCode).toBe(403);
    expect(forbiddenRes.body.success).toBe(false);
  });

  test('CREATOR cannot execute tasks', async () => {
    const creator = await registerAndLogin({
      name: 'Creator One',
      email: 'creator_exec@example.com',
      role: 'CREATOR',
    });

    const taskRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${creator.token}`)
      .send({ title: 'Task A' });

    const execRes = await request(app)
      .post(`/api/tasks/${taskRes.body.data.task.id}/execute`)
      .set('Authorization', `Bearer ${creator.token}`);

    expect(execRes.statusCode).toBe(403);
    expect(execRes.body.success).toBe(false);
  });

  test('Task without dependency can be executed; completed task cannot be executed again', async () => {
    const creator = await registerAndLogin({
      name: 'Creator',
      email: 'c1@example.com',
      role: 'CREATOR',
    });
    const executor = await registerAndLogin({
      name: 'Executor',
      email: 'e1@example.com',
      role: 'EXECUTOR',
    });

    const taskRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${creator.token}`)
      .send({ title: 'Independent Task' });
    const taskId = taskRes.body.data.task.id;

    const execRes = await request(app)
      .post(`/api/tasks/${taskId}/execute`)
      .set('Authorization', `Bearer ${executor.token}`);

    expect(execRes.statusCode).toBe(200);
    expect(execRes.body.data.task.status).toBe('COMPLETED');
    expect(execRes.body.data.task.effectiveStatus).toBe('COMPLETED');
    expect(execRes.body.data.task.completedAt).toBeTruthy();

    // Duplicate execution rejected
    const secondExec = await request(app)
      .post(`/api/tasks/${taskId}/execute`)
      .set('Authorization', `Bearer ${executor.token}`);

    expect(secondExec.statusCode).toBe(400);
    expect(secondExec.body.success).toBe(false);
  });

  test('Dependency chain A -> B -> C enforces dynamic BLOCKED status and sequential execution', async () => {
    const creator = await registerAndLogin({
      name: 'Creator',
      email: 'chain_c@example.com',
      role: 'CREATOR',
    });
    const executor = await registerAndLogin({
      name: 'Executor',
      email: 'chain_e@example.com',
      role: 'EXECUTOR',
    });

    const taskARes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${creator.token}`)
      .send({ title: 'Task A' });
    const taskAId = taskARes.body.data.task.id;

    const taskBRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${creator.token}`)
      .send({ title: 'Task B', dependency: taskAId });
    const taskBId = taskBRes.body.data.task.id;

    const taskCRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${creator.token}`)
      .send({ title: 'Task C', dependency: taskBId });
    const taskCId = taskCRes.body.data.task.id;

    // Initially Task B and Task C must be dynamically BLOCKED
    const depStatusB = await request(app)
      .get(`/api/tasks/${taskBId}/dependency-status`)
      .set('Authorization', `Bearer ${executor.token}`);
    expect(depStatusB.statusCode).toBe(200);
    expect(depStatusB.body.data.effectiveStatus).toBe('BLOCKED');
    expect(depStatusB.body.data.isBlocked).toBe(true);
    expect(depStatusB.body.data.dependencyStatus).toBe('PENDING');

    // Attempt to execute Task B while Task A is PENDING -> HTTP 403
    const blockedExecB = await request(app)
      .post(`/api/tasks/${taskBId}/execute`)
      .set('Authorization', `Bearer ${executor.token}`);
    expect(blockedExecB.statusCode).toBe(403);
    expect(blockedExecB.body.message).toBe(
      'Cannot execute this task. Complete the dependent task first.'
    );

    // Also verify IN_PROGRESS dependency blocks execution
    await Task.findByIdAndUpdate(taskAId, { status: 'IN_PROGRESS' });
    const blockedInProgressB = await request(app)
      .post(`/api/tasks/${taskBId}/execute`)
      .set('Authorization', `Bearer ${executor.token}`);
    expect(blockedInProgressB.statusCode).toBe(403);

    // Execute Task A -> succeeds
    const execA = await request(app)
      .post(`/api/tasks/${taskAId}/execute`)
      .set('Authorization', `Bearer ${executor.token}`);
    expect(execA.statusCode).toBe(200);
    expect(execA.body.data.task.status).toBe('COMPLETED');

    // Task B is now eligible, Task C is still BLOCKED
    const availRes = await request(app)
      .get('/api/tasks/available')
      .set('Authorization', `Bearer ${executor.token}`);
    const taskBView = availRes.body.data.tasks.find((t) => t.id === taskBId);
    const taskCView = availRes.body.data.tasks.find((t) => t.id === taskCId);
    expect(taskBView.effectiveStatus).toBe('PENDING');
    expect(taskBView.isEligible).toBe(true);
    expect(taskCView.effectiveStatus).toBe('BLOCKED');
    expect(taskCView.isEligible).toBe(false);

    // Execute Task B -> succeeds
    const execB = await request(app)
      .post(`/api/tasks/${taskBId}/execute`)
      .set('Authorization', `Bearer ${executor.token}`);
    expect(execB.statusCode).toBe(200);

    // Execute Task C -> succeeds
    const execC = await request(app)
      .post(`/api/tasks/${taskCId}/execute`)
      .set('Authorization', `Bearer ${executor.token}`);
    expect(execC.statusCode).toBe(200);
    expect(execC.body.data.task.status).toBe('COMPLETED');
  });

  test('Concurrent execution requests do not cause duplicate completion', async () => {
    const creator = await registerAndLogin({
      name: 'Creator',
      email: 'race_c@example.com',
      role: 'CREATOR',
    });
    const executor = await registerAndLogin({
      name: 'Executor',
      email: 'race_e@example.com',
      role: 'EXECUTOR',
    });

    const taskRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${creator.token}`)
      .send({ title: 'Race Condition Task' });
    const taskId = taskRes.body.data.task.id;

    const [res1, res2] = await Promise.all([
      request(app)
        .post(`/api/tasks/${taskId}/execute`)
        .set('Authorization', `Bearer ${executor.token}`),
      request(app)
        .post(`/api/tasks/${taskId}/execute`)
        .set('Authorization', `Bearer ${executor.token}`),
    ]);

    const statusCodes = [res1.statusCode, res2.statusCode].sort();
    expect(statusCodes).toEqual([200, 400]);
  });

  test('Unauthorized task access and unauthorized dependency linking are rejected', async () => {
    const creatorA = await registerAndLogin({
      name: 'Creator A',
      email: 'ca@example.com',
      role: 'CREATOR',
    });
    const creatorB = await registerAndLogin({
      name: 'Creator B',
      email: 'cb@example.com',
      role: 'CREATOR',
    });
    const executorA = await registerAndLogin({
      name: 'Executor A',
      email: 'ea@example.com',
      role: 'EXECUTOR',
    });
    const executorB = await registerAndLogin({
      name: 'Executor B',
      email: 'eb@example.com',
      role: 'EXECUTOR',
    });

    // Creator A creates a task assigned specifically to Executor A
    const taskRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${creatorA.token}`)
      .send({
        title: 'Assigned Task',
        assignedTo: executorA.user.id,
      });
    const taskId = taskRes.body.data.task.id;

    // Creator B cannot view Creator A's task
    const viewByCreatorB = await request(app)
      .get(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${creatorB.token}`);
    expect(viewByCreatorB.statusCode).toBe(403);

    // Creator B cannot link Creator A's task as a dependency
    const linkByCreatorB = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${creatorB.token}`)
      .send({
        title: 'Cross-user dependency',
        dependency: taskId,
      });
    expect(linkByCreatorB.statusCode).toBe(403);

    // Executor B cannot execute task assigned to Executor A
    const execByExecutorB = await request(app)
      .post(`/api/tasks/${taskId}/execute`)
      .set('Authorization', `Bearer ${executorB.token}`);
    expect(execByExecutorB.statusCode).toBe(403);

    // Executor A can execute it
    const execByExecutorA = await request(app)
      .post(`/api/tasks/${taskId}/execute`)
      .set('Authorization', `Bearer ${executorA.token}`);
    expect(execByExecutorA.statusCode).toBe(200);
  });

  test('Self-dependency and circular dependency are rejected', async () => {
    const creator = await registerAndLogin({
      name: 'Creator',
      email: 'cycle@example.com',
      role: 'CREATOR',
    });

    const taskARes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${creator.token}`)
      .send({ title: 'Task A' });
    const taskAId = taskARes.body.data.task.id;

    // Self-dependency via PATCH /:id/dependency
    const selfDepRes = await request(app)
      .patch(`/api/tasks/${taskAId}/dependency`)
      .set('Authorization', `Bearer ${creator.token}`)
      .send({ dependency: taskAId });
    expect(selfDepRes.statusCode).toBe(400);

    // Create B -> A, C -> B
    const taskBRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${creator.token}`)
      .send({ title: 'Task B', dependency: taskAId });
    const taskBId = taskBRes.body.data.task.id;

    const taskCRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${creator.token}`)
      .send({ title: 'Task C', dependency: taskBId });
    const taskCId = taskCRes.body.data.task.id;

    // Attempt to set A -> C (creates cycle A -> C -> B -> A)
    const circularRes = await request(app)
      .patch(`/api/tasks/${taskAId}/dependency`)
      .set('Authorization', `Bearer ${creator.token}`)
      .send({ dependency: taskCId });

    expect(circularRes.statusCode).toBe(400);
    expect(circularRes.body.message).toMatch(/circular/i);
  });
});
