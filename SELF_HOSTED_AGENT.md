# Self-Hosted Agent Setup for Azure DevOps

Use your local machine or dev container as a self-hosted agent to run pipelines without waiting for parallelism approval.

## Prerequisites

- Azure DevOps account with project admin access
- Git installed
- Node.js 22+ installed
- Administrative/sudo access on your machine

## Step 1: Generate Personal Access Token (PAT)

1. Go to **Azure DevOps** → Click your profile → **Personal access tokens**
2. Click **"New Token"**
3. Fill in:
   - **Name**: `Self-Hosted Agent`
   - **Expiration**: 90 days
   - **Scopes**: Check these:
     - ✅ Agent Pools (read, manage)
     - ✅ Deployment Groups (read, manage)
4. Click **"Create"** and **copy the token** (you'll only see it once!)

## Step 2: Create Agent Pool

1. Go to **Project Settings** (bottom left)
2. Click **"Agent pools"** (left sidebar)
3. Click **"Add pool"**
4. Fill in:
   - **Pool to link**: Create new
   - **Name**: `Self-Hosted`
   - **Pipeline permissions**: Grant access to all pipelines
5. Click **"Create"**

## Step 3: Download and Configure Agent

### On Linux (your dev container):

```bash
# Create agent directory
mkdir -p ~/azagent && cd ~/azagent

# Download latest agent
wget https://vstsagentpackage.azureedge.net/agent/3.232.2/vsts-agent-linux-x64-3.232.2.tar.gz

# Extract
tar zxvf vsts-agent-linux-x64-3.232.2.tar.gz

# Configure agent
./config.sh
```

When prompted, enter:
- **Server URL**: `https://dev.azure.com/RH-GMBH-CO-KG`
- **PAT**: Paste your token from Step 1
- **Agent pool**: `Self-Hosted`
- **Agent name**: `my-agent` (or any name)
- **Work folder**: `./_work` (default)
- **Replace existing agent**: `N`
- **Run as service**: `Y` (recommended for auto-start)

### On macOS:

```bash
mkdir -p ~/azagent && cd ~/azagent
wget https://vstsagentpackage.azureedge.net/agent/3.232.2/vsts-agent-osx-x64-3.232.2.tar.gz
tar zxvf vsts-agent-osx-x64-3.232.2.tar.gz
./config.sh
```

### On Windows (PowerShell as Admin):

```powershell
mkdir C:\azagent
cd C:\azagent

# Download
$ProgressPreference = 'SilentlyContinue'
Invoke-WebRequest -Uri "https://vstsagentpackage.azureedge.net/agent/3.232.2/vsts-agent-win-x64-3.232.2.zip" -OutFile agent.zip

# Extract
Expand-Archive -Path agent.zip -DestinationPath .

# Configure
.\config.cmd
```

## Step 4: Start Agent

### If configured as service (Linux/macOS):

```bash
sudo systemctl start vsts-agent-{PAT}
sudo systemctl status vsts-agent-{PAT}
```

### If manual start:

```bash
cd ~/azagent
./run.sh
```

Keep this terminal open while agent runs.

## Step 5: Update Pipeline to Use Self-Hosted Pool

Edit `azure-pipelines.yml`:

```yaml
pool:
  name: 'Self-Hosted'  # Changed from vmImage
```

Or keep both:

```yaml
pool:
  name: 'Self-Hosted'
  demands:
    - Agent.Version -gtVersion 2.144.0
```

## Step 6: Test Pipeline

1. Create a test PR or commit to `main`
2. Pipeline should now run on your self-hosted agent
3. Check status: **Azure DevOps** → **Pipelines** → **Recent**

---

## ✅ Updated Pipeline with Self-Hosted Agent

Your `azure-pipelines.yml` is now configured for self-hosted agent. Just need to:

1. Generate PAT token
2. Create `Self-Hosted` pool
3. Run `./config.sh` on your machine
4. Start the agent

Then pipelines run immediately—no approval wait!

---

## Troubleshooting

**Agent not showing as online?**
```bash
# Check agent logs
cd ~/azagent
tail -f _diag/Agent_*.log
```

**Agent disconnects?**
```bash
# Restart agent
./run.sh
```

**Need to stop agent?**
```bash
# If service
sudo systemctl stop vsts-agent-*

# If manual
Ctrl+C in terminal
```

---

## Next Steps

1. Follow steps 1-4 above
2. Create PR in Azure DevOps
3. Watch it run on your self-hosted agent!
4. Deploy via Supabase Dashboard (DEPLOY_SUPABASE_DASHBOARD.md)

Questions? Contact: e.justus@riensch.de
