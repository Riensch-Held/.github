import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Plus, Edit, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface Product {
  id: string;
  article_number: string;
  description: string;
  hs_code: string;
  cn_code: string;
  taric_code: string;
  national_code: string | null;
  product_category: string;
  paper_grade: string | null;
  external_batch_number: string | null;
  requires_external_batch: boolean;
  is_ex_position: boolean;
  requires_y129: boolean;
  is_active: boolean;
  document_text: string | null;
  certificate_text: string | null;
  eudr_compliance_note: string | null;
}

export default function EUDRProducts() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const { toast } = useToast();

  const [formData, setFormData] = useState({
    article_number: "",
    description: "",
    hs_code: "",
    cn_code: "",
    taric_code: "",
    national_code: "",
    product_category: "paper_roll",
    paper_grade: "",
    external_batch_number: "",
    requires_external_batch: false,
    is_ex_position: false,
    requires_y129: false,
    is_active: true,
    document_text: "",
    certificate_text: "",
    eudr_compliance_note: "Dieses Produkt erfüllt die Anforderungen der EU-Entwaldungsverordnung (EUDR 2023/1115)",
  });

  useEffect(() => {
    fetchProducts();
  }, []);

  const fetchProducts = async () => {
    try {
      const { data, error } = await supabase
        .from("eudr_products")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      setProducts(data || []);
    } catch (error) {
      console.error("Error fetching products:", error);
      toast({
        title: "Error",
        description: "Failed to load products",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate codes
    if (!/^\d{6}$/.test(formData.hs_code)) {
      toast({
        title: "Validation Error",
        description: "HS Code must be exactly 6 digits",
        variant: "destructive",
      });
      return;
    }

    if (!/^\d{8}$/.test(formData.cn_code)) {
      toast({
        title: "Validation Error",
        description: "CN Code must be exactly 8 digits",
        variant: "destructive",
      });
      return;
    }

    if (!/^\d{10}$/.test(formData.taric_code)) {
      toast({
        title: "Validation Error",
        description: "TARIC Code must be exactly 10 digits",
        variant: "destructive",
      });
      return;
    }

    // Validate code hierarchy: CN should start with HS, TARIC should start with CN
    if (!formData.cn_code.startsWith(formData.hs_code)) {
      toast({
        title: "Validation Error",
        description: "CN Code must start with the HS Code (first 6 digits)",
        variant: "destructive",
      });
      return;
    }

    if (!formData.taric_code.startsWith(formData.cn_code)) {
      toast({
        title: "Validation Error",
        description: "TARIC Code must start with the CN Code (first 8 digits)",
        variant: "destructive",
      });
      return;
    }

    if (formData.national_code && !/^\d$/.test(formData.national_code)) {
      toast({
        title: "Validation Error",
        description: "National Code must be a single digit (0-9)",
        variant: "destructive",
      });
      return;
    }

    try {
      if (editingProduct) {
        const { error } = await supabase
          .from("eudr_products")
          .update(formData)
          .eq("id", editingProduct.id);

        if (error) throw error;
        toast({ title: "Erfolg", description: "Produkt erfolgreich aktualisiert" });
      } else {
        const { error } = await supabase
          .from("eudr_products")
          .insert([formData]);

        if (error) throw error;
        toast({ title: "Erfolg", description: "Produkt erfolgreich erstellt" });
      }

      setDialogOpen(false);
      resetForm();
      fetchProducts();
    } catch (error: any) {
      console.error("Error saving product:", error);
      toast({
        title: "Fehler",
        description: error.message || "Produkt konnte nicht gespeichert werden",
        variant: "destructive",
      });
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this product?")) return;

    try {
      const { error } = await supabase
        .from("eudr_products")
        .delete()
        .eq("id", id);

      if (error) throw error;
      toast({ title: "Success", description: "Product deleted successfully" });
      fetchProducts();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to delete product",
        variant: "destructive",
      });
    }
  };

  const resetForm = () => {
    setFormData({
      article_number: "",
      description: "",
      hs_code: "",
      cn_code: "",
      taric_code: "",
      national_code: "",
      product_category: "paper_roll",
      paper_grade: "",
      external_batch_number: "",
      requires_external_batch: false,
      is_ex_position: false,
      requires_y129: false,
      is_active: true,
      document_text: "",
      certificate_text: "",
      eudr_compliance_note: "Dieses Produkt erfüllt die Anforderungen der EU-Entwaldungsverordnung (EUDR 2023/1115)",
    });
    setEditingProduct(null);
  };

  const openEditDialog = (product: Product) => {
    setEditingProduct(product);
    setFormData({
      article_number: product.article_number,
      description: product.description,
      hs_code: product.hs_code,
      cn_code: product.cn_code,
      taric_code: product.taric_code,
      national_code: product.national_code || "",
      product_category: product.product_category,
      paper_grade: product.paper_grade || "",
      external_batch_number: product.external_batch_number || "",
      requires_external_batch: product.requires_external_batch,
      is_ex_position: product.is_ex_position,
      requires_y129: product.requires_y129,
      is_active: product.is_active,
      document_text: product.document_text || "",
      certificate_text: product.certificate_text || "",
      eudr_compliance_note: product.eudr_compliance_note || "Dieses Produkt erfüllt die Anforderungen der EU-Entwaldungsverordnung (EUDR 2023/1115)",
    });
    setDialogOpen(true);
  };

  if (loading) {
    return <div>Loading products...</div>;
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-muted-foreground">
          {products.length} product(s) registered
        </p>
        <Dialog open={dialogOpen} onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) resetForm();
        }}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="w-4 h-4 mr-2" />
              Add Product
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {editingProduct ? "Edit Product" : "Add New Product"}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <Label htmlFor="article_number">Article Number *</Label>
                  <Input
                    id="article_number"
                    value={formData.article_number}
                    onChange={(e) => setFormData({ ...formData, article_number: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="product_category">Category *</Label>
                  <Select
                    value={formData.product_category}
                    onValueChange={(value) => setFormData({ ...formData, product_category: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="paper_roll">Papierrolle</SelectItem>
                      <SelectItem value="filter">Filter</SelectItem>
                      <SelectItem value="wood_product">Holzprodukt</SelectItem>
                      <SelectItem value="other">Sonstiges</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="paper_grade">Paper Grade</Label>
                  <Select
                    value={formData.paper_grade}
                    onValueChange={(value) => setFormData({ ...formData, paper_grade: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select grade" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="flavourless_white">Flavourless White</SelectItem>
                      <SelectItem value="flavourless_brown">Flavourless Brown</SelectItem>
                      <SelectItem value="naturfine_white">Naturfine White</SelectItem>
                      <SelectItem value="naturfine_brown">Naturfine Brown</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label htmlFor="description">Description *</Label>
                <Input
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="hs_code">HS Code (6 Ziffern) *</Label>
                  <Input
                    id="hs_code"
                    value={formData.hs_code}
                    onChange={(e) => setFormData({ ...formData, hs_code: e.target.value.replace(/\D/g, '') })}
                    placeholder="123456"
                    maxLength={6}
                    pattern="\d{6}"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="cn_code">CN Code (8 Ziffern, beginnt mit HS) *</Label>
                  <Input
                    id="cn_code"
                    value={formData.cn_code}
                    onChange={(e) => setFormData({ ...formData, cn_code: e.target.value.replace(/\D/g, '') })}
                    placeholder="12345678"
                    maxLength={8}
                    pattern="\d{8}"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="taric_code">TARIC Code (10 Ziffern, beginnt mit CN) *</Label>
                  <Input
                    id="taric_code"
                    value={formData.taric_code}
                    onChange={(e) => setFormData({ ...formData, taric_code: e.target.value.replace(/\D/g, '') })}
                    placeholder="1234567890"
                    maxLength={10}
                    pattern="\d{10}"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="national_code">National Code (11. Ziffer, optional)</Label>
                  <Input
                    id="national_code"
                    value={formData.national_code}
                    onChange={(e) => setFormData({ ...formData, national_code: e.target.value.replace(/\D/g, '') })}
                    placeholder="0"
                    maxLength={1}
                    pattern="\d?"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="external_batch_number">External Batch Number (BC Text Module)</Label>
                <Input
                  id="external_batch_number"
                  value={formData.external_batch_number}
                  onChange={(e) => setFormData({ ...formData, external_batch_number: e.target.value })}
                  placeholder="EUDR reference for BC integration"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Enter via text module on article card in Business Central
                </p>
              </div>

              <div className="space-y-3 border-t pt-4">
                <h3 className="text-sm font-semibold">Dokumententexte für Belege</h3>
                
                <div>
                  <Label htmlFor="eudr_compliance_note">EUDR Konformitätshinweis</Label>
                  <Textarea
                    id="eudr_compliance_note"
                    value={formData.eudr_compliance_note}
                    onChange={(e) => setFormData({ ...formData, eudr_compliance_note: e.target.value })}
                    placeholder="Standard EUDR Konformitätshinweis für alle Belege"
                    rows={2}
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Erscheint auf Rechnungen, Lieferscheinen und DESADV
                  </p>
                </div>

                <div>
                  <Label htmlFor="document_text">Belegtext (Rechnung/Lieferschein)</Label>
                  <Textarea
                    id="document_text"
                    value={formData.document_text}
                    onChange={(e) => setFormData({ ...formData, document_text: e.target.value })}
                    placeholder="z.B.: Dieses Produkt enthält Zellulose aus nachhaltig bewirtschafteten Wäldern"
                    rows={2}
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Text für kommerzielle Dokumente (optional)
                  </p>
                </div>

                <div>
                  <Label htmlFor="certificate_text">Zertifikatstext</Label>
                  <Textarea
                    id="certificate_text"
                    value={formData.certificate_text}
                    onChange={(e) => setFormData({ ...formData, certificate_text: e.target.value })}
                    placeholder="Text für Spezifikationen und Zertifikate"
                    rows={2}
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    Zusätzliche Informationen für technische Dokumente
                  </p>
                </div>
              </div>

              <div className="flex gap-6">
                <div className="flex items-center space-x-2">
                  <Switch
                    id="requires_external_batch"
                    checked={formData.requires_external_batch}
                    onCheckedChange={(checked) => setFormData({ ...formData, requires_external_batch: checked })}
                  />
                  <Label htmlFor="requires_external_batch">Requires External Batch (BC)</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <Switch
                    id="is_ex_position"
                    checked={formData.is_ex_position}
                    onCheckedChange={(checked) => setFormData({ ...formData, is_ex_position: checked })}
                  />
                  <Label htmlFor="is_ex_position">Ex-Position (non-EUDR items)</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <Switch
                    id="requires_y129"
                    checked={formData.requires_y129}
                    onCheckedChange={(checked) => setFormData({ ...formData, requires_y129: checked })}
                  />
                  <Label htmlFor="requires_y129">Requires Y129 Declaration</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <Switch
                    id="is_active"
                    checked={formData.is_active}
                    onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
                  />
                  <Label htmlFor="is_active">Active</Label>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit">
                  {editingProduct ? "Update" : "Create"} Product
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
              <TableHead>Article #</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>HS/CN/TARIC</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Flags</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {products.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-muted-foreground">
                  No products found. Add your first product to get started.
                </TableCell>
              </TableRow>
            ) : (
              products.map((product) => (
                <TableRow key={product.id}>
                  <TableCell className="font-medium">{product.article_number}</TableCell>
                  <TableCell>{product.description}</TableCell>
                  <TableCell className="text-xs">
                    <div>HS: {product.hs_code}</div>
                    <div>CN: {product.cn_code}</div>
                    <div>TARIC: {product.taric_code}</div>
                  </TableCell>
                  <TableCell>{product.product_category}</TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      {product.is_ex_position && <Badge variant="outline">Ex</Badge>}
                      {product.requires_y129 && <Badge variant="outline">Y129</Badge>}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={product.is_active ? "default" : "secondary"}>
                      {product.is_active ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => openEditDialog(product)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(product.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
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
