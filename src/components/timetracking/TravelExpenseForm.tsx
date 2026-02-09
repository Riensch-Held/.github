import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon, Upload, Camera, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

export default function TravelExpenseForm() {
  const { toast } = useToast();
  const [businessTrips, setBusinessTrips] = useState<any[]>([]);
  const [selectedTrip, setSelectedTrip] = useState("");
  const [expenseDate, setExpenseDate] = useState<Date>();
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [travelPurpose, setTravelPurpose] = useState("");
  const [travelDestination, setTravelDestination] = useState("");
  const [category, setCategory] = useState("");
  const [amount, setAmount] = useState("");
  const [mealAllowance, setMealAllowance] = useState("");
  const [incidentalCosts, setIncidentalCosts] = useState("");
  const [vendor, setVendor] = useState("");
  const [description, setDescription] = useState("");
  const [costCenter, setCostCenter] = useState("");
  const [employeeName, setEmployeeName] = useState("");
  const [personnelNumber, setPersonnelNumber] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string>("");
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [scanning, setScanning] = useState(false);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchBusinessTrips();
    fetchUserProfile();
  }, []);

  const fetchUserProfile = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profile, error } = await supabase
        .from("profiles")
        .select("full_name, personnel_number, department")
        .eq("id", user.id)
        .single();

      if (error) throw error;
      
      if (profile) {
        setEmployeeName(profile.full_name);
        setPersonnelNumber(profile.personnel_number || "");
        setCostCenter(profile.department || "");
      }
    } catch (error: any) {
      console.error("Error fetching user profile:", error);
    }
  };

  const fetchBusinessTrips = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from("business_trips")
        .select("*")
        .eq("user_id", user.id)
        .order("start_date", { ascending: false });

      if (error) throw error;
      setBusinessTrips(data || []);
    } catch (error: any) {
      console.error("Error fetching business trips:", error);
    }
  };

  const handleReceiptUpload = async (file: File) => {
    setUploading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const fileExt = file.name.split('.').pop();
      const fileName = `${user.id}/${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("receipts")
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      const { data: signedUrlData, error: signedUrlError } = await supabase.storage
        .from("receipts")
        .createSignedUrl(fileName, 86400); // 24 hours

      if (signedUrlError) throw signedUrlError;

      setReceiptPreview(signedUrlData.signedUrl);
      
      toast({
        title: "Erfolg",
        description: "Beleg wurde hochgeladen",
      });

      return fileName;
    } catch (error: any) {
      toast({
        title: "Fehler",
        description: error.message,
        variant: "destructive",
      });
      return null;
    } finally {
      setUploading(false);
    }
  };

  const scanReceiptWithAI = async (file: File) => {
    setScanning(true);
    try {
      // Konvertiere Bild zu Base64
      const reader = new FileReader();
      const base64Promise = new Promise<string>((resolve) => {
        reader.onloadend = () => resolve(reader.result as string);
        reader.readAsDataURL(file);
      });
      const imageBase64 = await base64Promise;

      // Rufe die OCR Edge Function auf
      const { data, error } = await supabase.functions.invoke("scan-receipt", {
        body: { imageBase64 },
      });

      if (error) throw error;

      if (data?.success && data?.data) {
        const { vendor: scannedVendor, amount: scannedAmount, date: scannedDate, category: scannedCategory } = data.data;
        
        // Fülle Formular mit gescannten Daten
        if (scannedVendor) setVendor(scannedVendor);
        if (scannedAmount) setAmount(scannedAmount.toString());
        if (scannedDate) setExpenseDate(new Date(scannedDate));
        if (scannedCategory) setCategory(scannedCategory);

        toast({
          title: "Erfolg",
          description: "Beleg wurde automatisch ausgelesen",
        });
      }
    } catch (error: any) {
      console.error("Fehler beim Scannen:", error);
      toast({
        title: "Hinweis",
        description: "Automatisches Auslesen fehlgeschlagen. Bitte Daten manuell eingeben.",
        variant: "destructive",
      });
    } finally {
      setScanning(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setReceiptFile(file);
      const preview = URL.createObjectURL(file);
      setReceiptPreview(preview);
      await handleReceiptUpload(file);
      
      // Starte automatische OCR-Analyse
      if (file.type.startsWith("image/")) {
        await scanReceiptWithAI(file);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      let receiptPath = null;
      if (receiptFile) {
        receiptPath = await handleReceiptUpload(receiptFile);
      }

      // Berechne Gesamtsumme und steuerpflichtigen Arbeitslohn
      const totalAmount = parseFloat(amount) + parseFloat(mealAllowance || "0") + parseFloat(incidentalCosts || "0");
      const taxDeductibleAmount = parseFloat(mealAllowance || "0"); // Verpflegungspauschale ist steuerpflichtig

      const { error } = await supabase.from("travel_expenses").insert({
        user_id: user.id,
        business_trip_id: selectedTrip && selectedTrip !== "none" ? selectedTrip : null,
        expense_date: format(expenseDate!, "yyyy-MM-dd"),
        start_time: startTime || null,
        end_time: endTime || null,
        travel_purpose: travelPurpose || null,
        travel_destination: travelDestination || null,
        category,
        amount: totalAmount,
        meal_allowance: parseFloat(mealAllowance || "0"),
        incidental_costs: parseFloat(incidentalCosts || "0"),
        tax_deductible_amount: taxDeductibleAmount,
        vendor,
        description,
        receipt_storage_path: receiptPath,
        scanned_at: receiptFile ? new Date().toISOString() : null,
        employee_name: employeeName,
        personnel_number: personnelNumber,
        cost_center: costCenter,
      });

      if (error) throw error;

      toast({
        title: "Erfolg",
        description: "Reisekosten wurden eingereicht",
      });

      setSelectedTrip("");
      setExpenseDate(undefined);
      setStartTime("");
      setEndTime("");
      setTravelPurpose("");
      setTravelDestination("");
      setCategory("");
      setAmount("");
      setMealAllowance("");
      setIncidentalCosts("");
      setVendor("");
      setDescription("");
      setReceiptFile(null);
      setReceiptPreview("");
    } catch (error: any) {
      toast({
        title: "Fehler",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Reisekosten-Abrechnung</CardTitle>
        <CardDescription>Excel-kompatible Reisekostenabrechnung</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-3 gap-4 p-4 bg-muted/50 rounded-lg">
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Name</Label>
              <p className="font-medium">{employeeName}</p>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">PA-Nr.</Label>
              <p className="font-medium">{personnelNumber || "-"}</p>
            </div>
            <div className="space-y-1">
              <Label htmlFor="costCenter" className="text-xs text-muted-foreground">KST (Kostenstelle)</Label>
              <Input
                id="costCenter"
                value={costCenter}
                onChange={(e) => setCostCenter(e.target.value)}
                placeholder="z.B. 450"
                className="h-8"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Dienstreise (optional)</Label>
            <Select value={selectedTrip} onValueChange={setSelectedTrip}>
              <SelectTrigger>
                <SelectValue placeholder="Dienstreise auswählen" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Keine Dienstreise</SelectItem>
                {businessTrips.map((trip) => (
                  <SelectItem key={trip.id} value={trip.id}>
                    {trip.destination} ({format(new Date(trip.start_date), "dd.MM.yyyy")})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Datum</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn(
                    "w-full justify-start text-left font-normal",
                    !expenseDate && "text-muted-foreground"
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {expenseDate ? format(expenseDate, "dd.MM.yyyy") : "Datum wählen"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0">
                <Calendar
                  mode="single"
                  selected={expenseDate}
                  onSelect={setExpenseDate}
                  initialFocus
                  className="pointer-events-auto"
                />
              </PopoverContent>
            </Popover>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="startTime">Beginn (Uhrzeit)</Label>
              <Input
                id="startTime"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="endTime">Ende (Uhrzeit)</Label>
              <Input
                id="endTime"
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="travelPurpose">Reiseanlass</Label>
            <Input
              id="travelPurpose"
              value={travelPurpose}
              onChange={(e) => setTravelPurpose(e.target.value)}
              placeholder="z.B. Fa Recy Tech"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="travelDestination">Reiseziel / Übernachtungsort</Label>
            <Input
              id="travelDestination"
              value={travelDestination}
              onChange={(e) => setTravelDestination(e.target.value)}
              placeholder="z.B. Ahrensbök -> Lohmar"
            />
          </div>

          <div className="space-y-2">
            <Label>Kategorie</Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger>
                <SelectValue placeholder="Kategorie wählen" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="transport">Transport</SelectItem>
                <SelectItem value="accommodation">Unterkunft</SelectItem>
                <SelectItem value="meals">Verpflegung</SelectItem>
                <SelectItem value="other">Sonstiges</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="amount">Betrag (€)</Label>
              <Input
                id="amount"
                type="number"
                step="0.01"
                min="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="mealAllowance">Verpflegungspauschale (€)</Label>
              <Input
                id="mealAllowance"
                type="number"
                step="0.01"
                min="0"
                value={mealAllowance}
                onChange={(e) => setMealAllowance(e.target.value)}
                placeholder="0.00"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="incidentalCosts">Nebenkosten (€)</Label>
              <Input
                id="incidentalCosts"
                type="number"
                step="0.01"
                min="0"
                value={incidentalCosts}
                onChange={(e) => setIncidentalCosts(e.target.value)}
                placeholder="0.00"
              />
            </div>
          </div>

          <div className="p-3 bg-muted rounded-lg">
            <div className="text-sm font-medium">Gesamtsumme: {
              (parseFloat(amount || "0") + parseFloat(mealAllowance || "0") + parseFloat(incidentalCosts || "0")).toFixed(2)
            } €</div>
            <div className="text-xs text-muted-foreground mt-1">
              Steuerpfl. Arbeitslohn: {parseFloat(mealAllowance || "0").toFixed(2)} €
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="vendor">Händler/Lieferant</Label>
            <Input
              id="vendor"
              value={vendor}
              onChange={(e) => setVendor(e.target.value)}
              placeholder="Name des Händlers"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Beschreibung</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
            />
          </div>

          <div className="space-y-2">
            <Label>Beleg scannen</Label>
            <div className="grid grid-cols-2 gap-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => cameraInputRef.current?.click()}
                disabled={uploading || scanning}
                className="w-full"
              >
                {scanning ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Wird analysiert...
                  </>
                ) : (
                  <>
                    <Camera className="h-4 w-4 mr-2" />
                    Foto aufnehmen
                  </>
                )}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => document.getElementById('receipt-upload')?.click()}
                disabled={uploading || scanning}
                className="w-full"
              >
                {uploading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Wird hochgeladen...
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4 mr-2" />
                    Datei wählen
                  </>
                )}
              </Button>
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileChange}
                className="hidden"
              />
              <input
                id="receipt-upload"
                type="file"
                accept="image/*,application/pdf"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
            {receiptPreview && (
              <div className="mt-2 p-4 border rounded-lg">
                <p className="text-sm text-muted-foreground">Beleg hochgeladen ✓</p>
                {scanning && (
                  <p className="text-sm text-primary animate-pulse">Daten werden automatisch ausgefüllt...</p>
                )}
              </div>
            )}
          </div>

          <Button
            type="submit"
            className="w-full"
            disabled={!expenseDate || !category || !amount || submitting}
          >
            {submitting ? "Wird eingereicht..." : "Reisekosten einreichen"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
