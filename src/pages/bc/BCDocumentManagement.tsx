import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BCDocumentTypeManager } from "@/components/bc/BCDocumentTypeManager";
import { BCDocumentUpload } from "@/components/bc/BCDocumentUpload";
import { FileText, Upload, Settings } from "lucide-react";

export default function BCDocumentManagement() {
  return (
    <div className="container mx-auto p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">BC Dokumentenverwaltung</h1>
        <p className="text-muted-foreground mt-2">
          Verwalten Sie Dokumenttypen und laden Sie Dokumente für Business Central hoch
        </p>
      </div>

      <Tabs defaultValue="upload" className="space-y-6">
        <TabsList>
          <TabsTrigger value="upload">
            <Upload className="mr-2 h-4 w-4" />
            Dokument hochladen
          </TabsTrigger>
          <TabsTrigger value="types">
            <Settings className="mr-2 h-4 w-4" />
            Dokumenttypen verwalten
          </TabsTrigger>
        </TabsList>

        <TabsContent value="upload">
          <BCDocumentUpload />
        </TabsContent>

        <TabsContent value="types">
          <BCDocumentTypeManager />
        </TabsContent>
      </Tabs>
    </div>
  );
}
