# n8n Integration Setup Guide

## Overview
This document explains how to set up and use the n8n integration for workflow automation in the BC Integration Platform.

## Features
- **Vacation Approval Workflow**: Automated routing and notifications for vacation requests
- **BC Sync Failure Handler**: Intelligent error handling and alerting for Business Central sync failures
- **Workflow Monitoring**: Real-time dashboard for tracking n8n workflow executions

## Prerequisites
1. n8n instance (cloud or self-hosted)
2. MCP access enabled in n8n
3. Admin access to this application

## Setup Instructions

### 1. Enable MCP Access in n8n
1. Go to **Settings → MCP access** in your n8n instance
2. Toggle **Enable MCP access** (requires owner/admin permissions)
3. Copy the MCP URL (e.g., `https://my.app.n8n.cloud/mcp-server/http`)

### 2. Configure Environment Variables
Add these secrets via the Lovable backend:
```
N8N_WEBHOOK_URL=https://my.app.n8n.cloud/webhook
N8N_API_KEY=your_api_key_here (optional)
```

### 3. Create n8n Workflows

#### Workflow 1: Vacation Approval
**Webhook Path**: `/vacation-approval`

**Workflow Steps**:
1. **Webhook Trigger** - Listen on `/vacation-approval`
2. **Extract Data** - Parse incoming payload
3. **Check Status** - Branch based on approval/rejection
4. **Route Notification** 
   - If approved: Send celebration email + calendar invite
   - If rejected: Send explanation email
5. **Log to Database** - Update notification history
6. **Escalate if Needed** - If pending >2 days, notify department head

**Sample Payload**:
```json
{
  "requestId": "uuid",
  "employeeName": "Max Mustermann",
  "department": "Production",
  "status": "approved",
  "startDate": "2025-06-01",
  "endDate": "2025-06-14",
  "daysCount": 10,
  "reason": "Summer vacation",
  "reviewedBy": "admin@riensch.de",
  "timestamp": "2025-11-19T14:30:00Z"
}
```

**Enable MCP**: 
- Open workflow in n8n editor
- Go to **Settings** (workflow settings)
- Toggle **Available in MCP** ✅

#### Workflow 2: BC Sync Failure Handler
**Webhook Path**: `/bc-sync-failure`

**Workflow Steps**:
1. **Webhook Trigger** - Listen on `/bc-sync-failure`
2. **Parse Failures** - Extract failed sync details
3. **Retry Logic** - Attempt to retry sync (max 3 times)
4. **Check Failure Type**
   - Authentication error → Alert admin immediately
   - Network error → Retry with exponential backoff
   - Data error → Log for manual review
5. **Send Alert** - Email/SMS/Slack notification to admins
6. **Create Ticket** - Optionally create ticket in issue tracker
7. **Update Dashboard** - Refresh sync status in UI

**Sample Payload**:
```json
{
  "failedCount": 2,
  "totalCount": 10,
  "timestamp": "2025-11-19T14:30:00Z",
  "failedResults": [
    {
      "scheduleId": "uuid",
      "success": false,
      "error": "Connection timeout"
    }
  ]
}
```

**Enable MCP**: Same as above - toggle "Available in MCP" in workflow settings

### 4. Test Workflows

#### Test Vacation Approval:
```bash
curl -X POST https://my.app.n8n.cloud/webhook/vacation-approval \
  -H "Content-Type: application/json" \
  -d '{
    "requestId": "test-123",
    "employeeName": "Test User",
    "status": "approved",
    "startDate": "2025-12-01",
    "endDate": "2025-12-07"
  }'
```

#### Test BC Sync Failure:
```bash
curl -X POST https://my.app.n8n.cloud/webhook/bc-sync-failure \
  -H "Content-Type: application/json" \
  -d '{
    "failedCount": 1,
    "totalCount": 5,
    "timestamp": "2025-11-19T14:30:00Z",
    "failedResults": []
  }'
```

## Using the Integration

### Automatic Triggers
Workflows are triggered automatically when:
- **Vacation Approval**: Admin approves/rejects a vacation request
- **BC Sync Failure**: BC sync scheduler detects failures

### Manual Triggers
You can manually trigger workflows via the Lovable backend:
```typescript
await supabase.functions.invoke('trigger-n8n-workflow', {
  body: {
    workflowName: 'vacation-approval',
    payload: { /* your data */ }
  }
});
```

### Monitoring
View workflow executions in the admin panel:
- Navigate to **Admin → Automation Monitoring**
- Check the **n8n Workflow Monitor** card
- See real-time status, execution times, and results

## Workflow Templates

### Template: Email Escalation
```
Trigger → Wait 48h → Check Status → If Still Pending → Email Manager
```

### Template: Multi-Channel Notification
```
Trigger → Parse Event → Route by Channel (Email/SMS/Slack) → Send → Log
```

### Template: Data Sync Retry
```
Trigger → Retry (3x with backoff) → If Failed → Alert Admin → Create Ticket
```

## Troubleshooting

### Workflows Not Triggering
1. Verify MCP is enabled in n8n instance
2. Check "Available in MCP" is toggled ON for workflow
3. Verify webhook URL is correct in environment variables
4. Check n8n logs for incoming webhook requests

### Authentication Errors
1. Verify N8N_API_KEY is set correctly
2. Check API key permissions in n8n
3. Test webhook URL directly with curl

### Missing Workflow Executions
1. Check automation_tasks table in database
2. Verify Edge Function logs for errors
3. Check n8n execution history

## Best Practices

1. **Keep Workflows Modular**: Create reusable sub-workflows
2. **Add Error Handling**: Always include error catch nodes
3. **Log Everything**: Send execution logs to database
4. **Test Thoroughly**: Test each workflow before enabling
5. **Monitor Performance**: Track execution times and costs
6. **Document Changes**: Keep workflow documentation updated
7. **Version Control**: Use n8n's version control features

## Advanced Configuration

### Custom Workflows
To add custom workflows:
1. Create workflow in n8n with webhook trigger
2. Enable "Available in MCP"
3. Trigger via `trigger-n8n-workflow` edge function
4. Monitor in automation_tasks table

### Integration Points
Current integration points:
- `src/components/vacation/AdminApproval.tsx` - Vacation approvals
- `supabase/functions/bc-sync-scheduler/index.ts` - BC sync failures

To add more integration points:
1. Import supabase client
2. Call `supabase.functions.invoke('trigger-n8n-workflow', ...)`
3. Pass appropriate workflowName and payload

## Support
For issues or questions:
1. Check n8n documentation: https://docs.n8n.io
2. Review Edge Function logs in Lovable backend
3. Check automation_tasks table for execution history
4. Contact system administrator

## Next Steps
1. ✅ Set up n8n MCP access
2. ✅ Configure environment variables
3. ✅ Create vacation-approval workflow
4. ✅ Create bc-sync-failure workflow
5. ✅ Enable "Available in MCP" for both
6. ✅ Test workflows
7. ✅ Monitor executions
8. ⬜ Create additional custom workflows as needed
