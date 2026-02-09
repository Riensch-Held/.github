import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { toast } from "sonner";
import { Upload, FileText, CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface DocumentType {
  id: string;
  document_category: string;
  naming_convention: string;
  target_folder_bc: string;
  upload_page: string;
  responsible: string;
}

interface UploadedDocument {
  id: string;
  file_name: string;
  upload_date: string;
  bc_synced: boolean;
  document_type: DocumentType;
}

export const BCDocumentUpload = () => {
  const [documentTypes, setDocumentTypes] = useState<DocumentType[]>([]);
  const [selectedType, setSelectedType] = useState<string>("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [notes, setNotes] = useState("");
  const [uploading, setUploading] = useState(false);
  const [recentUploads, setRecentUploads] = useState<UploadedDocument[]>([]);
  const [selectedTypeInfo, setSelectedTypeInfo] = useState<DocumentType | null>(null);

  useEffect(() => {
    loadDocumentTypes();
    loadRecentUploads();
  }, []);

  useEffect(() => {
    if (selectedType) {
      const type = documentTypes.find((t) => t.id === selectedType);
      setSelectedTypeInfo(type || null);
    } else {
      setSelectedTypeInfo(null);
    }
  }, [selectedType, documentTypes]);

  const loadDocumentTypes = async () => {
    try {
      const { data, error } = await supabase
        .from("bc_document_types")
        .select("*")
        .eq("is_active", true)
        .order("document_category");

      if (error) throw error;
      setDocumentTypes(data || []);
    } catch (error: any) {
      toast.error("Fehler beim Laden der Dokumenttypen: " + error.message);
    }
  };

  const loadRecentUploads = async () => {
    try {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) return;

      const { data, error } = await supabase
        .from("bc_documents")
        .select(`
          *,
          document_type:bc_document_types(*)
        `)
        .eq("uploaded_by", userData.user.id)
        .order("upload_date", { ascending: false })
        .limit(5);

      if (error) throw error;
      setRecentUploads(data || []);
    } catch (error: any) {
      toast.error("Fehler beim Laden der Uploads: " + error.message);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
    }
  };

  const handleUpload = async () => {
    if (!selectedType || !selectedFile) {
      toast.error("Bitte wählen Sie einen Dokumenttyp und eine Datei aus");
      return;
    }

    setUploading(true);

    try {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error("Nicht angemeldet");

      // Upload file to Supabase Storage
      const fileExt = selectedFile.name.split(".").pop();
      const fileName = `${Date.now()}_${selectedFile.name}`;
      const filePath = `bc-documents/${userData.user.id}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from("documents")
        .upload(filePath, selectedFile);

      if (uploadError) throw uploadError;

      // Save document record
      const { data: insertData, error: insertError } = await supabase
        .from("bc_documents")
        .insert([
          {
            document_type_id: selectedType,
            file_name: selectedFile.name,
            file_path: filePath,
            file_size: selectedFile.size,
            uploaded_by: userData.user.id,
            notes: notes || null,
          },
        ])
        .select();

      if (insertError) throw insertError;

      toast.success("Dokument erfolgreich hochgeladen");
      
      // Trigger BC sync
      try {
        const { error: syncError } = await supabase.functions.invoke(
          "sync-bc-document",
          {
            body: { document_id: insertData[0].id },
          }
        );

        if (syncError) {
          console.error("BC sync error:", syncError);
          toast.error("Dokument hochgeladen, aber BC-Sync fehlgeschlagen");
        } else {
          toast.success("Dokument mit BC synchronisiert");
        }
      } catch (syncErr: any) {
        console.error("BC sync failed:", syncErr);
        toast.error("BC-Synchronisation konnte nicht gestartet werden");
      }

      setSelectedFile(null);
      setNotes("");
      setSelectedType("");
      loadRecentUploads();

      // Reset file input
      const fileInput = document.getElementById("file-upload") as HTMLInputElement;
      if (fileInput) fileInput.value = "";
    } catch (error: any) {
      toast.error("Fehler beim Hochladen: " + error.message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Dokument hochladen</CardTitle>
          <CardDescription>
            Wählen Sie einen Dokumenttyp und laden Sie die Datei hoch
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="document-type">Dokumenttyp</Label>
            <Select value={selectedType} onValueChange={setSelectedType}>
              <SelectTrigger id="document-type">
                <SelectValue placeholder="Dokumenttyp auswählen..." />
              </SelectTrigger>
              <SelectContent>
                {documentTypes.map((type) => (
                  <SelectItem key={type.id} value={type.id}>
                    {type.document_category}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedTypeInfo && (
            <div className="p-4 bg-muted rounded-lg space-y-2 text-sm">
              <div>
                <strong>Benennungskonvention:</strong>{" "}
                {selectedTypeInfo.naming_convention}
              </div>
              <div>
                <strong>Zielordner:</strong> {selectedTypeInfo.target_folder_bc}
              </div>
              <div>
                <strong>Upload Page:</strong> {selectedTypeInfo.upload_page}
              </div>
              <div>
                <strong>Verantwortlich:</strong> {selectedTypeInfo.responsible}
              </div>
            </div>
          )}

          <div>
            <Label htmlFor="file-upload">Datei auswählen</Label>
            <input
              id="file-upload"
              type="file"
              onChange={handleFileChange}
              className="block w-full text-sm text-foreground file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-primary file:text-primary-foreground hover:file:bg-primary/90 mt-2"
            />
            {selectedFile && (
              <p className="text-sm text-muted-foreground mt-2">
                {selectedFile.name} ({(selectedFile.size / 1024).toFixed(2)} KB)
              </p>
            )}
          </div>

          <div>
            <Label htmlFor="notes">Notizen (optional)</Label>
            <Textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Zusätzliche Informationen..."
              rows={3}
            />
          </div>

          <Button
            onClick={handleUpload}
            disabled={!selectedType || !selectedFile || uploading}
            className="w-full"
          >
            {uploading ? (
              "Wird hochgeladen..."
            ) : (
              <>
                <Upload className="mr-2 h-4 w-4" />
                Hochladen
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Letzte Uploads</CardTitle>
          <CardDescription>
            Ihre kürzlich hochgeladenen Dokumente
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {recentUploads.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                Noch keine Dokumente hochgeladen
              </p>
            ) : (
              recentUploads.map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-start space-x-3 p-3 border rounded-lg"
                >
                  <FileText className="h-5 w-5 text-muted-foreground mt-0.5" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{doc.file_name}</p>
                    <p className="text-xs text-muted-foreground">
                      {doc.document_type.document_category}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(doc.upload_date).toLocaleString("de-DE")}
                    </p>
                  </div>
                  {doc.bc_synced && (
                    <Badge variant="default" className="shrink-0">
                      <CheckCircle2 className="mr-1 h-3 w-3" />
                      Synced
                    </Badge>
                  )}
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
