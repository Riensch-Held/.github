import { useState, useEffect, useCallback } from 'react';
import { bcService } from '@/services';
import type { 
  BCConnectionConfig, 
  BCODataConfig, 
  BCSyncLog, 
  BCSyncConflict,
  BCDocument,
  BCDocumentType,
} from '@/types';
import { supabase } from '@/integrations/supabase/client';

export function useBCConnectionConfig() {
  const [config, setConfig] = useState<BCConnectionConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchConfig = useCallback(async () => {
    setLoading(true);
    setError(null);
    
    const result = await bcService.getConnectionConfig();
    
    if (result.success) {
      setConfig(result.data);
    } else {
      setError(result.error?.message || 'Failed to fetch config');
    }
    
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchConfig();
  }, [fetchConfig]);

  return { config, loading, error, refresh: fetchConfig };
}

export function useBCODataConfigs() {
  const [configs, setConfigs] = useState<BCODataConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchConfigs = useCallback(async () => {
    setLoading(true);
    setError(null);
    
    const result = await bcService.getODataConfigs();
    
    if (result.success && result.data) {
      setConfigs(result.data);
    } else {
      setError(result.error?.message || 'Failed to fetch configs');
    }
    
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchConfigs();
  }, [fetchConfigs]);

  return { configs, loading, error, refresh: fetchConfigs };
}

export function useBCSyncLogs(limit = 50) {
  const [logs, setLogs] = useState<BCSyncLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    
    const result = await bcService.getSyncLogs({ limit });
    
    if (result.success && result.data) {
      setLogs(result.data);
    } else {
      setError(result.error?.message || 'Failed to fetch logs');
    }
    
    setLoading(false);
  }, [limit]);

  // Realtime updates
  useEffect(() => {
    fetchLogs();

    const channel = supabase
      .channel('bc-sync-logs-hook')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'bc_sync_logs'
        },
        () => {
          fetchLogs();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchLogs]);

  return { logs, loading, error, refresh: fetchLogs };
}

export function useBCSyncConflicts() {
  const [conflicts, setConflicts] = useState<BCSyncConflict[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchConflicts = useCallback(async () => {
    setLoading(true);
    setError(null);
    
    const result = await bcService.getSyncConflicts();
    
    if (result.success && result.data) {
      setConflicts(result.data);
    } else {
      setError(result.error?.message || 'Failed to fetch conflicts');
    }
    
    setLoading(false);
  }, []);

  const resolveConflict = useCallback(async (
    conflictId: string,
    resolution: 'manual' | 'use_bc' | 'use_shopify',
    userId: string
  ) => {
    const result = await bcService.resolveConflict(conflictId, resolution, userId);
    
    if (result.success) {
      await fetchConflicts();
    }
    
    return result;
  }, [fetchConflicts]);

  useEffect(() => {
    fetchConflicts();
  }, [fetchConflicts]);

  return { 
    conflicts, 
    loading, 
    error, 
    refresh: fetchConflicts,
    resolveConflict,
  };
}

export function useBCDocuments() {
  const [documents, setDocuments] = useState<BCDocument[]>([]);
  const [documentTypes, setDocumentTypes] = useState<BCDocumentType[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDocuments = useCallback(async () => {
    setLoading(true);
    setError(null);
    
    const [docsResult, typesResult] = await Promise.all([
      bcService.getDocuments(),
      bcService.getDocumentTypes(),
    ]);
    
    if (docsResult.success && docsResult.data) {
      setDocuments(docsResult.data);
    }
    
    if (typesResult.success && typesResult.data) {
      setDocumentTypes(typesResult.data);
    }
    
    if (!docsResult.success) {
      setError(docsResult.error?.message || 'Failed to fetch documents');
    }
    
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  return { 
    documents, 
    documentTypes, 
    loading, 
    error, 
    refresh: fetchDocuments,
  };
}
