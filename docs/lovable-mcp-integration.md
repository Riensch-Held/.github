# Lovable MCP Integration Playbook

This guide shows how to connect Lovable to external tools via MCP servers so the agent can operate with project context (Notion, Atlassian/Jira, Linear) and logistics data from SendCloud.

## Required Secrets

Store these secrets in Lovable Cloud or your DevOps variable group so the integration diagnostics can verify them:

- `MCP_NOTION_API_KEY` – Notion integration token
- `MCP_LINEAR_API_KEY` – Linear API key (workspace scope)
- `MCP_JIRA_BASE_URL` – Jira/Atlassian base URL (e.g., `https://your-domain.atlassian.net`)
- `MCP_JIRA_EMAIL` – Jira service account email
- `MCP_JIRA_API_TOKEN` – Jira API token
- `SENDCLOUD_API_KEY` – SendCloud API key (shared with the shipping sync)
- `SENDCLOUD_API_SECRET` – SendCloud API secret

## Connection Steps

1. Open the Lovable agent MCP settings.
2. Register each server with the corresponding credentials from above.
3. Enable the servers for your project workspace so the agent can read/write context.
4. Run the **Integration Diagnostics** in the app (`/bc/shopify` → Diagnose) to confirm all MCP secrets are present.

## SendCloud Invoice Forwarding

Use the `sendcloud-sync` edge function with the `sync_invoices` action to pull parcel data, generate invoice records, and mark them as ready for subsidiary forwarding. Optional payload fields:

```json
{
  "action": "sync_invoices",
  "subsidiaryCode": "SUB-DE",
  "subsidiaryEmail": "ap@subsidiary.example"
}
```

The function writes into `sendcloud_invoices` and marks invoices as `ready` when a subsidiary email is provided. Use the table to trigger downstream delivery (e.g., email or BC import) per subsidiary.
