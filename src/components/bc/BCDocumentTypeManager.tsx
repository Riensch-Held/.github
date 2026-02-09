import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Plus, Edit, Trash2, Search } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";

interface DocumentType {
  id: string;
  document_category: string;
  naming_convention: string;
  target_folder_bc: string;
  upload_page: string;
  responsible: string;
  remarks: string | null;
  is_active: boolean;
}

export const BCDocumentTypeManager = () => {
  const [documentTypes, setDocumentTypes] = useState<DocumentType[]>([]);
  const [filteredTypes, setFilteredTypes] = useState<DocumentType[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingType, setEditingType] = useState<DocumentType | null>(null);
  const [formData, setFormData] = useState({
    document_category: "",
    naming_convention: "",
    target_folder_bc: "",
    upload_page: "",
    responsible: "",
    remarks: "",
    is_active: true,
  });

  useEffect(() => {
    loadDocumentTypes();
  }, []);

  useEffect(() => {
    filterTypes();
  }, [searchTerm, documentTypes]);

  const loadDocumentTypes = async () => {
    try {
      const { data, error } = await supabase
        .from("bc_document_types")
        .select("*")
        .order("document_category");

      if (error) throw error;
      setDocumentTypes(data || []);
    } catch (error: any) {
      toast.error("Fehler beim Laden der Dokumenttypen: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  const filterTypes = () => {
    if (!searchTerm) {
      setFilteredTypes(documentTypes);
      return;
    }

    const filtered = documentTypes.filter(
      (type) =>
        type.document_category.toLowerCase().includes(searchTerm.toLowerCase()) ||
        type.target_folder_bc.toLowerCase().includes(searchTerm.toLowerCase()) ||
        type.responsible.toLowerCase().includes(searchTerm.toLowerCase())
    );
    setFilteredTypes(filtered);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      if (editingType) {
        const { error } = await supabase
          .from("bc_document_types")
          .update(formData)
          .eq("id", editingType.id);

        if (error) throw error;
        toast.success("Dokumenttyp erfolgreich aktualisiert");
      } else {
        const { error } = await supabase
          .from("bc_document_types")
          .insert([formData]);

        if (error) throw error;
        toast.success("Dokumenttyp erfolgreich erstellt");
      }

      setIsDialogOpen(false);
      resetForm();
      loadDocumentTypes();
    } catch (error: any) {
      toast.error("Fehler: " + error.message);
    }
  };

  const handleEdit = (type: DocumentType) => {
    setEditingType(type);
    setFormData({
      document_category: type.document_category,
      naming_convention: type.naming_convention,
      target_folder_bc: type.target_folder_bc,
      upload_page: type.upload_page,
      responsible: type.responsible,
      remarks: type.remarks || "",
      is_active: type.is_active,
    });
    setIsDialogOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Möchten Sie diesen Dokumenttyp wirklich löschen?")) return;

    try {
      const { error } = await supabase
        .from("bc_document_types")
        .delete()
        .eq("id", id);

      if (error) throw error;
      toast.success("Dokumenttyp erfolgreich gelöscht");
      loadDocumentTypes();
    } catch (error: any) {
      toast.error("Fehler beim Löschen: " + error.message);
    }
  };

  const resetForm = () => {
    setFormData({
      document_category: "",
      naming_convention: "",
      target_folder_bc: "",
      upload_page: "",
      responsible: "",
      remarks: "",
      is_active: true,
    });
    setEditingType(null);
  };

  if (loading) {
    return <div className="flex justify-center p-8">Lädt...</div>;
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <div className="flex-1 max-w-sm">
          <div className="relative">
            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Dokumenttyp suchen..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-8"
            />
          </div>
        </div>

        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={resetForm}>
              <Plus className="mr-2 h-4 w-4" />
              Neuer Dokumenttyp
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {editingType ? "Dokumenttyp bearbeiten" : "Neuer Dokumenttyp"}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="document_category">Dokument</Label>
                <Input
                  id="document_category"
                  value={formData.document_category}
                  onChange={(e) =>
                    setFormData({ ...formData, document_category: e.target.value })
                  }
                  required
                />
              </div>
              <div>
                <Label htmlFor="naming_convention">Benennung</Label>
                <Input
                  id="naming_convention"
                  value={formData.naming_convention}
                  onChange={(e) =>
                    setFormData({ ...formData, naming_convention: e.target.value })
                  }
                  required
                />
              </div>
              <div>
                <Label htmlFor="target_folder_bc">Zielordner in BC</Label>
                <Input
                  id="target_folder_bc"
                  value={formData.target_folder_bc}
                  onChange={(e) =>
                    setFormData({ ...formData, target_folder_bc: e.target.value })
                  }
                  required
                />
              </div>
              <div>
                <Label htmlFor="upload_page">Page zum Hochladen</Label>
                <Input
                  id="upload_page"
                  value={formData.upload_page}
                  onChange={(e) =>
                    setFormData({ ...formData, upload_page: e.target.value })
                  }
                  required
                />
              </div>
              <div>
                <Label htmlFor="responsible">Verantwortlich</Label>
                <Input
                  id="responsible"
                  value={formData.responsible}
                  onChange={(e) =>
                    setFormData({ ...formData, responsible: e.target.value })
                  }
                  required
                />
              </div>
              <div>
                <Label htmlFor="remarks">Bemerkungen</Label>
                <Textarea
                  id="remarks"
                  value={formData.remarks}
                  onChange={(e) =>
                    setFormData({ ...formData, remarks: e.target.value })
                  }
                  rows={3}
                />
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="is_active"
                  checked={formData.is_active}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, is_active: checked as boolean })
                  }
                />
                <Label htmlFor="is_active">Aktiv</Label>
              </div>
              <div className="flex justify-end space-x-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsDialogOpen(false)}
                >
                  Abbrechen
                </Button>
                <Button type="submit">Speichern</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="border rounded-lg">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Dokument</TableHead>
              <TableHead>Zielordner in BC</TableHead>
              <TableHead>Page zum Hochladen</TableHead>
              <TableHead>Verantwortlich</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Aktionen</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredTypes.map((type) => (
              <TableRow key={type.id}>
                <TableCell className="font-medium">
                  {type.document_category}
                </TableCell>
                <TableCell>{type.target_folder_bc}</TableCell>
                <TableCell>{type.upload_page}</TableCell>
                <TableCell>{type.responsible}</TableCell>
                <TableCell>
                  <Badge variant={type.is_active ? "default" : "secondary"}>
                    {type.is_active ? "Aktiv" : "Inaktiv"}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end space-x-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleEdit(type)}
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDelete(type.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {filteredTypes.length === 0 && (
        <div className="text-center py-8 text-muted-foreground">
          Keine Dokumenttypen gefunden
        </div>
      )}
    </div>
  );
};
