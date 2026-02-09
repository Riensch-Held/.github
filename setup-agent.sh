#!/bin/bash

# Self-Hosted Azure DevOps Agent Setup Script
# Run this on your LOCAL machine (not in the dev container)

set -e

echo "🔧 Azure DevOps Self-Hosted Agent Setup"
echo "======================================="
echo ""

# Step 1: Collect information
read -p "Enter your Azure DevOps Organization URL (e.g., https://dev.azure.com/RH-GMBH-CO-KG): " ORG_URL
read -p "Enter your Personal Access Token (PAT): " -s PAT
echo ""
read -p "Enter agent name (default: my-agent): " AGENT_NAME
AGENT_NAME=${AGENT_NAME:-my-agent}

# Step 2: Create directory
echo "📁 Creating agent directory..."
mkdir -p ~/azagent
cd ~/azagent

# Step 3: Download agent (choose based on OS)
echo "⬇️  Downloading Azure DevOps agent..."

if [[ "$OSTYPE" == "linux-gnu"* ]]; then
    AGENT_URL="https://vstsagentpackage.azureedge.net/agent/3.232.2/vsts-agent-linux-x64-3.232.2.tar.gz"
    wget "$AGENT_URL"
    tar zxvf vsts-agent-linux-x64-3.232.2.tar.gz
elif [[ "$OSTYPE" == "darwin"* ]]; then
    AGENT_URL="https://vstsagentpackage.azureedge.net/agent/3.232.2/vsts-agent-osx-x64-3.232.2.tar.gz"
    wget "$AGENT_URL"
    tar zxvf vsts-agent-osx-x64-3.232.2.tar.gz
elif [[ "$OSTYPE" == "msys" || "$OSTYPE" == "win32" ]]; then
    echo "⚠️  For Windows, please run setup from PowerShell as Administrator"
    exit 1
fi

# Step 4: Make scripts executable
chmod +x ./config.sh
chmod +x ./run.sh

# Step 5: Run configuration
echo "⚙️  Configuring agent..."
echo ""
echo "When prompted, use these values:"
echo "  Server URL: $ORG_URL"
echo "  PAT: [your token]"
echo "  Agent pool: Self-Hosted"
echo "  Agent name: $AGENT_NAME"
echo "  Run as service: Y (recommended)"
echo ""

# Create config response file
cat > responses.txt << EOF
$ORG_URL
$PAT
Self-Hosted
$AGENT_NAME
./_work
N
Y
EOF

# Run configuration with responses
./config.sh < responses.txt

# Clean up response file (contains sensitive data!)
rm responses.txt

echo ""
echo "✅ Agent configured successfully!"
echo ""
echo "🚀 To start the agent:"
if [[ "$OSTYPE" == "linux-gnu"* ]] || [[ "$OSTYPE" == "darwin"* ]]; then
    echo "   sudo systemctl start vsts-agent-$PAT"
    echo ""
    echo "📊 To check status:"
    echo "   sudo systemctl status vsts-agent-$PAT"
    echo ""
    echo "📋 To view logs:"
    echo "   tail -f ~/azagent/_diag/Agent_*.log"
else
    echo "   ./run.sh"
fi

echo ""
echo "Next steps:"
echo "1. Verify agent is online in Azure DevOps → Project Settings → Agent pools"
echo "2. Create a PR in Azure DevOps"
echo "3. Pipeline will run on your self-hosted agent!"
