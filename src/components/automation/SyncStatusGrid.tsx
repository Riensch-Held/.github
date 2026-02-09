import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RefreshCw, CheckCircle, XCircle, Clock, AlertCircle } from "lucide-react";
import { format } from "date-fns";
import { de } from "date-fns/locale";

interface SyncStatus {
  id: string;
  platform: string;
  tenant_name: string | null;
  last_sync_at: string | null;
  sync_status: string;
  items_synced: number;
  errors_count: number;
  next_sync_scheduled: string | null;
  is_active: boolean;
}

export default function SyncStatusGrid() {
  const [syncStatuses, setSyncStatuses] = useState<SyncStatus[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSyncStatuses();

    const channel = supabase
      .channel('sync-status-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'sync_status'
        },
        () => {
          fetchSyncStatuses();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchSyncStatuses = async () => {
    try {
      const { data, error } = await supabase
        .from("sync_status")
        .select("*")
        .order("platform");

      if (error) throw error;
      setSyncStatuses(data || []);
    } catch (error) {
      console.error("Error fetching sync statuses:", error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "completed":
        return <CheckCircle className="h-5 w-5 text-green-600" />;
      case "failed":
        return <XCircle className="h-5 w-5 text-red-600" />;
      case "running":
        return <RefreshCw className="h-5 w-5 text-blue-600 animate-spin" />;
      default:
        return <Clock className="h-5 w-5 text-gray-600" />;
    }
  };

  const getPlatformLabel = (platform: string) => {
    const labels: Record<string, string> = {
      shopify: "Shopify",
      amazon: "Amazon",
      business_central: "Business Central",
      bc_riensch: "BC - Riensch & Held",
      bc_123filter: "BC - 1-2-3 Filter",
      bc_fnac: "BC - FNAC",
    };
    return labels[platform] || platform;
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-8">
        <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (syncStatuses.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <AlertCircle className="h-12 w-12 mx-auto mb-4 opacity-50" />
        <p>No sync configurations found</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {syncStatuses.map((sync) => (
        <Card key={sync.id} className={!sync.is_active ? "opacity-60" : ""}>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg">{getPlatformLabel(sync.platform)}</CardTitle>
              {getStatusIcon(sync.sync_status)}
            </div>
            {sync.tenant_name && (
              <p className="text-sm text-muted-foreground">{sync.tenant_name}</p>
            )}
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Status:</span>
              <Badge variant={sync.is_active ? "default" : "outline"}>
                {sync.is_active ? "Active" : "Inactive"}
              </Badge>
            </div>
            
            {sync.last_sync_at && (
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Last Sync:</span>
                <span className="text-sm font-medium">
                  {format(new Date(sync.last_sync_at), "PPp", { locale: de })}
                </span>
              </div>
            )}

            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Items Synced:</span>
              <span className="text-sm font-medium text-green-600">
                {sync.items_synced.toLocaleString()}
              </span>
            </div>

            {sync.errors_count > 0 && (
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Errors:</span>
                <span className="text-sm font-medium text-red-600">
                  {sync.errors_count}
                </span>
              </div>
            )}

            {sync.next_sync_scheduled && (
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Next Sync:</span>
                <span className="text-sm font-medium">
                  {format(new Date(sync.next_sync_scheduled), "p", { locale: de })}
                </span>
              </div>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}