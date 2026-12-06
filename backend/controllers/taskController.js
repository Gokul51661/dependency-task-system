const taskService = require('../services/taskService');

const createTask = async (req, res, next) => {
  try {
    const { title, description, dependency, assignedTo } = req.body;
    const task = await taskService.createTask({
      title,
      description,
      dependencyId: dependency,
      assignedToId: assignedTo,
      creatorId: req.user._id,
    });

    return res.status(201).json({
      success: true,
      message: 'Task created successfully.',
      data: { task },
    });
  } catch (error) {
    return next(error);
  }
};

const updateTaskDependency = async (req, res, next) => {
  try {
    const { dependency } = req.body;
    const task = await taskService.updateTaskDependency({
      taskId: req.params.id,
      dependencyId: dependency,
      creatorId: req.user._id,
    });

    return res.status(200).json({
      success: true,
      message: 'Task dependency updated successfully.',
      data: { task },
    });
  } catch (error) {
    return next(error);
  }
};

const getCreatedTasks = async (req, res, next) => {
  try {
    const tasks = await taskService.getCreatorTasks(req.user._id);
    return res.status(200).json({
      success: true,
      count: tasks.length,
      data: { tasks },
    });
  } catch (error) {
    return next(error);
  }
};

const getAvailableTasks = async (req, res, next) => {
  try {
    const tasks = await taskService.getExecutorAvailableTasks(req.user._id);
    return res.status(200).json({
      success: true,
      count: tasks.length,
      data: { tasks },
    });
  } catch (error) {
    return next(error);
  }
};

const getTaskById = async (req, res, next) => {
  try {
    const task = await taskService.getTaskById(req.params.id, req.user);
    return res.status(200).json({
      success: true,
      data: { task },
    });
  } catch (error) {
    return next(error);
  }
};

const getDependencyStatus = async (req, res, next) => {
  try {
    const dependencyStatus = await taskService.getTaskDependencyStatus(req.params.id, req.user);
    return res.status(200).json({
      success: true,
      data: dependencyStatus,
    });
  } catch (error) {
    return next(error);
  }
};

const executeTask = async (req, res, next) => {
  try {
    const task = await taskService.executeTask(req.params.id, req.user);
    return res.status(200).json({
      success: true,
      message: 'Task executed and marked as COMPLETED.',
      data: {
        task,
        dependencyStatus: task.dependencyStatus,
      },
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  createTask,
  updateTaskDependency,
  getCreatedTasks,
  getAvailableTasks,
  getTaskById,
  getDependencyStatus,
  executeTask,
};
