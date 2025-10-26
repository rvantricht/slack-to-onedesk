const Anthropic = require('@anthropic-ai/sdk');

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

/**
 * Summarize Slack messages using Claude
 * @param {Array} messages - Array of message objects with user and text
 * @returns {Promise<string>} - Summary of the conversation
 */
async function summarizeMessages(messages) {
  // Format messages for Claude
  const formattedMessages = messages
    .map((msg) => `${msg.user}: ${msg.text}`)
    .join('\n\n');

  const prompt = `Please analyze the following Slack conversation and provide a concise summary that includes:
1. Main topics discussed
2. Key decisions or action items
3. Any important questions or concerns raised

Conversation:
${formattedMessages}

Please provide a clear, structured summary suitable for creating a task description.`;

  try {
    const message = await anthropic.messages.create({
      model: 'claude-3-5-sonnet-20241022',
      max_tokens: 1024,
      messages: [
        {
          role: 'user',
          content: prompt,
        },
      ],
    });

    return message.content[0].text;
  } catch (error) {
    console.error('Error calling Claude API:', error);
    throw new Error('Failed to summarize messages with Claude');
  }
}

module.exports = {
  summarizeMessages,
};
