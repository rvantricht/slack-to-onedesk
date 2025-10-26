# Slack to OneDesk Integration

A Slack app that summarizes conversations using Claude AI and creates tasks in OneDesk with client selection.

## Features

- **Slash Command**: Use `/summarize` in any Slack channel
- **Flexible Message Selection**: Choose how many recent messages to fetch (5, 10, 15, 20, 30, or 50)
- **Pick Specific Messages**: Select exactly which messages to include with checkboxes
- **AI-Powered Summaries**: Leverages Claude AI to create intelligent conversation summaries
- **Client Selection**: Select from active OneDesk clients before creating tasks
- **Interactive Workflow**: User-friendly modals guide you through the process

## Workflow

1. Type `/summarize` in a Slack channel
2. Select the number of recent messages to fetch (5, 10, 15, 20, 30, or 50)
3. Review and select/deselect specific messages using checkboxes (all selected by default)
4. Claude AI analyzes and summarizes only the selected messages
5. Review the summary and enter a task title
6. Select the OneDesk client for the task
7. Task is automatically created in OneDesk with the summary as description

## Prerequisites

- Node.js 16.x or higher
- A Slack workspace with admin permissions
- An Anthropic API key (for Claude)
- A OneDesk account with API access

## Setup Instructions

### 1. Clone and Install Dependencies

```bash
git clone <repository-url>
cd slack-to-onedesk
npm install
```

### 2. Configure Slack App

1. Go to [https://api.slack.com/apps](https://api.slack.com/apps)
2. Click "Create New App" → "From scratch"
3. Name your app and select your workspace

#### Enable Socket Mode
1. Go to **Settings** → **Socket Mode**
2. Enable Socket Mode
3. Generate an App-Level Token with `connections:write` scope
4. Save the token (starts with `xapp-`)

#### Configure Bot Token Scopes
1. Go to **OAuth & Permissions**
2. Add the following Bot Token Scopes:
   - `channels:history` - View messages in public channels
   - `chat:write` - Send messages
   - `commands` - Add slash commands
   - `users:read` - View user information
   - `groups:history` - View messages in private channels (if needed)

3. Install the app to your workspace
4. Save the Bot User OAuth Token (starts with `xoxb-`)

#### Create Slash Command
1. Go to **Slash Commands**
2. Click "Create New Command"
3. Command: `/summarize`
4. Request URL: `https://your-domain.com/slack/events` (not needed for Socket Mode)
5. Short Description: "Summarize conversation and create OneDesk task"
6. Save

#### Get Signing Secret
1. Go to **Basic Information**
2. Copy the Signing Secret

### 3. Configure Anthropic (Claude) API

1. Sign up at [https://console.anthropic.com/](https://console.anthropic.com/)
2. Go to API Keys
3. Create a new API key
4. Save the key (starts with `sk-ant-`)

### 4. Configure OneDesk API

1. Log in to your OneDesk account
2. Go to **Administration** → **API**
3. Generate or copy your API key
4. Note your Application ID

### 5. Set Up Environment Variables

Create a `.env` file in the root directory:

```bash
cp .env.example .env
```

Edit `.env` and fill in your credentials:

```env
# Slack Configuration
SLACK_BOT_TOKEN=xoxb-your-bot-token
SLACK_SIGNING_SECRET=your-signing-secret
SLACK_APP_TOKEN=xapp-your-app-token

# Anthropic Claude API
ANTHROPIC_API_KEY=sk-ant-your-api-key

# OneDesk API
ONEDESK_API_URL=https://app.onedesk.com/rest/public/services
ONEDESK_API_KEY=your-onedesk-api-key
ONEDESK_APPLICATION_ID=your-application-id

# Server Configuration
PORT=3000
```

### 6. Run the Application

#### Development Mode (with auto-restart)
```bash
npm run dev
```

#### Production Mode
```bash
npm start
```

You should see:
```
⚡️ Slack app is running!
📝 Use the /summarize command in any channel to start
```

## Usage

1. In any Slack channel, type `/summarize`
2. A modal will appear asking how many recent messages to fetch
3. Select the desired number (5, 10, 15, 20, 30, or 50) and click "Next"
4. A second modal shows all fetched messages with checkboxes
5. Review and select/deselect specific messages you want to include (all are selected by default)
6. Click "Next"
7. Claude AI generates a summary of the selected messages
8. Review the AI-generated summary preview
9. Enter a task title
10. Select the OneDesk client from the dropdown
11. Click "Create Task"
12. A confirmation message will appear in the channel with the full summary

## Project Structure

```
slack-to-onedesk/
├── src/
│   ├── index.js                 # Main application entry point
│   ├── handlers/
│   │   ├── slashCommand.js      # Slash command handler
│   │   └── interactions.js      # Modal and interaction handlers
│   └── services/
│       ├── claude.js            # Claude AI integration
│       └── onedesk.js           # OneDesk API integration
├── .env.example                 # Environment variables template
├── .gitignore
├── package.json
└── README.md
```

## API Integration Details

### Claude AI
- Uses the Claude 3.5 Sonnet model
- Analyzes conversation context and generates structured summaries
- Identifies main topics, decisions, and action items

### OneDesk
- Fetches active clients for selection
- Creates tasks with full summary as description
- Links tasks to selected clients

## Troubleshooting

### App doesn't respond to slash command
- Verify Socket Mode is enabled
- Check that the App Token has `connections:write` scope
- Ensure the bot is invited to the channel (`/invite @YourBotName`)

### "No active clients found" error
- Verify your OneDesk API credentials
- Check that you have active clients in OneDesk
- Review the OneDesk API URL and Application ID

### Claude API errors
- Verify your Anthropic API key is valid
- Check you have sufficient API credits
- Review the Anthropic API status page

### Permission errors
- Ensure bot has required scopes
- Invite the bot to the channel where you're using the command
- Check workspace permissions

## Environment Variables Reference

| Variable | Description | Required |
|----------|-------------|----------|
| `SLACK_BOT_TOKEN` | Bot User OAuth Token from Slack | Yes |
| `SLACK_SIGNING_SECRET` | Signing Secret from Slack app | Yes |
| `SLACK_APP_TOKEN` | App-Level Token for Socket Mode | Yes |
| `ANTHROPIC_API_KEY` | API key for Claude AI | Yes |
| `ONEDESK_API_URL` | OneDesk API endpoint | Yes |
| `ONEDESK_API_KEY` | OneDesk API key | Yes |
| `ONEDESK_APPLICATION_ID` | OneDesk application ID | Yes |
| `PORT` | Server port (default: 3000) | No |

## License

MIT

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.
