import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { Plus, Edit, MapPin, FileText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import TRACESExport from "./TRACESExport";

interface DDSStatement {
  id: string;
  dds_reference_number: string;
  verification_number: string | null;
  submission_date: string;
  status: string;
  risk_class: string | null;
  total_quantity_kg: number;
  remaining_quantity_kg: number;
  can_reuse: boolean;
  harvest_country: string;
  species: string;
  first_processing_date: string;
  operator_name: string;
  operator_address: string | null;
  notes: string | null;
  reference_year: number | null;
  reference_month: number | null;
  paper_grade: string | null;
  customs_field_code: string | null;
  document_footer_text: string | null;
}

export default function EUDRDDSStatements() {
  const [statements, setStatements] = useState<DDSStatement[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingStatement, setEditingStatement] = useState<DDSStatement | null>(null);
  const [geodataDialogOpen, setGeodataDialogOpen] = useState(false);
  const [selectedDDS, setSelectedDDS] = useState<string | null>(null);
  const { toast } = useToast();

  const [formData, setFormData] = useState({
    dds_reference_number: "",
    verification_number: "",
    submission_date: new Date().toISOString().split("T")[0],
    status: "pending",
    risk_class: "standard",
    total_quantity_kg: "",
    remaining_quantity_kg: "",
    can_reuse: true,
    harvest_country: "",
    species: "",
    first_processing_date: "",
    operator_name: "",
    operator_address: "",
    notes: "",
    reference_year: new Date().getFullYear().toString(),
    reference_month: (new Date().getMonth() + 1).toString().padStart(2, '0'),
    paper_grade: "",
    customs_field_code: "C690",
    document_footer_text: "",
  });

  useEffect(() => {
    fetchStatements();
  }, []);

  const fetchStatements = async () => {
    try {
      const { data, error } = await supabase
        .from("eudr_dds_statements")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      setStatements(data || []);
    } catch (error) {
      console.error("Error fetching DDS statements:", error);
      toast({
        title: "Error",
        description: "Failed to load DDS statements",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      // Generate structured reference number if fields are provided
      let ddsReference = formData.dds_reference_number;
      if (formData.reference_year && formData.reference_month) {
        ddsReference = `EUDR/${formData.reference_month}/${formData.reference_year}/R+H`;
      }
      
      const submitData = {
        ...formData,
        dds_reference_number: ddsReference,
        total_quantity_kg: parseFloat(formData.total_quantity_kg),
        remaining_quantity_kg: parseFloat(formData.remaining_quantity_kg || formData.total_quantity_kg),
        reference_year: formData.reference_year ? parseInt(formData.reference_year) : null,
        reference_month: formData.reference_month ? parseInt(formData.reference_month) : null,
        created_by: user?.id,
      };

      if (editingStatement) {
        const { error } = await supabase
          .from("eudr_dds_statements")
          .update(submitData)
          .eq("id", editingStatement.id);

        if (error) throw error;
        toast({ title: "Success", description: "DDS statement updated successfully" });
      } else {
        const { error } = await supabase
          .from("eudr_dds_statements")
          .insert([submitData]);

        if (error) throw error;
        toast({ title: "Success", description: "DDS statement created successfully" });
      }

      setDialogOpen(false);
      resetForm();
      fetchStatements();
    } catch (error: any) {
      console.error("Error saving DDS statement:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to save DDS statement",
        variant: "destructive",
      });
    }
  };

  const resetForm = () => {
    setFormData({
      dds_reference_number: "",
      verification_number: "",
      submission_date: new Date().toISOString().split("T")[0],
      status: "pending",
      risk_class: "standard",
      total_quantity_kg: "",
      remaining_quantity_kg: "",
      can_reuse: true,
      harvest_country: "",
      species: "",
      first_processing_date: "",
      operator_name: "",
      operator_address: "",
      notes: "",
      reference_year: new Date().getFullYear().toString(),
      reference_month: (new Date().getMonth() + 1).toString().padStart(2, '0'),
      paper_grade: "",
      customs_field_code: "C690",
      document_footer_text: "",
    });
    setEditingStatement(null);
  };

  const openEditDialog = (statement: DDSStatement) => {
    setEditingStatement(statement);
    setFormData({
      dds_reference_number: statement.dds_reference_number,
      verification_number: statement.verification_number || "",
      submission_date: statement.submission_date.split("T")[0],
      status: statement.status,
      risk_class: statement.risk_class || "standard",
      total_quantity_kg: statement.total_quantity_kg.toString(),
      remaining_quantity_kg: statement.remaining_quantity_kg.toString(),
      can_reuse: statement.can_reuse,
      harvest_country: statement.harvest_country,
      species: statement.species,
      first_processing_date: statement.first_processing_date,
      operator_name: statement.operator_name,
      operator_address: statement.operator_address || "",
      notes: statement.notes || "",
      reference_year: statement.reference_year?.toString() || "",
      reference_month: statement.reference_month?.toString().padStart(2, '0') || "",
      paper_grade: statement.paper_grade || "",
      customs_field_code: statement.customs_field_code || "C690",
      document_footer_text: statement.document_footer_text || "",
    });
    setDialogOpen(true);
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive"> = {
      pending: "secondary",
      approved: "default",
      rejected: "destructive",
    };
    return <Badge variant={variants[status] || "secondary"}>{status}</Badge>;
  };

  if (loading) {
    return <div>Loading DDS statements...</div>;
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-muted-foreground">
          {statements.length} DDS statement(s) registered
        </p>
        <Dialog open={dialogOpen} onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) resetForm();
        }}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="w-4 h-4 mr-2" />
              Add DDS Statement
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {editingStatement ? "Edit DDS Statement" : "Add New DDS Statement"}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="reference_year">Reference Year *</Label>
                  <Input
                    id="reference_year"
                    type="number"
                    min="2024"
                    max="2050"
                    value={formData.reference_year}
                    onChange={(e) => setFormData({ ...formData, reference_year: e.target.value })}
                    placeholder="2026"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="reference_month">Reference Month (01-12) *</Label>
                  <Select
                    value={formData.reference_month}
                    onValueChange={(value) => setFormData({ ...formData, reference_month: value })}
                    required
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select month" />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from({ length: 12 }, (_, i) => i + 1).map(month => (
                        <SelectItem key={month} value={month.toString().padStart(2, '0')}>
                          {month.toString().padStart(2, '0')} - {new Date(2000, month - 1).toLocaleString('default', { month: 'long' })}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="p-3 bg-muted rounded-md">
                <p className="text-sm text-muted-foreground">
                  Generated Reference: <span className="font-mono font-bold">
                    {formData.reference_month && formData.reference_year 
                      ? `EUDR/${formData.reference_month}/${formData.reference_year}/R+H`
                      : 'EUDR/MM/YYYY/R+H'}
                  </span>
                </p>
              </div>

              <div>
                <Label htmlFor="paper_grade">Paper Grade</Label>
                <Select
                  value={formData.paper_grade}
                  onValueChange={(value) => setFormData({ ...formData, paper_grade: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select paper grade" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="flavourless_white">Flavourless White</SelectItem>
                    <SelectItem value="flavourless_brown">Flavourless Brown</SelectItem>
                    <SelectItem value="naturfine_white">Naturfine White</SelectItem>
                    <SelectItem value="naturfine_brown">Naturfine Brown</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="dds_reference_number">Manual DDS Reference (Optional)</Label>
                  <Input
                    id="dds_reference_number"
                    value={formData.dds_reference_number}
                    onChange={(e) => setFormData({ ...formData, dds_reference_number: e.target.value })}
                    placeholder="Leave empty to auto-generate"
                  />
                </div>
                <div>
                  <Label htmlFor="verification_number">Verification Number</Label>
                  <Input
                    id="verification_number"
                    value={formData.verification_number}
                    onChange={(e) => setFormData({ ...formData, verification_number: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <Label htmlFor="submission_date">Submission Date *</Label>
                  <Input
                    id="submission_date"
                    type="date"
                    value={formData.submission_date}
                    onChange={(e) => setFormData({ ...formData, submission_date: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="status">Status *</Label>
                  <Select
                    value={formData.status}
                    onValueChange={(value) => setFormData({ ...formData, status: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pending">Pending</SelectItem>
                      <SelectItem value="approved">Approved</SelectItem>
                      <SelectItem value="rejected">Rejected</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="risk_class">Risk Class</Label>
                  <Select
                    value={formData.risk_class}
                    onValueChange={(value) => setFormData({ ...formData, risk_class: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="standard">Standard</SelectItem>
                      <SelectItem value="enhanced">Enhanced</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="total_quantity_kg">Total Quantity (kg) *</Label>
                  <Input
                    id="total_quantity_kg"
                    type="number"
                    step="0.01"
                    value={formData.total_quantity_kg}
                    onChange={(e) => setFormData({ ...formData, total_quantity_kg: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="remaining_quantity_kg">Remaining Quantity (kg)</Label>
                  <Input
                    id="remaining_quantity_kg"
                    type="number"
                    step="0.01"
                    value={formData.remaining_quantity_kg}
                    onChange={(e) => setFormData({ ...formData, remaining_quantity_kg: e.target.value })}
                    placeholder="Same as total if not specified"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <Label htmlFor="harvest_country">Harvest Country *</Label>
                  <Input
                    id="harvest_country"
                    value={formData.harvest_country}
                    onChange={(e) => setFormData({ ...formData, harvest_country: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="species">Species *</Label>
                  <Input
                    id="species"
                    value={formData.species}
                    onChange={(e) => setFormData({ ...formData, species: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="first_processing_date">First Processing Date *</Label>
                  <Input
                    id="first_processing_date"
                    type="date"
                    value={formData.first_processing_date}
                    onChange={(e) => setFormData({ ...formData, first_processing_date: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="operator_name">Operator Name *</Label>
                <Input
                  id="operator_name"
                  value={formData.operator_name}
                  onChange={(e) => setFormData({ ...formData, operator_name: e.target.value })}
                  required
                />
              </div>

              <div>
                <Label htmlFor="operator_address">Operator Address</Label>
                <Input
                  id="operator_address"
                  value={formData.operator_address}
                  onChange={(e) => setFormData({ ...formData, operator_address: e.target.value })}
                />
              </div>

              <div>
                <Label htmlFor="notes">Notes</Label>
                <Textarea
                  id="notes"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  rows={3}
                />
              </div>

              <div className="space-y-3 border-t pt-4">
                <h3 className="text-sm font-semibold">Dokumententexte für Zollanmeldung & Belege</h3>
                
                <div>
                  <Label htmlFor="customs_field_code">ATLAS Feldcode (Feld 44)</Label>
                  <Input
                    id="customs_field_code"
                    value={formData.customs_field_code}
                    onChange={(e) => setFormData({ ...formData, customs_field_code: e.target.value })}
                    placeholder="C690"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Standardwert für Zollanmeldungen: C690
                  </p>
                </div>

                <div>
                  <Label htmlFor="document_footer_text">Fußzeile für Handelsdokumente</Label>
                  <Textarea
                    id="document_footer_text"
                    value={formData.document_footer_text}
                    onChange={(e) => setFormData({ ...formData, document_footer_text: e.target.value })}
                    placeholder={`EUDR-DDS-Referenznummer: ${formData.dds_reference_number || 'EUDR/MM/YYYY/R+H'} gilt für den Rohstoff Zellulose im Papier`}
                    rows={2}
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Text für Rechnungen, Lieferscheine und DESADV
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <Switch
                  id="can_reuse"
                  checked={formData.can_reuse}
                  onCheckedChange={(checked) => setFormData({ ...formData, can_reuse: checked })}
                />
                <Label htmlFor="can_reuse">Allow Multi-Shipment Reuse ("in excess")</Label>
              </div>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit">
                  {editingStatement ? "Update" : "Create"} DDS Statement
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="border rounded-lg">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>DDS Reference</TableHead>
              <TableHead>Operator</TableHead>
              <TableHead>Country/Species</TableHead>
              <TableHead>Quantity (kg)</TableHead>
              <TableHead>Risk</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {statements.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-muted-foreground">
                  No DDS statements found. Create your first statement to track TRACES submissions.
                </TableCell>
              </TableRow>
            ) : (
              statements.map((statement) => (
                <TableRow key={statement.id}>
                  <TableCell className="font-medium">
                    <div>{statement.dds_reference_number}</div>
                    {statement.verification_number && (
                      <div className="text-xs text-muted-foreground">
                        Verification: {statement.verification_number}
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    <div>{statement.operator_name}</div>
                    <div className="text-xs text-muted-foreground">
                      {format(new Date(statement.submission_date), "MMM d, yyyy")}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div>{statement.harvest_country}</div>
                    <div className="text-xs text-muted-foreground">{statement.species}</div>
                  </TableCell>
                  <TableCell>
                    <div>{statement.remaining_quantity_kg.toLocaleString()} / {statement.total_quantity_kg.toLocaleString()}</div>
                    {statement.can_reuse && (
                      <Badge variant="outline" className="text-xs">Reusable</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{statement.risk_class || "N/A"}</Badge>
                  </TableCell>
                  <TableCell>{getStatusBadge(statement.status)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <TRACESExport 
                        ddsId={statement.id}
                        ddsReference={statement.dds_reference_number}
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          setSelectedDDS(statement.id);
                          setGeodataDialogOpen(true);
                        }}
                        title="View Geodata"
                      >
                        <MapPin className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => openEditDialog(statement)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={geodataDialogOpen} onOpenChange={setGeodataDialogOpen}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Geodata Management</DialogTitle>
          </DialogHeader>
          <div className="text-center text-muted-foreground py-8">
            Geodata management interface (polygon/point editor) will be implemented here.
            <br />
            This will allow adding/editing coordinates for plots &gt;4 hectares.
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
