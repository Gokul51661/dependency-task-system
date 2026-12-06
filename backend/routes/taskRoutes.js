const express = require('express');
const taskController = require('../controllers/taskController');
const { authenticate } = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/roleMiddleware');
const { validateObjectId } = require('../middleware/validateObjectId');

const router = express.Router();

// All task routes require authentication
router.use(authenticate);

// Creator endpoints
router.post('/', authorizeRoles('CREATOR'), taskController.createTask);
router.get('/created', authorizeRoles('CREATOR'), taskController.getCreatedTasks);
router.patch(
  '/:id/dependency',
  authorizeRoles('CREATOR'),
  validateObjectId('id'),
  taskController.updateTaskDependency
);

// Executor endpoints
router.get('/available', authorizeRoles('EXECUTOR'), taskController.getAvailableTasks);
router.get(
  '/:id/dependency-status',
  authorizeRoles('EXECUTOR'),
  validateObjectId('id'),
  taskController.getDependencyStatus
);
router.post(
  '/:id/execute',
  authorizeRoles('EXECUTOR'),
  validateObjectId('id'),
  taskController.executeTask
);

// Shared task details endpoint (role/ownership checked in service)
router.get('/:id', validateObjectId('id'), taskController.getTaskById);

module.exports = router;
