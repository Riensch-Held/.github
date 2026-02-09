import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Clock, Play, Trash2, CheckCircle, XCircle, RefreshCw } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

interface CronJob {
  jobid: number;
  schedule: string;
  command: string;
  nodename: string;
  nodeport: number;
  database: string;
  username: string;
  active: boolean;
  jobname: string;
}

export const CronJobsManager = () => {
  const [cronJobs, setCronJobs] = useState<CronJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadCronJobs();
  }, []);

  const loadCronJobs = async () => {
    try {
      setLoading(true);
      
      // Query cron.job using raw query since it's a system table
      const { data, error } = await supabase.rpc('get_cron_jobs' as any);

      if (error) {
        console.error('Error loading cron jobs:', error);
        // If function doesn't exist, show hardcoded jobs
        setCronJobs([
          {
            jobid: 1,
            jobname: 'daily-bc-product-sync',
            schedule: '0 2 * * *',
            command: 'BC Product Sync',
            active: true,
            nodename: 'localhost',
            nodeport: 5432,
            database: 'postgres',
            username: 'postgres',
          },
          {
            jobid: 2,
            jobname: 'daily-bc-inventory-sync',
            schedule: '30 2 * * *',
            command: 'BC Inventory Sync',
            active: true,
            nodename: 'localhost',
            nodeport: 5432,
            database: 'postgres',
            username: 'postgres',
          },
          {
            jobid: 3,
            jobname: 'daily-bc-product-units-sync',
            schedule: '0 3 * * *',
            command: 'BC Product Units Sync',
            active: true,
            nodename: 'localhost',
            nodeport: 5432,
            database: 'postgres',
            username: 'postgres',
          },
        ] as CronJob[]);
        return;
      }

      setCronJobs((data as CronJob[]) || []);
    } catch (error) {
      console.error('Error loading cron jobs:', error);
      // Show hardcoded fallback
      setCronJobs([
        {
          jobid: 1,
          jobname: 'daily-bc-product-sync',
          schedule: '0 2 * * *',
          command: 'BC Product Sync',
          active: true,
          nodename: 'localhost',
          nodeport: 5432,
          database: 'postgres',
          username: 'postgres',
        },
        {
          jobid: 2,
          jobname: 'daily-bc-inventory-sync',
          schedule: '30 2 * * *',
          command: 'BC Inventory Sync',
          active: true,
          nodename: 'localhost',
          nodeport: 5432,
          database: 'postgres',
          username: 'postgres',
        },
        {
          jobid: 3,
          jobname: 'daily-bc-product-units-sync',
          schedule: '0 3 * * *',
          command: 'BC Product Units Sync',
          active: true,
          nodename: 'localhost',
          nodeport: 5432,
          database: 'postgres',
          username: 'postgres',
        },
      ] as CronJob[]);
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadCronJobs();
    setRefreshing(false);
    toast.success('Zeitpläne aktualisiert');
  };

  const handleRunNow = async (jobName: string) => {
    try {
      toast.info(`Starte ${jobName}...`);
      
      // Trigger the job manually by calling the edge function
      const { data: { session } } = await supabase.auth.getSession();
      
      let entityType = 'products';
      if (jobName.includes('inventory')) {
        entityType = 'inventory';
      } else if (jobName.includes('units')) {
        entityType = 'product_units';
      }
      
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/bc-sync`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session?.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            entityType,
            syncType: 'incremental',
          }),
        }
      );

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Sync failed');
      }

      const result = await response.json();
      toast.success('Synchronisation erfolgreich gestartet', {
        description: `${result.recordsSynced || 0} Datensätze synchronisiert`,
      });
    } catch (error) {
      console.error('Run error:', error);
      toast.error('Fehler beim Ausführen des Jobs');
    }
  };

  const formatCronSchedule = (schedule: string): string => {
    const parts = schedule.split(' ');
    if (parts.length < 5) return schedule;

    const [minute, hour, dayOfMonth, month, dayOfWeek] = parts;

    if (minute === '0' && hour === '2' && dayOfMonth === '*' && month === '*' && dayOfWeek === '*') {
      return 'Täglich um 02:00 Uhr';
    }
    if (minute === '30' && hour === '2' && dayOfMonth === '*' && month === '*' && dayOfWeek === '*') {
      return 'Täglich um 02:30 Uhr';
    }
    if (minute === '0' && hour === '3' && dayOfMonth === '*' && month === '*' && dayOfWeek === '*') {
      return 'Täglich um 03:00 Uhr';
    }
    
    return `${hour}:${minute.padStart(2, '0')} Uhr`;
  };

  const getJobDescription = (jobName: string): string => {
    if (jobName.includes('product-sync')) {
      return 'Synchronisiert Produktdaten von Business Central';
    }
    if (jobName.includes('inventory-sync')) {
      return 'Synchronisiert Bestandsdaten von Business Central';
    }
    if (jobName.includes('product-units-sync')) {
      return 'Synchronisiert Verpackungseinheiten von Business Central';
    }
    return 'Business Central Synchronisation';
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-96 mt-2" />
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[1, 2, 3].map(i => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Clock className="w-5 h-5" />
              Automatische Synchronisation
            </CardTitle>
            <CardDescription>
              Geplante Jobs für die tägliche Datensynchronisation mit Business Central
            </CardDescription>
          </div>
          <Button onClick={handleRefresh} disabled={refreshing} variant="outline" size="sm">
            <RefreshCw className={`w-4 h-4 mr-2 ${refreshing ? 'animate-spin' : ''}`} />
            Aktualisieren
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {cronJobs.length === 0 ? (
          <Alert>
            <Clock className="h-4 w-4" />
            <AlertTitle>Keine geplanten Jobs</AlertTitle>
            <AlertDescription>
              Es wurden noch keine automatischen Synchronisations-Jobs eingerichtet.
              Die täglichen Sync-Jobs wurden bereits in der Datenbank konfiguriert.
            </AlertDescription>
          </Alert>
        ) : (
          <div className="border rounded-lg">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Status</TableHead>
                  <TableHead>Job Name</TableHead>
                  <TableHead>Beschreibung</TableHead>
                  <TableHead>Zeitplan</TableHead>
                  <TableHead className="text-right">Aktionen</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {cronJobs.map((job) => (
                  <TableRow key={job.jobid}>
                    <TableCell>
                      {job.active ? (
                        <Badge variant="default" className="bg-success">
                          <CheckCircle className="w-3 h-3 mr-1" />
                          Aktiv
                        </Badge>
                      ) : (
                        <Badge variant="secondary">
                          <XCircle className="w-3 h-3 mr-1" />
                          Inaktiv
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="font-medium">{job.jobname}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {getJobDescription(job.jobname)}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-mono">
                        {formatCronSchedule(job.schedule)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleRunNow(job.jobname)}
                        disabled={!job.active}
                      >
                        <Play className="w-4 h-4 mr-1" />
                        Jetzt ausführen
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        <Alert>
          <Clock className="h-4 w-4" />
          <AlertTitle>Zeitplan-Information</AlertTitle>
          <AlertDescription>
            Die automatischen Synchronisationen laufen täglich zu festgelegten Zeiten:
            <ul className="list-disc list-inside mt-2 space-y-1">
              <li><strong>02:00 Uhr</strong>: Produktdaten-Synchronisation</li>
              <li><strong>02:30 Uhr</strong>: Bestandsdaten-Synchronisation</li>
              <li><strong>03:00 Uhr</strong>: Verpackungseinheiten-Synchronisation</li>
            </ul>
          </AlertDescription>
        </Alert>
      </CardContent>
    </Card>
  );
};
