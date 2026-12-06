const mongoose = require('mongoose');
const { Task } = require('../models/Task');
const { User } = require('../models/User');
const AppError = require('../utils/AppError');

const TASK_POPULATE = [
  { path: 'dependency', select: 'title status completedAt createdBy' },
  { path: 'createdBy', select: 'name email role' },
  { path: 'assignedTo', select: 'name email role' },
];

/**
 * Dynamically computes BLOCKED status and eligibility from the populated dependency document.
 * BLOCKED is never persisted in MongoDB.
 */
const formatTask = (taskDoc) => {
  const task = taskDoc.toObject ? taskDoc.toObject() : taskDoc;
  const dependency = task.dependency || null;
  const dependencyStatus = dependency ? dependency.status : null;

  let effectiveStatus = task.status;
  let isBlocked = false;
  let isEligible = false;
  let statusMessage = '';

  if (task.status === 'COMPLETED') {
    effectiveStatus = 'COMPLETED';
    isBlocked = false;
    isEligible = false;
    statusMessage = 'Task completed successfully';
  } else if (dependency && dependencyStatus !== 'COMPLETED') {
    effectiveStatus = 'BLOCKED';
    isBlocked = true;
    isEligible = false;
    statusMessage = 'Waiting for dependency completion';
  } else {
    effectiveStatus = task.status;
    isBlocked = false;
    isEligible = true;
    statusMessage = 'Ready to execute';
  }

  return {
    id: task._id,
    title: task.title,
    description: task.description,
    status: task.status,
    effectiveStatus,
    isBlocked,
    isEligible,
    statusMessage,
    dependency: dependency
      ? {
          id: dependency._id,
          title: dependency.title,
          status: dependency.status,
          completedAt: dependency.completedAt,
        }
      : null,
    dependencyStatus,
    createdBy: task.createdBy
      ? {
          id: task.createdBy._id || task.createdBy,
          name: task.createdBy.name,
          email: task.createdBy.email,
          role: task.createdBy.role,
        }
      : null,
    assignedTo: task.assignedTo
      ? {
          id: task.assignedTo._id || task.assignedTo,
          name: task.assignedTo.name,
          email: task.assignedTo.email,
          role: task.assignedTo.role,
        }
      : null,
    completedAt: task.completedAt,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
  };
};

/**
 * Traverses the dependency chain in MongoDB to prevent self-dependencies and cycles.
 */
const assertNoCircularDependency = async (taskId, dependencyId) => {
  if (taskId && dependencyId.toString() === taskId.toString()) {
    throw new AppError('A task cannot depend on itself.', 400);
  }

  const visited = new Set();
  if (taskId) {
    visited.add(taskId.toString());
  }

  let currentId = dependencyId.toString();

  while (currentId) {
    if (visited.has(currentId)) {
      throw new AppError('Circular dependency detected. Dependency chain cannot form a cycle.', 400);
    }
    visited.add(currentId);

    const currentTask = await Task.findById(currentId).select('dependency');
    if (!currentTask || !currentTask.dependency) {
      break;
    }
    currentId = currentTask.dependency.toString();
  }
};

const createTask = async ({ title, description, dependencyId, assignedToId, creatorId }) => {
  if (!title || !String(title).trim()) {
    throw new AppError('Task title is required.', 400);
  }

  const newTaskId = new mongoose.Types.ObjectId();
  let validatedDependencyId = null;

  if (dependencyId !== undefined && dependencyId !== null && dependencyId !== '') {
    if (!mongoose.Types.ObjectId.isValid(dependencyId)) {
      throw new AppError('Invalid dependency task ID.', 400);
    }

    const depTask = await Task.findById(dependencyId);
    if (!depTask) {
      throw new AppError('Dependency task not found.', 404);
    }

    if (depTask.createdBy.toString() !== creatorId.toString()) {
      throw new AppError(
        'Unauthorized dependency reference. You can only link tasks you created.',
        403
      );
    }

    await assertNoCircularDependency(newTaskId, dependencyId);
    validatedDependencyId = depTask._id;
  }

  let validatedAssignedToId = null;
  if (assignedToId !== undefined && assignedToId !== null && assignedToId !== '') {
    if (!mongoose.Types.ObjectId.isValid(assignedToId)) {
      throw new AppError('Invalid assignedTo user ID.', 400);
    }
    const assignee = await User.findById(assignedToId);
    if (!assignee || assignee.role !== 'EXECUTOR') {
      throw new AppError('Assigned user must be a valid EXECUTOR.', 400);
    }
    validatedAssignedToId = assignee._id;
  }

  const task = await Task.create({
    _id: newTaskId,
    title: String(title).trim(),
    description: description ? String(description).trim() : '',
    dependency: validatedDependencyId,
    createdBy: creatorId,
    assignedTo: validatedAssignedToId,
  });

  const populatedTask = await Task.findById(task._id).populate(TASK_POPULATE);
  return formatTask(populatedTask);
};

/**
 * Updates a task's dependency while strictly preventing self-dependency and circular dependency.
 */
const updateTaskDependency = async ({ taskId, dependencyId, creatorId }) => {
  const task = await Task.findById(taskId);
  if (!task) {
    throw new AppError('Task not found.', 404);
  }

  if (task.createdBy.toString() !== creatorId.toString()) {
    throw new AppError('You are not authorized to modify this task.', 403);
  }

  if (task.status === 'COMPLETED') {
    throw new AppError('Cannot modify dependency of a completed task.', 400);
  }

  if (dependencyId === null || dependencyId === '') {
    task.dependency = null;
    await task.save();
    const updated = await Task.findById(task._id).populate(TASK_POPULATE);
    return formatTask(updated);
  }

  if (!mongoose.Types.ObjectId.isValid(dependencyId)) {
    throw new AppError('Invalid dependency task ID.', 400);
  }

  if (dependencyId.toString() === taskId.toString()) {
    throw new AppError('A task cannot depend on itself.', 400);
  }

  const depTask = await Task.findById(dependencyId);
  if (!depTask) {
    throw new AppError('Dependency task not found.', 404);
  }

  if (depTask.createdBy.toString() !== creatorId.toString()) {
    throw new AppError(
      'Unauthorized dependency reference. You can only link tasks you created.',
      403
    );
  }

  await assertNoCircularDependency(taskId, dependencyId);

  task.dependency = depTask._id;
  await task.save();

  const updated = await Task.findById(task._id).populate(TASK_POPULATE);
  return formatTask(updated);
};

const getCreatorTasks = async (creatorId) => {
  const tasks = await Task.find({ createdBy: creatorId })
    .populate(TASK_POPULATE)
    .sort({ createdAt: -1 });

  return tasks.map(formatTask);
};

const getExecutorAvailableTasks = async (executorId) => {
  const tasks = await Task.find({
    $or: [{ assignedTo: null }, { assignedTo: executorId }],
  })
    .populate(TASK_POPULATE)
    .sort({ createdAt: -1 });

  return tasks.map(formatTask);
};

const assertTaskAccess = (task, user) => {
  if (user.role === 'CREATOR') {
    const createdById = task.createdBy._id ? task.createdBy._id.toString() : task.createdBy.toString();
    if (createdById !== user._id.toString()) {
      throw new AppError('You are not authorized to access this task.', 403);
    }
  } else if (user.role === 'EXECUTOR') {
    if (task.assignedTo) {
      const assignedId = task.assignedTo._id
        ? task.assignedTo._id.toString()
        : task.assignedTo.toString();
      if (assignedId !== user._id.toString()) {
        throw new AppError('You are not authorized to access this task.', 403);
      }
    }
  }
};

const getTaskById = async (taskId, user) => {
  const task = await Task.findById(taskId).populate(TASK_POPULATE);
  if (!task) {
    throw new AppError('Task not found.', 404);
  }

  assertTaskAccess(task, user);
  return formatTask(task);
};

const getTaskDependencyStatus = async (taskId, user) => {
  const task = await Task.findById(taskId).populate(TASK_POPULATE);
  if (!task) {
    throw new AppError('Task not found.', 404);
  }

  assertTaskAccess(task, user);

  const formatted = formatTask(task);
  return {
    taskId: formatted.id,
    taskTitle: formatted.title,
    taskStatus: formatted.status,
    effectiveStatus: formatted.effectiveStatus,
    isBlocked: formatted.isBlocked,
    isEligible: formatted.isEligible,
    statusMessage: formatted.statusMessage,
    hasDependency: Boolean(formatted.dependency),
    dependency: formatted.dependency,
    dependencyStatus: formatted.dependencyStatus,
  };
};

/**
 * Strictly enforces dependency completion, role/assignment authorization,
 * and atomic status update to prevent duplicate/concurrent execution.
 */
const executeTask = async (taskId, executorUser) => {
  const task = await Task.findById(taskId);
  if (!task) {
    throw new AppError('Task not found.', 404);
  }

  if (task.assignedTo && task.assignedTo.toString() !== executorUser._id.toString()) {
    throw new AppError('You are not authorized to execute this task.', 403);
  }

  if (task.status === 'COMPLETED') {
    throw new AppError('Task is already completed and cannot be executed again.', 400);
  }

  if (task.dependency) {
    const dependencyTask = await Task.findById(task.dependency);
    if (!dependencyTask) {
      throw new AppError('Dependent task not found.', 404);
    }

    if (dependencyTask.status !== 'COMPLETED') {
      throw new AppError(
        'Cannot execute this task. Complete the dependent task first.',
        403
      );
    }
  }

  const updatedTask = await Task.findOneAndUpdate(
    { _id: taskId, status: { $ne: 'COMPLETED' } },
    { $set: { status: 'COMPLETED', completedAt: new Date() } },
    { new: true }
  ).populate(TASK_POPULATE);

  if (!updatedTask) {
    throw new AppError('Task is already completed and cannot be executed again.', 400);
  }

  return formatTask(updatedTask);
};

module.exports = {
  createTask,
  updateTaskDependency,
  getCreatorTasks,
  getExecutorAvailableTasks,
  getTaskById,
  getTaskDependencyStatus,
  executeTask,
  assertNoCircularDependency,
};
