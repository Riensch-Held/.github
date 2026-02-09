import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Upload, FileSpreadsheet, CheckCircle, XCircle, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import * as XLSX from 'xlsx-js-style';

interface ImportResult {
  success: string[];
  errors: Array<{ articleNumber: string; error: string }>;
}

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const PROCESSING_TIMEOUT = 30000; // 30 seconds

export const ProductImporter = () => {
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);

  const processExcelFile = async (file: File): Promise<any[]> => {
    const arrayBuffer = await file.arrayBuffer();
    const workbook = XLSX.read(arrayBuffer, { type: 'array' });
    
    const worksheet = workbook.Sheets[workbook.SheetNames[0]];
    if (!worksheet) {
      throw new Error('Keine Arbeitsblätter in der Datei gefunden');
    }

    return XLSX.utils.sheet_to_json(worksheet);
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file size
    if (file.size > MAX_FILE_SIZE) {
      toast.error('Datei zu groß', {
        description: 'Die maximale Dateigröße beträgt 10MB',
      });
      return;
    }

    setImporting(true);
    setResult(null);

    try {
      // Process with timeout protection
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Verarbeitung abgebrochen: Zeitüberschreitung')), PROCESSING_TIMEOUT)
      );

      const jsonData = await Promise.race([
        processExcelFile(file),
        timeoutPromise
      ]);

      // Parse product data
      const productsMap = new Map<string, any>();

      jsonData.forEach((row: any) => {
        const articleNumber = String(row['Artikelnr.'] || '').trim();
        const unitCode = String(row['Code'] || '').trim();
        
        if (!articleNumber || !unitCode) return;

        if (!productsMap.has(articleNumber)) {
          productsMap.set(articleNumber, {
            articleNumber,
            units: [],
          });
        }

        const product = productsMap.get(articleNumber);
        product.units.push({
          articleNumber,
          unitCode,
          quantityPerUnit: Number(row['Menge pro Einheit'] || 0),
          quantityRounding: Number(row['Mengenrundungspräzision'] || 0),
          length: Number(row['Länge'] || 0),
          width: Number(row['Breite'] || 0),
          height: Number(row['Höhe'] || 0),
          volume: Number(row['Volumen'] || 0),
          weight: Number(row['Gewicht'] || 0),
          gtin: String(row['GTIN'] || '').trim(),
          packagingType: String(row['Gebindeart'] || '').trim() || undefined,
          packagingCode: String(row['Gebindecode'] || '').trim() || undefined,
        });
      });

      const products = Array.from(productsMap.values());
      
      if (products.length === 0) {
        throw new Error('Keine gültigen Produkte in der Datei gefunden');
      }

      // Call edge function to import products
      const { data: importResult, error } = await supabase.functions.invoke('import-bc-products', {
        body: { products },
      });

      if (error) throw error;

      setResult(importResult as ImportResult);
      
      toast.success(`${importResult.success.length} Produkte erfolgreich importiert`, {
        description: importResult.errors.length > 0 
          ? `${importResult.errors.length} Fehler aufgetreten` 
          : 'Alle Produkte wurden erfolgreich verarbeitet',
      });
    } catch (error) {
      console.error('Import error:', error);
      toast.error('Import fehlgeschlagen', {
        description: error instanceof Error ? error.message : 'Unbekannter Fehler',
      });
    } finally {
      setImporting(false);
      event.target.value = '';
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileSpreadsheet className="w-5 h-5" />
          Produkt-Import aus Excel
        </CardTitle>
        <CardDescription>
          Importieren Sie Produkte aus einer Excel-Datei mit Business Central Artikelnummern
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="border-2 border-dashed border-border rounded-lg p-8 text-center">
          <input
            type="file"
            id="file-upload"
            accept=".xlsx,.xls"
            onChange={handleFileUpload}
            className="hidden"
            disabled={importing}
          />
          <label
            htmlFor="file-upload"
            className="cursor-pointer flex flex-col items-center gap-2"
          >
            {importing ? (
              <Loader2 className="w-12 h-12 text-primary animate-spin" />
            ) : (
              <Upload className="w-12 h-12 text-muted-foreground" />
            )}
            <div>
              <p className="text-sm font-medium">
                {importing ? 'Importiere Produkte...' : 'Excel-Datei hier ablegen'}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                oder klicken zum Auswählen
              </p>
            </div>
          </label>
        </div>

        {result && (
          <div className="space-y-4">
            {result.success.length > 0 && (
              <div className="bg-success/10 border border-success/20 rounded-lg p-4">
                <div className="flex items-start gap-3">
                  <CheckCircle className="w-5 h-5 text-success mt-0.5" />
                  <div className="flex-1">
                    <p className="font-medium text-success">
                      {result.success.length} Produkte erfolgreich importiert
                    </p>
                    <div className="mt-2 text-sm text-success/80">
                      {result.success.slice(0, 10).join(', ')}
                      {result.success.length > 10 && ` und ${result.success.length - 10} weitere`}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {result.errors.length > 0 && (
              <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-4">
                <div className="flex items-start gap-3">
                  <XCircle className="w-5 h-5 text-destructive mt-0.5" />
                  <div className="flex-1">
                    <p className="font-medium text-destructive">
                      {result.errors.length} Fehler beim Import
                    </p>
                    <div className="mt-2 space-y-1">
                      {result.errors.map((err, idx) => (
                        <div key={idx} className="text-sm text-destructive/80">
                          <span className="font-medium">{err.articleNumber}:</span> {err.error}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
};
