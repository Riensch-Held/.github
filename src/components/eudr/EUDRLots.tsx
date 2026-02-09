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
import { Plus, Edit, CheckCircle, XCircle, Upload, FileText, Download } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { eudrLotSchema } from "@/lib/validationSchemas";

interface Lot {
  id: string;
  lot_number: string;
  product_id: string;
  dds_id: string;
  quantity_kg: number;
  purchase_date: string;
  supplier_name: string;
  supplier_country: string;
  fsc_certificate_number: string | null;
  fsc_certificate_expiry: string | null;
  customs_cleared: boolean;
  customs_clearance_date: string | null;
  c717_reference?: string | null;
  c717_submitted: boolean;
  y129_declared: boolean;
  status: string;
  notes: string | null;
  paper_grade: string | null;
  delivery_number: string | null;
  purchase_order_number: string | null;
  goods_receipt_date: string | null;
  goods_receipt_number: string | null;
  bc_external_batch_captured: boolean;
  bc_external_batch_date: string | null;
  geodata_document_path: string | null;
  geodata_document_type: string | null;
}

export default function EUDRLots() {
  const [lots, setLots] = useState<Lot[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [ddsStatements, setDdsStatements] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingLot, setEditingLot] = useState<Lot | null>(null);
  const { toast } = useToast();

  const [formData, setFormData] = useState({
    lot_number: "",
    product_id: "",
    dds_id: "",
    quantity_kg: "",
    purchase_date: new Date().toISOString().split("T")[0],
    supplier_name: "",
    supplier_country: "",
    fsc_certificate_number: "",
    fsc_certificate_expiry: "",
    customs_cleared: false,
    customs_clearance_date: "",
    c717_reference: "",
    c717_submitted: false,
    y129_declared: false,
    status: "active",
    notes: "",
    paper_grade: "",
    delivery_number: "",
    purchase_order_number: "",
    goods_receipt_date: "",
    goods_receipt_number: "",
    bc_external_batch_captured: false,
  });

  const [uploadingGeodata, setUploadingGeodata] = useState(false);
  const [geodataFile, setGeodataFile] = useState<File | null>(null);
  const [selectedDDSRemaining, setSelectedDDSRemaining] = useState<number | null>(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [lotsResult, productsResult, ddsResult] = await Promise.all([
        supabase.from("eudr_lots").select("*").order("created_at", { ascending: false }),
        supabase.from("eudr_products").select("id, article_number, description"),
        supabase.from("eudr_dds_statements").select("id, dds_reference_number, operator_name"),
      ]);

      if (lotsResult.error) throw lotsResult.error;
      if (productsResult.error) throw productsResult.error;
      if (ddsResult.error) throw ddsResult.error;

      setLots(lotsResult.data || []);
      setProducts(productsResult.data || []);
      setDdsStatements(ddsResult.data || []);
    } catch (error) {
      console.error("Error fetching data:", error);
      toast({
        title: "Error",
        description: "Failed to load data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleGeodataUpload = async (lotId: string) => {
    if (!geodataFile) return null;

    try {
      setUploadingGeodata(true);
      const fileExt = geodataFile.name.split('.').pop()?.toLowerCase();
      const fileName = `${lotId}_${Date.now()}.${fileExt}`;
      const filePath = `certificates/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('eudr-certificates')
        .upload(filePath, geodataFile);

      if (uploadError) throw uploadError;

      const { data: { user } } = await supabase.auth.getUser();

      return {
        geodata_document_path: filePath,
        geodata_document_type: fileExt,
        geodata_uploaded_at: new Date().toISOString(),
        geodata_uploaded_by: user?.id,
      };
    } catch (error) {
      console.error("Error uploading geodata:", error);
      throw error;
    } finally {
      setUploadingGeodata(false);
    }
  };

  const isQuantityValid = () => {
    if (!formData.quantity_kg || !selectedDDSRemaining || editingLot) return true;
    const requestedQty = parseFloat(formData.quantity_kg);
    return requestedQty <= selectedDDSRemaining;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate DDS quantity before submission (only for new lots)
    if (!editingLot && !isQuantityValid()) {
      toast({
        title: "Fehler",
        description: `Angeforderte Menge (${formData.quantity_kg} kg) überschreitet verfügbare DDS-Menge (${selectedDDSRemaining} kg)`,
        variant: "destructive",
      });
      return;
    }

    // Validate form data
    try {
      eudrLotSchema.parse({
        ...formData,
        quantity_kg: parseFloat(formData.quantity_kg),
      });
    } catch (error: any) {
      const errorMessage = error.errors?.[0]?.message || 'Ungültige Eingabe';
      toast({
        title: "Validierungsfehler",
        description: errorMessage,
        variant: "destructive",
      });
      return;
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();

      if (editingLot) {
        // Existing update logic
        const submitData: any = {
          ...formData,
          quantity_kg: parseFloat(formData.quantity_kg),
          customs_clearance_date: formData.customs_clearance_date || null,
          fsc_certificate_expiry: formData.fsc_certificate_expiry || null,
          fsc_certificate_number: formData.fsc_certificate_number || null,
          goods_receipt_date: formData.goods_receipt_date || null,
          purchase_order_number: formData.purchase_order_number || null,
          goods_receipt_number: formData.goods_receipt_number || null,
          bc_external_batch_date: formData.bc_external_batch_captured ? new Date().toISOString() : null,
        };

        if (geodataFile) {
          const geodataData = await handleGeodataUpload(editingLot.id);
          if (geodataData) {
            Object.assign(submitData, geodataData);
          }
        }

        const { error } = await supabase
          .from("eudr_lots")
          .update(submitData)
          .eq("id", editingLot.id);

        if (error) throw error;
        toast({ title: "Erfolg", description: "Charge erfolgreich aktualisiert" });
      } else {
        // NEW: Use the transaction function for lot creation
        const { data: result, error } = await supabase.rpc('create_lot_with_dds_consumption', {
          p_lot_number: formData.lot_number,
          p_product_id: formData.product_id,
          p_dds_id: formData.dds_id,
          p_quantity_kg: parseFloat(formData.quantity_kg),
          p_supplier_name: formData.supplier_name,
          p_supplier_country: formData.supplier_country,
          p_purchase_date: formData.purchase_date,
          p_fsc_certificate_number: formData.fsc_certificate_number || null,
          p_fsc_certificate_expiry: formData.fsc_certificate_expiry || null,
          p_customs_cleared: formData.customs_cleared,
          p_customs_clearance_date: formData.customs_clearance_date || null,
          p_paper_grade: formData.paper_grade || null,
          p_delivery_number: formData.delivery_number || null,
          p_purchase_order_number: formData.purchase_order_number || null,
          p_goods_receipt_number: formData.goods_receipt_number || null,
          p_goods_receipt_date: formData.goods_receipt_date || null,
          p_bc_external_batch_captured: formData.bc_external_batch_captured,
          p_notes: formData.notes || null,
        }) as { data: any; error: any };

        if (error) throw error;

        // Check if function returned an error
        if (!result?.success) {
          throw new Error(result?.error || "Failed to create lot");
        }

        // Handle geodata upload after lot creation succeeds
        if (geodataFile && result?.lot_id) {
          const geodataData = await handleGeodataUpload(result.lot_id);
          if (geodataData) {
            await supabase
              .from("eudr_lots")
              .update(geodataData)
              .eq("id", result.lot_id);
          }
        }

        toast({ 
          title: "Erfolg", 
          description: `Charge erstellt. ${result?.quantity_consumed} kg von DDS abgezogen. Verbleibend: ${result?.dds_remaining} kg`
        });
      }

      setDialogOpen(false);
      resetForm();
      fetchData();
    } catch (error: any) {
      console.error("Error saving lot:", error);
      
      // Show user-friendly error messages
      let errorMessage = "Charge konnte nicht gespeichert werden";
      if (error.message && error.message.includes('Insufficient quantity')) {
        errorMessage = error.message;
      }
      
      toast({
        title: "Fehler",
        description: errorMessage,
        variant: "destructive",
      });
    }
  };

  const handleDownloadGeodata = async (filePath: string) => {
    try {
      const { data, error } = await supabase.storage
        .from('eudr-certificates')
        .download(filePath);

      if (error) throw error;

      const url = URL.createObjectURL(data);
      const a = document.createElement('a');
      a.href = url;
      a.download = filePath.split('/').pop() || 'geodata';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error: any) {
      toast({
        title: "Fehler",
        description: "Geodaten-Dokument konnte nicht heruntergeladen werden",
        variant: "destructive",
      });
    }
  };

  const resetForm = () => {
    setFormData({
      lot_number: "",
      product_id: "",
      dds_id: "",
      quantity_kg: "",
      purchase_date: new Date().toISOString().split("T")[0],
      supplier_name: "",
      supplier_country: "",
      fsc_certificate_number: "",
      fsc_certificate_expiry: "",
      customs_cleared: false,
      customs_clearance_date: "",
      c717_reference: "",
      c717_submitted: false,
      y129_declared: false,
      status: "active",
      notes: "",
      paper_grade: "",
      delivery_number: "",
      purchase_order_number: "",
      goods_receipt_date: "",
      goods_receipt_number: "",
      bc_external_batch_captured: false,
    });
    setGeodataFile(null);
    setEditingLot(null);
    setSelectedDDSRemaining(null);
  };

  const openEditDialog = (lot: Lot) => {
    setEditingLot(lot);
    setFormData({
      lot_number: lot.lot_number,
      product_id: lot.product_id,
      dds_id: lot.dds_id,
      quantity_kg: lot.quantity_kg.toString(),
      purchase_date: lot.purchase_date,
      supplier_name: lot.supplier_name,
      supplier_country: lot.supplier_country,
      fsc_certificate_number: lot.fsc_certificate_number || "",
      fsc_certificate_expiry: lot.fsc_certificate_expiry || "",
      customs_cleared: lot.customs_cleared,
      customs_clearance_date: lot.customs_clearance_date || "",
      c717_reference: "",
      c717_submitted: lot.c717_submitted,
      y129_declared: lot.y129_declared,
      status: lot.status,
      notes: lot.notes || "",
      paper_grade: lot.paper_grade || "",
      delivery_number: lot.delivery_number || "",
      purchase_order_number: lot.purchase_order_number || "",
      goods_receipt_date: lot.goods_receipt_date?.split("T")[0] || "",
      goods_receipt_number: lot.goods_receipt_number || "",
      bc_external_batch_captured: lot.bc_external_batch_captured,
    });
    setDialogOpen(true);
  };

  const getProductName = (productId: string) => {
    const product = products.find(p => p.id === productId);
    return product ? `${product.article_number} - ${product.description}` : "Unknown";
  };

  const getDDSReference = (ddsId: string) => {
    const dds = ddsStatements.find(d => d.id === ddsId);
    return dds ? dds.dds_reference_number : "Unknown";
  };

  if (loading) {
    return <div>Loading lots...</div>;
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-muted-foreground">
          {lots.length} lot(s) tracked
        </p>
        <Dialog open={dialogOpen} onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) resetForm();
        }}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="w-4 h-4 mr-2" />
              Add Lot
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {editingLot ? "Edit Lot" : "Add New Lot"}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <Label htmlFor="lot_number">Lot Number *</Label>
                  <Input
                    id="lot_number"
                    value={formData.lot_number}
                    onChange={(e) => setFormData({ ...formData, lot_number: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="delivery_number">Delivery Number</Label>
                  <Input
                    id="delivery_number"
                    value={formData.delivery_number}
                    onChange={(e) => setFormData({ ...formData, delivery_number: e.target.value })}
                    placeholder="Links lot to delivery"
                  />
                </div>
                <div>
                  <Label htmlFor="quantity_kg">Quantity (kg) *</Label>
                  <Input
                    id="quantity_kg"
                    type="number"
                    step="0.01"
                    value={formData.quantity_kg}
                    onChange={(e) => setFormData({ ...formData, quantity_kg: e.target.value })}
                    required
                  />
                </div>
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
                  <Label htmlFor="product_id">Product *</Label>
                  <Select
                    value={formData.product_id}
                    onValueChange={(value) => setFormData({ ...formData, product_id: value })}
                    required
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select product" />
                    </SelectTrigger>
                    <SelectContent>
                      {products.map((product) => (
                        <SelectItem key={product.id} value={product.id}>
                          {product.article_number} - {product.description}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="dds_id">DDS Statement *</Label>
                  <Select
                    value={formData.dds_id}
                    onValueChange={async (value) => {
                      setFormData({ ...formData, dds_id: value });
                      
                      // Fetch and display remaining quantity
                      const { data } = await supabase
                        .from('eudr_dds_statements')
                        .select('remaining_quantity_kg, dds_reference_number')
                        .eq('id', value)
                        .single();
                        
                      if (data) {
                        setSelectedDDSRemaining(data.remaining_quantity_kg);
                      }
                    }}
                    required
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select DDS" />
                    </SelectTrigger>
                    <SelectContent>
                      {ddsStatements.map((dds) => (
                        <SelectItem key={dds.id} value={dds.id}>
                          {dds.dds_reference_number} - {dds.operator_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {selectedDDSRemaining !== null && !editingLot && (
                    <div className="text-sm text-muted-foreground mt-1">
                      Verfügbare Menge: <strong>{selectedDDSRemaining} kg</strong>
                      {parseFloat(formData.quantity_kg) > selectedDDSRemaining && (
                        <Badge variant="destructive" className="ml-2">
                          Menge überschreitet verfügbare Menge!
                        </Badge>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <Label htmlFor="purchase_date">Purchase Date *</Label>
                  <Input
                    id="purchase_date"
                    type="date"
                    value={formData.purchase_date}
                    onChange={(e) => setFormData({ ...formData, purchase_date: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="supplier_name">Supplier *</Label>
                  <Input
                    id="supplier_name"
                    value={formData.supplier_name}
                    onChange={(e) => setFormData({ ...formData, supplier_name: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="supplier_country">Supplier Country *</Label>
                  <Input
                    id="supplier_country"
                    value={formData.supplier_country}
                    onChange={(e) => setFormData({ ...formData, supplier_country: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="fsc_certificate_number">FSC Certificate #</Label>
                  <Input
                    id="fsc_certificate_number"
                    value={formData.fsc_certificate_number}
                    onChange={(e) => setFormData({ ...formData, fsc_certificate_number: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="fsc_certificate_expiry">FSC Expiry Date</Label>
                  <Input
                    id="fsc_certificate_expiry"
                    type="date"
                    value={formData.fsc_certificate_expiry}
                    onChange={(e) => setFormData({ ...formData, fsc_certificate_expiry: e.target.value })}
                  />
                </div>
              </div>

              <div className="border-t pt-4 mt-4">
                <h3 className="text-sm font-semibold mb-3">Wareneingang (Goods Receipt)</h3>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <Label htmlFor="purchase_order_number">Purchase Order # (BC)</Label>
                    <Input
                      id="purchase_order_number"
                      value={formData.purchase_order_number}
                      onChange={(e) => setFormData({ ...formData, purchase_order_number: e.target.value })}
                      placeholder="EK-XXXX"
                    />
                  </div>
                  <div>
                    <Label htmlFor="goods_receipt_number">Goods Receipt # (BC)</Label>
                    <Input
                      id="goods_receipt_number"
                      value={formData.goods_receipt_number}
                      onChange={(e) => setFormData({ ...formData, goods_receipt_number: e.target.value })}
                      placeholder="WE-XXXX"
                    />
                  </div>
                  <div>
                    <Label htmlFor="goods_receipt_date">Goods Receipt Date</Label>
                    <Input
                      id="goods_receipt_date"
                      type="date"
                      value={formData.goods_receipt_date}
                      onChange={(e) => setFormData({ ...formData, goods_receipt_date: e.target.value })}
                    />
                  </div>
                </div>

                <div className="flex items-center space-x-2 mt-3">
                  <Switch
                    id="bc_external_batch_captured"
                    checked={formData.bc_external_batch_captured}
                    onCheckedChange={(checked) => setFormData({ ...formData, bc_external_batch_captured: checked })}
                  />
                  <Label htmlFor="bc_external_batch_captured">
                    External Batch Number Captured in BC
                  </Label>
                </div>
              </div>

              <div className="border-t pt-4 mt-4">
                <h3 className="text-sm font-semibold mb-3">Geodaten (Geodata Documents)</h3>
                <div>
                  <Label htmlFor="geodata_file">Upload Geodata (PDF/XML)</Label>
                  <div className="flex gap-2 items-start mt-1">
                    <Input
                      id="geodata_file"
                      type="file"
                      accept=".pdf,.xml"
                      onChange={(e) => setGeodataFile(e.target.files?.[0] || null)}
                      className="flex-1"
                    />
                    {editingLot?.geodata_document_path && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleDownloadGeodata(editingLot.geodata_document_path!)}
                      >
                        <Download className="w-4 h-4 mr-1" />
                        Current
                      </Button>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    Stored in DMS: Certificates / Articles (purchase order-related)
                  </p>
                  {geodataFile && (
                    <p className="text-xs text-green-600 mt-1">
                      ✓ Selected: {geodataFile.name}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="customs_clearance_date">Customs Clearance Date</Label>
                  <Input
                    id="customs_clearance_date"
                    type="date"
                    value={formData.customs_clearance_date}
                    onChange={(e) => setFormData({ ...formData, customs_clearance_date: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="c717_reference">C717 DDS Reference</Label>
                  <Input
                    id="c717_reference"
                    value={formData.c717_reference}
                    onChange={(e) => setFormData({ ...formData, c717_reference: e.target.value })}
                    placeholder="DDS-2025-00123"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="status">Status</Label>
                  <Select
                    value={formData.status}
                    onValueChange={(value) => setFormData({ ...formData, status: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="consumed">Consumed</SelectItem>
                      <SelectItem value="expired">Expired</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center space-x-2">
                    <Switch
                      id="y129_declared"
                      checked={formData.y129_declared}
                      onCheckedChange={(checked) => setFormData({ ...formData, y129_declared: checked })}
                    />
                    <Label htmlFor="y129_declared">Y129 Declaration (Ex-Position)</Label>
                  </div>
                </div>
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

              <div className="grid grid-cols-3 gap-4">
                <div className="flex items-center space-x-2">
                  <Switch
                    id="customs_cleared"
                    checked={formData.customs_cleared}
                    onCheckedChange={(checked) => setFormData({ ...formData, customs_cleared: checked })}
                  />
                  <Label htmlFor="customs_cleared">Customs Cleared</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <Switch
                    id="c717_submitted"
                    checked={formData.c717_submitted}
                    onCheckedChange={(checked) => setFormData({ ...formData, c717_submitted: checked })}
                  />
                  <Label htmlFor="c717_submitted">C717 Submitted</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <Switch
                    id="y129_declared"
                    checked={formData.y129_declared}
                    onCheckedChange={(checked) => setFormData({ ...formData, y129_declared: checked })}
                  />
                  <Label htmlFor="y129_declared">Y129 Declared</Label>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setDialogOpen(false);
                    resetForm();
                  }}
                >
                  Abbrechen
                </Button>
                <Button 
                  type="submit" 
                  disabled={!isQuantityValid()}
                  className="min-w-[150px]"
                >
                  {editingLot ? "Charge aktualisieren" : "Charge erstellen"}
                </Button>
              </div>
              
              {!isQuantityValid() && !editingLot && (
                <div className="mt-2 p-3 bg-destructive/10 border border-destructive rounded-lg">
                  <p className="text-sm text-destructive font-medium">
                    ⚠️ Menge überschreitet verfügbare DDS-Kapazität
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Angefordert: {formData.quantity_kg} kg | Verfügbar: {selectedDDSRemaining} kg
                  </p>
                </div>
              )}
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="border rounded-lg">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Lot Number</TableHead>
              <TableHead>Product</TableHead>
              <TableHead>Supplier</TableHead>
              <TableHead>PO / WE</TableHead>
              <TableHead>C717 / Y129</TableHead>
              <TableHead>Geodata</TableHead>
              <TableHead>BC Batch</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {lots.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="text-center text-muted-foreground">
                  No lots found. Create your first lot to track batches.
                </TableCell>
              </TableRow>
            ) : (
              lots.map((lot) => (
                <TableRow key={lot.id}>
                  <TableCell className="font-medium">
                    <div>{lot.lot_number}</div>
                    {lot.delivery_number && (
                      <div className="text-xs text-muted-foreground">
                        Delivery: {lot.delivery_number}
                      </div>
                    )}
                    {lot.paper_grade && (
                      <Badge variant="outline" className="text-xs mt-1">
                        {lot.paper_grade.replace(/_/g, ' ')}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-sm">
                    <div>{getProductName(lot.product_id)}</div>
                    <div className="text-xs text-muted-foreground">
                      {lot.quantity_kg.toLocaleString()} kg
                    </div>
                  </TableCell>
                  <TableCell>
                    <div>{lot.supplier_name}</div>
                    <div className="text-xs text-muted-foreground">{lot.supplier_country}</div>
                  </TableCell>
                  <TableCell>
                    {lot.purchase_order_number && (
                      <div className="text-xs">
                        <span className="font-medium">PO:</span> {lot.purchase_order_number}
                      </div>
                    )}
                    {lot.goods_receipt_number && (
                      <div className="text-xs">
                        <span className="font-medium">WE:</span> {lot.goods_receipt_number}
                      </div>
                    )}
                    {lot.goods_receipt_date && (
                      <div className="text-xs text-muted-foreground">
                        {format(new Date(lot.goods_receipt_date), "dd.MM.yyyy")}
                      </div>
                    )}
                    {!lot.purchase_order_number && !lot.goods_receipt_number && (
                      <span className="text-xs text-muted-foreground">-</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col gap-1">
                      {lot.c717_reference ? (
                        <Badge variant="default" className="text-xs">
                          C717
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-xs">
                          No C717
                        </Badge>
                      )}
                      {lot.y129_declared && (
                        <Badge variant="secondary" className="text-xs">Y129</Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    {lot.geodata_document_path ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDownloadGeodata(lot.geodata_document_path!)}
                        className="h-7"
                      >
                        <FileText className="w-3 h-3 mr-1" />
                        {lot.geodata_document_type?.toUpperCase()}
                      </Button>
                    ) : (
                      <span className="text-xs text-muted-foreground">No document</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {lot.bc_external_batch_captured ? (
                      <Badge variant="default" className="text-xs">
                        <CheckCircle className="w-3 h-3 mr-1" />
                        Captured
                      </Badge>
                    ) : (
                      <Badge variant="secondary" className="text-xs">
                        Pending
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col gap-1">
                      <Badge variant={lot.status === "active" ? "default" : "secondary"} className="text-xs">
                        {lot.status}
                      </Badge>
                      {lot.customs_cleared && (
                        <Badge variant="outline" className="text-xs">Customs ✓</Badge>
                      )}
                      {lot.c717_submitted && (
                        <Badge variant="outline" className="text-xs">C717</Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => openEditDialog(lot)}
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
