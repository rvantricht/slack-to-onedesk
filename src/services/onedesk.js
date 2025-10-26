const axios = require('axios');

const onedeskClient = axios.create({
  baseURL: process.env.ONEDESK_API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

/**
 * Get list of active clients from OneDesk
 * @returns {Promise<Array>} - Array of client objects
 */
async function getActiveClients() {
  try {
    const response = await onedeskClient.post('/read', {
      applicationId: process.env.ONEDESK_APPLICATION_ID,
      userSecretKey: process.env.ONEDESK_API_KEY,
      itemTypes: ['customer'],
      filters: {
        status: 'active',
      },
    });

    // Format clients for Slack dropdown
    return response.data.data.map((client) => ({
      id: client.id,
      name: client.name || client.email || `Customer ${client.id}`,
      email: client.email,
    }));
  } catch (error) {
    console.error('Error fetching OneDesk clients:', error.response?.data || error.message);
    throw new Error('Failed to fetch clients from OneDesk');
  }
}

/**
 * Create a task in OneDesk
 * @param {Object} taskData - Task information
 * @param {string} taskData.title - Task title
 * @param {string} taskData.description - Task description
 * @param {string} taskData.clientId - Client ID
 * @returns {Promise<Object>} - Created task object
 */
async function createTask(taskData) {
  try {
    const response = await onedeskClient.post('/create', {
      applicationId: process.env.ONEDESK_APPLICATION_ID,
      userSecretKey: process.env.ONEDESK_API_KEY,
      itemType: 'task',
      data: {
        name: taskData.title,
        description: taskData.description,
        customerId: taskData.clientId,
        status: 'open',
      },
    });

    return response.data;
  } catch (error) {
    console.error('Error creating OneDesk task:', error.response?.data || error.message);
    throw new Error('Failed to create task in OneDesk');
  }
}

module.exports = {
  getActiveClients,
  createTask,
};
