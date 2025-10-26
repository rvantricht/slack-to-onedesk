const { summarizeMessages } = require('../services/claude');
const { getActiveClients, createTask } = require('../services/onedesk');

/**
 * Fetch recent messages from a Slack channel
 */
async function fetchChannelMessages(client, channelId, count) {
  try {
    const result = await client.conversations.history({
      channel: channelId,
      limit: count,
    });

    // Get user info for each message to show real names
    const messagesWithUsers = await Promise.all(
      result.messages.reverse().map(async (msg) => {
        if (msg.user) {
          const userInfo = await client.users.info({ user: msg.user });
          return {
            user: userInfo.user.real_name || userInfo.user.name,
            text: msg.text,
            ts: msg.ts,
          };
        }
        return {
          user: 'Unknown',
          text: msg.text,
          ts: msg.ts,
        };
      })
    );

    return messagesWithUsers.filter((msg) => msg.text); // Filter out empty messages
  } catch (error) {
    console.error('Error fetching messages:', error);
    throw error;
  }
}

/**
 * Handle message count modal submission
 */
async function handleMessageCountSubmission({ ack, view, client, body }) {
  await ack();

  const metadata = JSON.parse(view.private_metadata);
  const messageCount = view.state.values.message_count_block.message_count_select.selected_option.value;

  try {
    // Fetch messages from the channel
    const messages = await fetchChannelMessages(
      client,
      metadata.channel_id,
      parseInt(messageCount)
    );

    // Summarize with Claude
    const summary = await summarizeMessages(messages);

    // Get active clients from OneDesk
    const clients = await getActiveClients();

    if (clients.length === 0) {
      // No clients found, show error
      await client.chat.postEphemeral({
        channel: metadata.channel_id,
        user: metadata.user_id,
        text: '❌ No active clients found in OneDesk. Please add clients first.',
      });
      return;
    }

    // Open second modal for client selection
    await client.views.open({
      trigger_id: body.trigger_id,
      view: {
        type: 'modal',
        callback_id: 'client_selection_modal',
        title: {
          type: 'plain_text',
          text: 'Select Client',
        },
        submit: {
          type: 'plain_text',
          text: 'Create Task',
        },
        close: {
          type: 'plain_text',
          text: 'Cancel',
        },
        blocks: [
          {
            type: 'section',
            block_id: 'summary_preview',
            text: {
              type: 'mrkdwn',
              text: `*Summary Preview:*\n${summary.substring(0, 500)}${summary.length > 500 ? '...' : ''}`,
            },
          },
          {
            type: 'divider',
          },
          {
            type: 'input',
            block_id: 'task_title_block',
            element: {
              type: 'plain_text_input',
              action_id: 'task_title_input',
              placeholder: {
                type: 'plain_text',
                text: 'Enter task title',
              },
            },
            label: {
              type: 'plain_text',
              text: 'Task Title',
            },
          },
          {
            type: 'input',
            block_id: 'client_select_block',
            element: {
              type: 'static_select',
              action_id: 'client_select',
              placeholder: {
                type: 'plain_text',
                text: 'Select a client',
              },
              options: clients.slice(0, 100).map((client) => ({
                text: {
                  type: 'plain_text',
                  text: `${client.name}${client.email ? ` (${client.email})` : ''}`,
                },
                value: client.id,
              })),
            },
            label: {
              type: 'plain_text',
              text: 'OneDesk Client',
            },
          },
        ],
        private_metadata: JSON.stringify({
          ...metadata,
          summary,
          message_count: messageCount,
        }),
      },
    });
  } catch (error) {
    console.error('Error in message count submission:', error);

    // Post error message to user
    await client.chat.postEphemeral({
      channel: metadata.channel_id,
      user: metadata.user_id,
      text: `❌ Error: ${error.message}`,
    });
  }
}

/**
 * Handle client selection and task creation
 */
async function handleClientSelectionSubmission({ ack, view, client, body }) {
  await ack();

  const metadata = JSON.parse(view.private_metadata);
  const taskTitle = view.state.values.task_title_block.task_title_input.value;
  const clientId = view.state.values.client_select_block.client_select.selected_option.value;

  try {
    // Create task in OneDesk
    const task = await createTask({
      title: taskTitle,
      description: metadata.summary,
      clientId: clientId,
    });

    // Post success message
    await client.chat.postMessage({
      channel: metadata.channel_id,
      text: `✅ Task created successfully in OneDesk!`,
      blocks: [
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `✅ *Task created successfully in OneDesk!*\n\n*Title:* ${taskTitle}\n*Messages summarized:* ${metadata.message_count}\n*Client:* ${view.state.values.client_select_block.client_select.selected_option.text.text}`,
          },
        },
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `*Summary:*\n${metadata.summary}`,
          },
        },
      ],
    });
  } catch (error) {
    console.error('Error creating task:', error);

    // Post error message to user
    await client.chat.postEphemeral({
      channel: metadata.channel_id,
      user: metadata.user_id,
      text: `❌ Error creating task: ${error.message}`,
    });
  }
}

module.exports = {
  handleMessageCountSubmission,
  handleClientSelectionSubmission,
};
