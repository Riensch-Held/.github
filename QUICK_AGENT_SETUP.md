# Quick Setup: Self-Hosted Agent

## Step 1: Create Personal Access Token (PAT)

1. Go to: https://dev.azure.com/RH-GMBH-CO-KG/IT%20RuH/_usersSettings/tokens
2. Click **"New Token"**
3. Fill:
   - **Name**: `Self-Hosted Agent`
   - **Expiration**: 90 days
   - **Scopes**: Agent Pools (read, manage) + Deployment Groups (read, manage)
4. Click **"Create"** → **Copy token** (save it!)

## Step 2: Create Agent Pool in Azure DevOps

1. Go to: https://dev.azure.com/RH-GMBH-CO-KG/IT%20RuH/_settings/agentpools
2. Click **"Add pool"**
3. Fill:
   - **Name**: `Self-Hosted`
   - **Pipeline permissions**: Grant access to all pipelines
4. Click **"Create"**

## Step 3: Run Setup Script on Your Machine

Download `setup-agent.sh` from this repo and run:

```bash
# On macOS/Linux
chmod +x setup-agent.sh
./setup-agent.sh

# On Windows - run PowerShell as Admin:
# Follow SELF_HOSTED_AGENT.md "Windows" section
```

When prompted, paste your PAT token from Step 1.

## Step 4: Start Agent and Verify

```bash
# Start as service (Linux/macOS)
sudo systemctl start vsts-agent-*

# Check if online
# Go to: https://dev.azure.com/RH-GMBH-CO-KG/IT%20RuH/_settings/agentpools
# Should show your agent as "Online" ✅
```

## Step 5: Test Pipeline

1. Create PR in Azure DevOps
2. Watch it run on your self-hosted agent!

---

**That's it!** No more parallelism approval wait. Pipeline runs immediately on your machine.

📖 Full details: See `SELF_HOSTED_AGENT.md`
