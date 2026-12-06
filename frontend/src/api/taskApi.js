import axiosClient from './axiosClient';

export const createTaskApi = async (payload) => {
  const { data } = await axiosClient.post('/tasks', payload);
  return data;
};

export const getCreatedTasksApi = async () => {
  const { data } = await axiosClient.get('/tasks/created');
  return data;
};

export const updateTaskDependencyApi = async (taskId, dependency) => {
  const { data } = await axiosClient.patch(`/tasks/${taskId}/dependency`, { dependency });
  return data;
};

export const getAvailableTasksApi = async () => {
  const { data } = await axiosClient.get('/tasks/available');
  return data;
};

export const getTaskByIdApi = async (taskId) => {
  const { data } = await axiosClient.get(`/tasks/${taskId}`);
  return data;
};

export const getTaskDependencyStatusApi = async (taskId) => {
  const { data } = await axiosClient.get(`/tasks/${taskId}/dependency-status`);
  return data;
};

export const executeTaskApi = async (taskId) => {
  const { data } = await axiosClient.post(`/tasks/${taskId}/execute`);
  return data;
};
