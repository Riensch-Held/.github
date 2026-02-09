import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Download, FileJson, FileSpreadsheet, Upload } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface TRACESExportProps {
  ddsId: string;
  ddsReference: string;
}

export default function TRACESExport({ ddsId, ddsReference }: TRACESExportProps) {
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const { toast } = useToast();

  const exportGeoJSON = async () => {
    setLoading(true);
    try {
      // Fetch DDS data
      const { data: dds, error: ddsError } = await supabase
        .from("eudr_dds_statements")
        .select("*")
        .eq("id", ddsId)
        .single();

      if (ddsError) throw ddsError;

      // Fetch associated geodata
      const { data: geodata, error: geodataError } = await supabase
        .from("eudr_geodata")
        .select("*")
        .eq("dds_id", ddsId);

      if (geodataError) throw geodataError;

      // Create GeoJSON structure for TRACES
      const geoJSON = {
        type: "FeatureCollection",
        features: geodata?.map((geo) => ({
          type: "Feature",
          properties: {
            plot_identifier: geo.plot_identifier,
            country: geo.country,
            region: geo.region || "",
            area_hectares: geo.area_hectares,
            dds_reference: ddsReference,
            species: dds.species,
            harvest_country: dds.harvest_country,
          },
          geometry: geo.coordinates,
        })) || [],
      };

      // Download GeoJSON file
      const blob = new Blob([JSON.stringify(geoJSON, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `TRACES_Geodata_${ddsReference.replace(/\//g, "_")}.geojson`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast({
        title: "Success",
        description: "GeoJSON file exported successfully",
      });
    } catch (error: any) {
      console.error("Error exporting GeoJSON:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to export GeoJSON",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const exportDDSSummary = async () => {
    setLoading(true);
    try {
      // Fetch complete DDS data
      const { data: dds, error: ddsError } = await supabase
        .from("eudr_dds_statements")
        .select("*")
        .eq("id", ddsId)
        .single();

      if (ddsError) throw ddsError;

      // Fetch associated lots for consumption tracking
      const { data: lots, error: lotsError } = await supabase
        .from("eudr_lots")
        .select("lot_number, quantity_kg, purchase_date, supplier_name")
        .eq("dds_id", ddsId);

      if (lotsError) throw lotsError;

      // Create CSV content
      const csvLines = [
        "TRACES DDS Summary Export",
        `DDS Reference Number,${dds.dds_reference_number}`,
        `Verification Number,${dds.verification_number || "N/A"}`,
        `Submission Date,${dds.submission_date}`,
        `Status,${dds.status}`,
        `Risk Class,${dds.risk_class || "Standard"}`,
        "",
        "Operator Information",
        `Operator Name,${dds.operator_name}`,
        `Operator Address,${dds.operator_address || "N/A"}`,
        "",
        "Product Information",
        `Species (Scientific Name),${dds.species}`,
        `Harvest Country (ISO),${dds.harvest_country}`,
        `First Processing Date,${dds.first_processing_date}`,
        `Paper Grade,${dds.paper_grade || "N/A"}`,
        "",
        "Quantity Information",
        `Total Quantity (kg),${dds.total_quantity_kg}`,
        `Remaining Quantity (kg),${dds.remaining_quantity_kg}`,
        `Consumed Quantity (kg),${dds.total_quantity_kg - dds.remaining_quantity_kg}`,
        `Can Reuse (In Excess),${dds.can_reuse ? "Yes" : "No"}`,
        "",
        "Customs Declaration",
        `Customs Field Code,${dds.customs_field_code || "C690"}`,
        `Footer Text,${dds.document_footer_text || "N/A"}`,
        "",
        "Associated Lots",
        "Lot Number,Quantity (kg),Purchase Date,Supplier",
        ...(lots?.map(lot => 
          `${lot.lot_number},${lot.quantity_kg},${lot.purchase_date},${lot.supplier_name}`
        ) || []),
        "",
        "Notes",
        `${dds.notes || "No additional notes"}`,
      ];

      const csvContent = csvLines.join("\n");

      // Download CSV file
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `TRACES_DDS_Summary_${ddsReference.replace(/\//g, "_")}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast({
        title: "Success",
        description: "DDS summary exported successfully",
      });
    } catch (error: any) {
      console.error("Error exporting DDS summary:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to export DDS summary",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const exportXMLGeodata = async () => {
    setLoading(true);
    try {
      // Fetch DDS data
      const { data: dds, error: ddsError } = await supabase
        .from("eudr_dds_statements")
        .select("*")
        .eq("id", ddsId)
        .single();

      if (ddsError) throw ddsError;

      // Fetch associated geodata
      const { data: geodata, error: geodataError } = await supabase
        .from("eudr_geodata")
        .select("*")
        .eq("dds_id", ddsId);

      if (geodataError) throw geodataError;

      // Create XML structure for TRACES (simplified format)
      const xmlParts = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<GeodataSubmission>',
        `  <DDSReference>${ddsReference}</DDSReference>`,
        `  <Species>${dds.species}</Species>`,
        `  <HarvestCountry>${dds.harvest_country}</HarvestCountry>`,
        '  <Plots>',
      ];

      geodata?.forEach((geo) => {
        xmlParts.push('    <Plot>');
        xmlParts.push(`      <PlotIdentifier>${geo.plot_identifier}</PlotIdentifier>`);
        xmlParts.push(`      <Country>${geo.country}</Country>`);
        if (geo.region) xmlParts.push(`      <Region>${geo.region}</Region>`);
        xmlParts.push(`      <AreaHectares>${geo.area_hectares}</AreaHectares>`);
        xmlParts.push(`      <GeometryType>${geo.geometry_type}</GeometryType>`);
        
        if (geo.latitude && geo.longitude) {
          xmlParts.push(`      <Latitude>${geo.latitude}</Latitude>`);
          xmlParts.push(`      <Longitude>${geo.longitude}</Longitude>`);
        }
        
        xmlParts.push(`      <Coordinates>${JSON.stringify(geo.coordinates)}</Coordinates>`);
        xmlParts.push('    </Plot>');
      });

      xmlParts.push('  </Plots>');
      xmlParts.push('</GeodataSubmission>');

      const xmlContent = xmlParts.join('\n');

      // Download XML file
      const blob = new Blob([xmlContent], { type: "application/xml" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `TRACES_Geodata_${ddsReference.replace(/\//g, "_")}.xml`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast({
        title: "Success",
        description: "XML geodata file exported successfully",
      });
    } catch (error: any) {
      console.error("Error exporting XML:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to export XML",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Upload className="w-4 h-4 mr-2" />
          TRACES Export
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Export for TRACES Portal</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Generate files formatted for manual upload to the TRACES-NT portal. These files contain all required
            information for DDS submission.
          </p>

          <div className="grid gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <FileJson className="w-4 h-4" />
                  GeoJSON Geodata
                </CardTitle>
                <CardDescription>
                  Geodata in GeoJSON format (FeatureCollection) - accepted by TRACES for polygon/point uploads
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button onClick={exportGeoJSON} disabled={loading} className="w-full">
                  <Download className="w-4 h-4 mr-2" />
                  Export GeoJSON
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <FileJson className="w-4 h-4" />
                  XML Geodata
                </CardTitle>
                <CardDescription>
                  Geodata in XML format - alternative format accepted by TRACES
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button onClick={exportXMLGeodata} disabled={loading} variant="secondary" className="w-full">
                  <Download className="w-4 h-4 mr-2" />
                  Export XML
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4" />
                  DDS Summary (CSV)
                </CardTitle>
                <CardDescription>
                  Complete DDS information in CSV format - useful for reference and data entry
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button onClick={exportDDSSummary} disabled={loading} variant="secondary" className="w-full">
                  <Download className="w-4 h-4 mr-2" />
                  Export Summary
                </Button>
              </CardContent>
            </Card>
          </div>

          <div className="mt-4 p-4 bg-muted rounded-lg">
            <h4 className="font-semibold text-sm mb-2">Upload Instructions:</h4>
            <ol className="text-sm text-muted-foreground space-y-1 list-decimal list-inside">
              <li>Log into the TRACES-NT portal at traces.ec.europa.eu</li>
              <li>Navigate to "Create DDS" or "Due Diligence Statement"</li>
              <li>Upload the GeoJSON or XML file in the geodata section</li>
              <li>Fill remaining fields using the CSV summary as reference</li>
              <li>Submit and receive your C717 verification number</li>
              <li>Return here to update the DDS with the C717 reference</li>
            </ol>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
