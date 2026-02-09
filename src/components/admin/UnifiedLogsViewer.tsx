import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { RefreshCw, Search, Download, Archive, ChevronDown, ChevronRight, Clock, Zap, Globe, AlertTriangle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { de } from 'date-fns/locale';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';

import type { Json } from '@/integrations/supabase/types';

interface EdgeFunctionLog {
  id: string;
  function_name: string;
  log_level: string;
  message: string;
  context: Json | null;
  execution_id: string | null;
  duration_ms: number | null;
  user_id: string | null;
  created_at: string;
}

interface ApiCallLog {
  id: string;
  config_id: string | null;
  endpoint_id: string | null;
  method: string;
  endpoint_path: string;
  request_body: Json | null;
  response_status: number | null;
  response_body: Json | null;
  error_message: string | null;
  duration_ms: number | null;
  called_by: string | null;
  created_at: string;
}

interface WebhookLog {
  id: string;
  subscription_id: string;
  change_type: string;
  resource: string;
  client_state: string | null;
  resource_data: Json | null;
  error_message: string | null;
  processed: boolean | null;
  processed_at: string | null;
  received_at: string | null;
}

interface LogStats {
  totalEdgeLogs: number;
  totalApiLogs: number;
  totalWebhookLogs: number;
  errorCount: number;
  warnCount: number;
}

export function UnifiedLogsViewer() {
  const [activeTab, setActiveTab] = useState('edge-functions');
  const [edgeLogs, setEdgeLogs] = useState<EdgeFunctionLog[]>([]);
  const [apiLogs, setApiLogs] = useState<ApiCallLog[]>([]);
  const [webhookLogs, setWebhookLogs] = useState<WebhookLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [levelFilter, setLevelFilter] = useState<string>('all');
  const [functionFilter, setFunctionFilter] = useState<string>('all');
  const [stats, setStats] = useState<LogStats>({ totalEdgeLogs: 0, totalApiLogs: 0, totalWebhookLogs: 0, errorCount: 0, warnCount: 0 });
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const { data: edgeData, error: edgeError } = await supabase
        .from('edge_function_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(500);

      if (edgeError) throw edgeError;
      setEdgeLogs(edgeData || []);

      const { data: apiData, error: apiError } = await supabase
        .from('bc_api_call_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(500);

      if (apiError) throw apiError;
      setApiLogs(apiData || []);

      const { data: webhookData, error: webhookError } = await supabase
        .from('bc_webhook_logs')
        .select('*')
        .order('received_at', { ascending: false })
        .limit(500);

      if (webhookError) throw webhookError;
      setWebhookLogs(webhookData || []);

      const errorCount = (edgeData || []).filter(l => l.log_level === 'error').length;
      const warnCount = (edgeData || []).filter(l => l.log_level === 'warn').length;
      
      setStats({
        totalEdgeLogs: (edgeData || []).length,
        totalApiLogs: (apiData || []).length,
        totalWebhookLogs: (webhookData || []).length,
        errorCount,
        warnCount,
      });
    } catch (error) {
      console.error('Error fetching logs:', error);
      toast.error('Fehler beim Laden der Logs');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const handleArchiveLogs = async () => {
    try {
      const { data, error } = await supabase.rpc('archive_old_logs');
      if (error) throw error;
      const result = data as { api_logs_archived: number; edge_logs_archived: number } | null;
      toast.success(`Archiviert: ${result?.api_logs_archived ?? 0} API, ${result?.edge_logs_archived ?? 0} Edge`);
      fetchLogs();
    } catch (error) {
      console.error('Error archiving logs:', error);
      toast.error('Fehler beim Archivieren');
    }
  };

  const exportLogs = (type: string) => {
    let data: unknown[] = [];
    let filename = '';
    
    switch (type) {
      case 'edge':
        data = edgeLogs;
        filename = 'edge_function_logs.json';
        break;
      case 'api':
        data = apiLogs;
        filename = 'api_call_logs.json';
        break;
      case 'webhook':
        data = webhookLogs;
        filename = 'webhook_logs.json';
        break;
    }

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const toggleRowExpanded = (id: string) => {
    const newExpanded = new Set(expandedRows);
    if (newExpanded.has(id)) {
      newExpanded.delete(id);
    } else {
      newExpanded.add(id);
    }
    setExpandedRows(newExpanded);
  };

  const getLevelBadge = (level: string) => {
    switch (level) {
      case 'error':
        return <Badge variant="destructive" className="text-[10px] px-1.5 py-0">Error</Badge>;
      case 'warn':
        return <Badge variant="outline" className="border-yellow-500 text-yellow-600 text-[10px] px-1.5 py-0">Warn</Badge>;
      case 'info':
        return <Badge variant="secondary" className="text-[10px] px-1.5 py-0">Info</Badge>;
      case 'debug':
        return <Badge variant="outline" className="text-[10px] px-1.5 py-0">Debug</Badge>;
      default:
        return <Badge className="text-[10px] px-1.5 py-0">{level}</Badge>;
    }
  };

  const getStatusBadge = (status: number | null) => {
    if (!status) return <Badge variant="outline" className="text-[10px] px-1.5 py-0">N/A</Badge>;
    if (status >= 200 && status < 300) return <Badge className="bg-green-500 text-[10px] px-1.5 py-0">{status}</Badge>;
    if (status >= 400 && status < 500) return <Badge variant="outline" className="border-yellow-500 text-yellow-600 text-[10px] px-1.5 py-0">{status}</Badge>;
    if (status >= 500) return <Badge variant="destructive" className="text-[10px] px-1.5 py-0">{status}</Badge>;
    return <Badge className="text-[10px] px-1.5 py-0">{status}</Badge>;
  };

  const formatDate = (dateStr: string) => {
    return format(new Date(dateStr), 'dd.MM HH:mm', { locale: de });
  };

  const filteredEdgeLogs = edgeLogs.filter(log => {
    const matchesSearch = searchTerm === '' || 
      log.message.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.function_name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesLevel = levelFilter === 'all' || log.log_level === levelFilter;
    const matchesFunction = functionFilter === 'all' || log.function_name === functionFilter;
    return matchesSearch && matchesLevel && matchesFunction;
  });

  const uniqueFunctions = [...new Set(edgeLogs.map(l => l.function_name))];

  // Mobile Card Component for Edge Function Logs
  const EdgeLogCard = ({ log }: { log: EdgeFunctionLog }) => (
    <Collapsible open={expandedRows.has(log.id)}>
      <Card className="mb-2">
        <CollapsibleTrigger asChild>
          <CardContent 
            className="p-3 cursor-pointer active:bg-muted/50"
            onClick={() => toggleRowExpanded(log.id)}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  {getLevelBadge(log.log_level)}
                  <span className="text-[10px] text-muted-foreground">{formatDate(log.created_at)}</span>
                </div>
                <p className="text-xs font-mono font-medium truncate">{log.function_name}</p>
                <p className="text-[11px] text-muted-foreground line-clamp-2 mt-1">{log.message}</p>
              </div>
              <div className="flex-shrink-0">
                {expandedRows.has(log.id) ? (
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                )}
              </div>
            </div>
          </CardContent>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="px-3 pb-3 pt-0 border-t space-y-2">
            {log.duration_ms && (
              <div className="flex items-center gap-1 text-xs">
                <Clock className="h-3 w-3" />
                <span>Dauer: {log.duration_ms}ms</span>
              </div>
            )}
            {log.execution_id && (
              <div className="text-xs">
                <span className="font-medium">Execution ID:</span>
                <code className="block text-[10px] bg-muted p-1 rounded mt-1 break-all">{log.execution_id}</code>
              </div>
            )}
            {log.context && (
              <div className="text-xs">
                <span className="font-medium">Context:</span>
                <pre className="text-[10px] bg-muted p-2 rounded mt-1 overflow-auto max-h-[120px]">
                  {JSON.stringify(log.context, null, 2)}
                </pre>
              </div>
            )}
          </div>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );

  // Mobile Card Component for API Logs
  const ApiLogCard = ({ log }: { log: ApiCallLog }) => (
    <Collapsible open={expandedRows.has(log.id)}>
      <Card className="mb-2">
        <CollapsibleTrigger asChild>
          <CardContent 
            className="p-3 cursor-pointer active:bg-muted/50"
            onClick={() => toggleRowExpanded(log.id)}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <Badge variant="outline" className="text-[10px] px-1.5 py-0">{log.method}</Badge>
                  {getStatusBadge(log.response_status)}
                  <span className="text-[10px] text-muted-foreground">{formatDate(log.created_at)}</span>
                </div>
                <p className="text-xs font-mono truncate">{log.endpoint_path}</p>
                {log.error_message && (
                  <p className="text-[11px] text-destructive line-clamp-1 mt-1">{log.error_message}</p>
                )}
              </div>
              <div className="flex-shrink-0">
                {expandedRows.has(log.id) ? (
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                )}
              </div>
            </div>
          </CardContent>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="px-3 pb-3 pt-0 border-t space-y-2">
            {log.duration_ms && (
              <div className="flex items-center gap-1 text-xs">
                <Clock className="h-3 w-3" />
                <span>Dauer: {log.duration_ms}ms</span>
              </div>
            )}
            {log.error_message && (
              <div className="text-xs text-destructive">
                <span className="font-medium">Error:</span> {log.error_message}
              </div>
            )}
            {log.request_body && (
              <div className="text-xs">
                <span className="font-medium">Request:</span>
                <pre className="text-[10px] bg-muted p-2 rounded mt-1 overflow-auto max-h-[80px]">
                  {JSON.stringify(log.request_body, null, 2)}
                </pre>
              </div>
            )}
            {log.response_body && (
              <div className="text-xs">
                <span className="font-medium">Response:</span>
                <pre className="text-[10px] bg-muted p-2 rounded mt-1 overflow-auto max-h-[80px]">
                  {JSON.stringify(log.response_body, null, 2)}
                </pre>
              </div>
            )}
          </div>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );

  // Mobile Card Component for Webhook Logs
  const WebhookLogCard = ({ log }: { log: WebhookLog }) => (
    <Collapsible open={expandedRows.has(log.id)}>
      <Card className="mb-2">
        <CollapsibleTrigger asChild>
          <CardContent 
            className="p-3 cursor-pointer active:bg-muted/50"
            onClick={() => toggleRowExpanded(log.id)}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <Badge variant="outline" className="text-[10px] px-1.5 py-0">{log.change_type}</Badge>
                  {log.processed ? (
                    log.error_message ? (
                      <Badge variant="destructive" className="text-[10px] px-1.5 py-0">Fail</Badge>
                    ) : (
                      <Badge className="bg-green-500 text-[10px] px-1.5 py-0">OK</Badge>
                    )
                  ) : (
                    <Badge variant="secondary" className="text-[10px] px-1.5 py-0">Pending</Badge>
                  )}
                  {log.received_at && (
                    <span className="text-[10px] text-muted-foreground">{formatDate(log.received_at)}</span>
                  )}
                </div>
                <p className="text-xs font-mono truncate">{log.resource}</p>
              </div>
              <div className="flex-shrink-0">
                {expandedRows.has(log.id) ? (
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                )}
              </div>
            </div>
          </CardContent>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="px-3 pb-3 pt-0 border-t space-y-2">
            <div className="text-xs">
              <span className="font-medium">Subscription ID:</span>
              <code className="block text-[10px] bg-muted p-1 rounded mt-1 break-all">{log.subscription_id}</code>
            </div>
            {log.error_message && (
              <div className="text-xs text-destructive">
                <span className="font-medium">Error:</span> {log.error_message}
              </div>
            )}
            {log.processed_at && (
              <div className="text-xs">
                <span className="font-medium">Verarbeitet:</span> {format(new Date(log.processed_at), 'dd.MM.yyyy HH:mm:ss', { locale: de })}
              </div>
            )}
            {log.resource_data && (
              <div className="text-xs">
                <span className="font-medium">Resource Data:</span>
                <pre className="text-[10px] bg-muted p-2 rounded mt-1 overflow-auto max-h-[80px]">
                  {JSON.stringify(log.resource_data, null, 2)}
                </pre>
              </div>
            )}
          </div>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );

  return (
    <div className="space-y-3 w-full">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-base sm:text-xl font-bold">System Logs</h2>
        </div>
        <div className="flex gap-1">
          <Button variant="outline" size="icon" onClick={handleArchiveLogs} className="h-8 w-8">
            <Archive className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="icon" onClick={fetchLogs} disabled={loading} className="h-8 w-8">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      {/* Stats - Horizontal Scroll on very small screens */}
      <div className="grid grid-cols-5 gap-1.5">
        <Card className="p-2 text-center">
          <Zap className="h-3 w-3 mx-auto mb-0.5 text-muted-foreground" />
          <div className="text-sm font-bold">{stats.totalEdgeLogs}</div>
          <div className="text-[9px] text-muted-foreground">Edge</div>
        </Card>
        <Card className="p-2 text-center">
          <Globe className="h-3 w-3 mx-auto mb-0.5 text-muted-foreground" />
          <div className="text-sm font-bold">{stats.totalApiLogs}</div>
          <div className="text-[9px] text-muted-foreground">API</div>
        </Card>
        <Card className="p-2 text-center">
          <RefreshCw className="h-3 w-3 mx-auto mb-0.5 text-muted-foreground" />
          <div className="text-sm font-bold">{stats.totalWebhookLogs}</div>
          <div className="text-[9px] text-muted-foreground">Hooks</div>
        </Card>
        <Card className="p-2 text-center border-destructive/30">
          <AlertTriangle className="h-3 w-3 mx-auto mb-0.5 text-destructive" />
          <div className="text-sm font-bold text-destructive">{stats.errorCount}</div>
          <div className="text-[9px] text-destructive">Errors</div>
        </Card>
        <Card className="p-2 text-center border-yellow-500/30">
          <AlertTriangle className="h-3 w-3 mx-auto mb-0.5 text-yellow-600" />
          <div className="text-sm font-bold text-yellow-600">{stats.warnCount}</div>
          <div className="text-[9px] text-yellow-600">Warn</div>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="w-full grid grid-cols-3 h-8">
          <TabsTrigger value="edge-functions" className="text-[11px] px-1">
            Edge ({stats.totalEdgeLogs})
          </TabsTrigger>
          <TabsTrigger value="api-calls" className="text-[11px] px-1">
            API ({stats.totalApiLogs})
          </TabsTrigger>
          <TabsTrigger value="webhooks" className="text-[11px] px-1">
            Hooks ({stats.totalWebhookLogs})
          </TabsTrigger>
        </TabsList>

        {/* Edge Functions Tab */}
        <TabsContent value="edge-functions" className="mt-2">
          {/* Filters */}
          <div className="flex gap-1.5 mb-2">
            <div className="flex-1 relative">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
              <Input
                placeholder="Suchen..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-7 h-8 text-xs"
              />
            </div>
            <Select value={levelFilter} onValueChange={setLevelFilter}>
              <SelectTrigger className="w-[70px] h-8 text-[11px]">
                <SelectValue placeholder="Level" />
              </SelectTrigger>
              <SelectContent className="bg-background border z-50">
                <SelectItem value="all" className="text-xs">Alle</SelectItem>
                <SelectItem value="error" className="text-xs">Error</SelectItem>
                <SelectItem value="warn" className="text-xs">Warn</SelectItem>
                <SelectItem value="info" className="text-xs">Info</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" size="icon" onClick={() => exportLogs('edge')} className="h-8 w-8 flex-shrink-0">
              <Download className="h-3 w-3" />
            </Button>
          </div>

          {/* Function Filter */}
          <Select value={functionFilter} onValueChange={setFunctionFilter}>
            <SelectTrigger className="w-full h-8 text-[11px] mb-2">
              <SelectValue placeholder="Alle Functions" />
            </SelectTrigger>
            <SelectContent className="bg-background border z-50 max-h-[200px]">
              <SelectItem value="all" className="text-xs">Alle Functions</SelectItem>
              {uniqueFunctions.map(fn => (
                <SelectItem key={fn} value={fn} className="text-xs">{fn}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Logs List */}
          <ScrollArea className="h-[calc(100vh-340px)] min-h-[250px]">
            {filteredEdgeLogs.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground text-sm">
                Keine Logs gefunden
              </div>
            ) : (
              filteredEdgeLogs.map(log => <EdgeLogCard key={log.id} log={log} />)
            )}
          </ScrollArea>
        </TabsContent>

        {/* API Calls Tab */}
        <TabsContent value="api-calls" className="mt-2">
          <div className="flex gap-1.5 mb-2 justify-end">
            <Button variant="outline" size="icon" onClick={() => exportLogs('api')} className="h-8 w-8">
              <Download className="h-3 w-3" />
            </Button>
          </div>

          <ScrollArea className="h-[calc(100vh-300px)] min-h-[250px]">
            {apiLogs.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground text-sm">
                Keine API Logs gefunden
              </div>
            ) : (
              apiLogs.map(log => <ApiLogCard key={log.id} log={log} />)
            )}
          </ScrollArea>
        </TabsContent>

        {/* Webhooks Tab */}
        <TabsContent value="webhooks" className="mt-2">
          <div className="flex gap-1.5 mb-2 justify-end">
            <Button variant="outline" size="icon" onClick={() => exportLogs('webhook')} className="h-8 w-8">
              <Download className="h-3 w-3" />
            </Button>
          </div>

          <ScrollArea className="h-[calc(100vh-300px)] min-h-[250px]">
            {webhookLogs.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground text-sm">
                Keine Webhook Logs gefunden
              </div>
            ) : (
              webhookLogs.map(log => <WebhookLogCard key={log.id} log={log} />)
            )}
          </ScrollArea>
        </TabsContent>
      </Tabs>
    </div>
  );
}
