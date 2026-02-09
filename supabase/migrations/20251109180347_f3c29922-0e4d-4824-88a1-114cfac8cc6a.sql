-- Add clientState validation support to webhook subscriptions
-- This allows us to validate incoming webhooks are legitimate

-- Add expected_client_state column if it doesn't exist
ALTER TABLE bc_webhook_subscriptions 
ADD COLUMN IF NOT EXISTS expected_client_state TEXT;

-- Update existing subscriptions to use their current client_state as expected
UPDATE bc_webhook_subscriptions 
SET expected_client_state = client_state 
WHERE expected_client_state IS NULL AND client_state IS NOT NULL;

-- Add index for faster lookups
CREATE INDEX IF NOT EXISTS idx_webhook_subscriptions_client_state 
ON bc_webhook_subscriptions(client_state);

COMMENT ON COLUMN bc_webhook_subscriptions.expected_client_state IS 
'Expected clientState value for webhook validation. Must match incoming webhook clientState.';