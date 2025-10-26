require('dotenv').config();
const { App } = require('@slack/bolt');
const { handleSummarizeCommand } = require('./handlers/slashCommand');
const {
  handleMessageCountSubmission,
  handleMessageSelectionSubmission,
  handleClientSelectionSubmission,
} = require('./handlers/interactions');

// Validate required environment variables
const requiredEnvVars = [
  'SLACK_BOT_TOKEN',
  'SLACK_SIGNING_SECRET',
  'SLACK_APP_TOKEN',
  'ANTHROPIC_API_KEY',
  'ONEDESK_API_URL',
  'ONEDESK_API_KEY',
  'ONEDESK_APPLICATION_ID',
];

const missingEnvVars = requiredEnvVars.filter((varName) => !process.env[varName]);

if (missingEnvVars.length > 0) {
  console.error('❌ Missing required environment variables:');
  missingEnvVars.forEach((varName) => console.error(`   - ${varName}`));
  console.error('\nPlease create a .env file based on .env.example');
  process.exit(1);
}

// Initialize Slack Bolt app
const app = new App({
  token: process.env.SLACK_BOT_TOKEN,
  signingSecret: process.env.SLACK_SIGNING_SECRET,
  socketMode: true,
  appToken: process.env.SLACK_APP_TOKEN,
  port: process.env.PORT || 3000,
});

// Register slash command handler
app.command('/summarize', handleSummarizeCommand);

// Register view submission handlers
app.view('message_count_modal', handleMessageCountSubmission);
app.view('message_selection_modal', handleMessageSelectionSubmission);
app.view('client_selection_modal', handleClientSelectionSubmission);

// Start the app
(async () => {
  try {
    await app.start();
    console.log('⚡️ Slack app is running!');
    console.log(`📝 Use the /summarize command in any channel to start`);
  } catch (error) {
    console.error('Failed to start app:', error);
    process.exit(1);
  }
})();

// Handle shutdown gracefully
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully...');
  await app.stop();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, shutting down gracefully...');
  await app.stop();
  process.exit(0);
});
