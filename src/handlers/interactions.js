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
 * Opens a modal with checkboxes to select specific messages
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

    if (messages.length === 0) {
      await client.chat.postEphemeral({
        channel: metadata.channel_id,
        user: metadata.user_id,
        text: '❌ No messages found in this channel.',
      });
      return;
    }

    // Build blocks for message selection
    const messageBlocks = [
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: '*Select the messages you want to include in the summary:*',
        },
      },
      {
        type: 'divider',
      },
    ];

    // Add checkbox options for each message
    // Slack checkboxes accept max 10 options per block, so we'll use multiple blocks if needed
    const checkboxOptions = messages.map((msg, index) => {
      const previewText = msg.text.length > 75 ? msg.text.substring(0, 75) + '...' : msg.text;
      return {
        text: {
          type: 'mrkdwn',
          text: `*${msg.user}:* ${previewText}`,
        },
        value: index.toString(),
      };
    });

    // Split into chunks of 10 (Slack's limit per checkbox group)
    for (let i = 0; i < checkboxOptions.length; i += 10) {
      const chunk = checkboxOptions.slice(i, i + 10);
      messageBlocks.push({
        type: 'input',
        block_id: `message_select_block_${Math.floor(i / 10)}`,
        optional: false,
        element: {
          type: 'checkboxes',
          action_id: `message_checkboxes_${Math.floor(i / 10)}`,
          options: chunk,
          initial_options: chunk, // Pre-select all messages by default
        },
        label: {
          type: 'plain_text',
          text: i === 0 ? 'Messages' : `Messages (continued)`,
        },
      });
    }

    // Open modal with message checkboxes
    await client.views.open({
      trigger_id: body.trigger_id,
      view: {
        type: 'modal',
        callback_id: 'message_selection_modal',
        title: {
          type: 'plain_text',
          text: 'Select Messages',
        },
        submit: {
          type: 'plain_text',
          text: 'Next',
        },
        close: {
          type: 'plain_text',
          text: 'Cancel',
        },
        blocks: messageBlocks,
        private_metadata: JSON.stringify({
          ...metadata,
          messages: messages,
          message_count: messageCount,
          num_checkbox_blocks: Math.ceil(messages.length / 10),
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
 * Handle message selection modal submission
 * Summarizes selected messages and opens client selection modal
 */
async function handleMessageSelectionSubmission({ ack, view, client, body }) {
  await ack();

  const metadata = JSON.parse(view.private_metadata);
  const allMessages = metadata.messages;
  const numCheckboxBlocks = metadata.num_checkbox_blocks;

  try {
    // Collect all selected message indices from all checkbox blocks
    const selectedIndices = [];
    for (let i = 0; i < numCheckboxBlocks; i++) {
      const blockId = `message_select_block_${i}`;
      const actionId = `message_checkboxes_${i}`;
      const selectedOptions = view.state.values[blockId]?.[actionId]?.selected_options || [];
      selectedOptions.forEach(option => {
        selectedIndices.push(parseInt(option.value));
      });
    }

    if (selectedIndices.length === 0) {
      await client.chat.postEphemeral({
        channel: metadata.channel_id,
        user: metadata.user_id,
        text: '❌ Please select at least one message to summarize.',
      });
      return;
    }

    // Filter messages based on selection
    const selectedMessages = selectedIndices
      .sort((a, b) => a - b)
      .map(index => allMessages[index]);

    // Summarize with Claude
    const summary = await summarizeMessages(selectedMessages);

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

    // Open client selection modal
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
          selected_message_count: selectedIndices.length,
        }),
      },
    });
  } catch (error) {
    console.error('Error in message selection submission:', error);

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
            text: `✅ *Task created successfully in OneDesk!*\n\n*Title:* ${taskTitle}\n*Messages summarized:* ${metadata.selected_message_count}\n*Client:* ${view.state.values.client_select_block.client_select.selected_option.text.text}`,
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
  handleMessageSelectionSubmission,
  handleClientSelectionSubmission,
};
