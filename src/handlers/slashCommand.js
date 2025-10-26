/**
 * Handle the /summarize slash command
 * Opens a modal for the user to select number of messages
 */
async function handleSummarizeCommand({ command, ack, client }) {
  await ack();

  try {
    // Open a modal for selecting number of messages
    await client.views.open({
      trigger_id: command.trigger_id,
      view: {
        type: 'modal',
        callback_id: 'message_count_modal',
        title: {
          type: 'plain_text',
          text: 'Summarize Conversation',
        },
        submit: {
          type: 'plain_text',
          text: 'Next',
        },
        close: {
          type: 'plain_text',
          text: 'Cancel',
        },
        blocks: [
          {
            type: 'input',
            block_id: 'message_count_block',
            element: {
              type: 'static_select',
              action_id: 'message_count_select',
              placeholder: {
                type: 'plain_text',
                text: 'Select number of messages',
              },
              options: [
                {
                  text: { type: 'plain_text', text: '5 messages' },
                  value: '5',
                },
                {
                  text: { type: 'plain_text', text: '10 messages' },
                  value: '10',
                },
                {
                  text: { type: 'plain_text', text: '15 messages' },
                  value: '15',
                },
                {
                  text: { type: 'plain_text', text: '20 messages' },
                  value: '20',
                },
                {
                  text: { type: 'plain_text', text: '30 messages' },
                  value: '30',
                },
                {
                  text: { type: 'plain_text', text: '50 messages' },
                  value: '50',
                },
              ],
            },
            label: {
              type: 'plain_text',
              text: 'Number of messages to summarize',
            },
          },
        ],
        private_metadata: JSON.stringify({
          channel_id: command.channel_id,
          user_id: command.user_id,
        }),
      },
    });
  } catch (error) {
    console.error('Error opening modal:', error);
  }
}

module.exports = {
  handleSummarizeCommand,
};
