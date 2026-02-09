import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { FileText, Database, ArrowRight, CheckCircle, AlertTriangle } from "lucide-react";

export default function EUDRDocumentation() {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>EUDR Compliance Documentation</CardTitle>
          <CardDescription>
            Complete guide for Business Central field mapping, EDI integration, and TRACES workflows
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="bc-mapping" className="w-full">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="bc-mapping">
                <Database className="w-4 h-4 mr-2" />
                BC Field Mapping
              </TabsTrigger>
              <TabsTrigger value="edi-customs">
                <FileText className="w-4 h-4 mr-2" />
                EDI & Customs
              </TabsTrigger>
              <TabsTrigger value="traces-workflow">
                <ArrowRight className="w-4 h-4 mr-2" />
                TRACES Workflow
              </TabsTrigger>
            </TabsList>

            <TabsContent value="bc-mapping" className="space-y-6 mt-6">
              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>Implementation Guide</AlertTitle>
                <AlertDescription>
                  Custom fields required in Business Central for EUDR compliance tracking
                </AlertDescription>
              </Alert>

              <Alert>
                <CheckCircle className="h-4 w-4" />
                <AlertTitle>Architecture decision: BC only</AlertTitle>
                <AlertDescription>
                  <ul className="list-disc pl-5 space-y-1">
                    <li>BC will <strong>not</strong> be connected to TRACES or Osapiens; no external datapool is used.</li>
                    <li>DDS references and EUDR data are maintained directly in BC and printed on all outbound documents (supplier POs, customer invoices, shipping orders, delivery notes, DESADV/EDI).</li>
                    <li>Focus on capturing and distributing the DDS reference per lot so it is available on every BC-generated document.</li>
                  </ul>
                </AlertDescription>
              </Alert>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Article Master Data</CardTitle>
                  <CardDescription>Required fields per article/SKU</CardDescription>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Field Name</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Format</TableHead>
                        <TableHead>Required</TableHead>
                        <TableHead>Description</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      <TableRow>
                        <TableCell className="font-medium">HS_Code</TableCell>
                        <TableCell><Badge variant="outline">Text[6]</Badge></TableCell>
                        <TableCell>123456</TableCell>
                        <TableCell><CheckCircle className="h-4 w-4 text-green-500" /></TableCell>
                        <TableCell>6-digit Harmonized System code</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-medium">CN_Code</TableCell>
                        <TableCell><Badge variant="outline">Text[8]</Badge></TableCell>
                        <TableCell>12345678</TableCell>
                        <TableCell><CheckCircle className="h-4 w-4 text-green-500" /></TableCell>
                        <TableCell>8-digit Combined Nomenclature code</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-medium">TARIC_Code</TableCell>
                        <TableCell><Badge variant="outline">Text[10]</Badge></TableCell>
                        <TableCell>1234567890</TableCell>
                        <TableCell><CheckCircle className="h-4 w-4 text-green-500" /></TableCell>
                        <TableCell>10-digit TARIC code for customs</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-medium">National_Code_Pos11</TableCell>
                        <TableCell><Badge variant="outline">Text[1]</Badge></TableCell>
                        <TableCell>0-9</TableCell>
                        <TableCell>Optional</TableCell>
                        <TableCell>11th digit national extension</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-medium">Product_Category_EUDR</TableCell>
                        <TableCell><Badge variant="outline">Option</Badge></TableCell>
                        <TableCell>Paper_Roll | Filter | Wood</TableCell>
                        <TableCell><CheckCircle className="h-4 w-4 text-green-500" /></TableCell>
                        <TableCell>EUDR product category</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-medium">Is_Ex_Position</TableCell>
                        <TableCell><Badge variant="outline">Boolean</Badge></TableCell>
                        <TableCell>Yes/No</TableCell>
                        <TableCell><CheckCircle className="h-4 w-4 text-green-500" /></TableCell>
                        <TableCell>Contains non-EUDR items</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-medium">Requires_Y129</TableCell>
                        <TableCell><Badge variant="outline">Boolean</Badge></TableCell>
                        <TableCell>Yes/No</TableCell>
                        <TableCell><CheckCircle className="h-4 w-4 text-green-500" /></TableCell>
                        <TableCell>Y129 declaration required</TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Lot/Batch Information (Critical for EUDR)</CardTitle>
                  <CardDescription>Custom fields at lot/charge level</CardDescription>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Field Name</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Format/Length</TableHead>
                        <TableHead>Required</TableHead>
                        <TableHead>Description</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      <TableRow>
                        <TableCell className="font-medium">DDS_Reference_C717</TableCell>
                        <TableCell><Badge variant="outline">Text[50]</Badge></TableCell>
                        <TableCell>DDS-XXXX-XXXX</TableCell>
                        <TableCell><CheckCircle className="h-4 w-4 text-green-500" /></TableCell>
                        <TableCell>TRACES DDS reference number (C717)</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-medium">Verification_Number</TableCell>
                        <TableCell><Badge variant="outline">Text[50]</Badge></TableCell>
                        <TableCell>VRF-XXXX-XXXX</TableCell>
                        <TableCell>Optional</TableCell>
                        <TableCell>TRACES verification number</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-medium">Risk_Class</TableCell>
                        <TableCell><Badge variant="outline">Option</Badge></TableCell>
                        <TableCell>Low | Standard | Enhanced</TableCell>
                        <TableCell><CheckCircle className="h-4 w-4 text-green-500" /></TableCell>
                        <TableCell>EUDR risk classification</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-medium">Species</TableCell>
                        <TableCell><Badge variant="outline">Text[100]</Badge></TableCell>
                        <TableCell>Scientific name</TableCell>
                        <TableCell><CheckCircle className="h-4 w-4 text-green-500" /></TableCell>
                        <TableCell>Wood species (e.g., Eucalyptus grandis)</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-medium">Harvest_Country</TableCell>
                        <TableCell><Badge variant="outline">Code[2]</Badge></TableCell>
                        <TableCell>ISO 3166-1 alpha-2</TableCell>
                        <TableCell><CheckCircle className="h-4 w-4 text-green-500" /></TableCell>
                        <TableCell>Country of harvest (e.g., BR, FI)</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-medium">First_Processing_Date</TableCell>
                        <TableCell><Badge variant="outline">Date</Badge></TableCell>
                        <TableCell>YYYY-MM-DD</TableCell>
                        <TableCell><CheckCircle className="h-4 w-4 text-green-500" /></TableCell>
                        <TableCell>Date of first processing</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-medium">Geodata_DMS_Link</TableCell>
                        <TableCell><Badge variant="outline">Text[250]</Badge></TableCell>
                        <TableCell>URL or file path</TableCell>
                        <TableCell><CheckCircle className="h-4 w-4 text-green-500" /></TableCell>
                        <TableCell>Link to geodata files (GeoJSON/XML)</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-medium">Document_Hash_SHA256</TableCell>
                        <TableCell><Badge variant="outline">Text[64]</Badge></TableCell>
                        <TableCell>Hex string</TableCell>
                        <TableCell>Optional</TableCell>
                        <TableCell>SHA-256 hash for document integrity</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-medium">FSC_Certificate_Number</TableCell>
                        <TableCell><Badge variant="outline">Text[50]</Badge></TableCell>
                        <TableCell>FSC-CXXXXXX</TableCell>
                        <TableCell>Optional</TableCell>
                        <TableCell>FSC certificate number</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-medium">FSC_Certificate_Expiry</TableCell>
                        <TableCell><Badge variant="outline">Date</Badge></TableCell>
                        <TableCell>YYYY-MM-DD</TableCell>
                        <TableCell>Optional</TableCell>
                        <TableCell>FSC certificate expiry date</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-medium">TARIC_Per_Lot</TableCell>
                        <TableCell><Badge variant="outline">Text[11]</Badge></TableCell>
                        <TableCell>12345678900</TableCell>
                        <TableCell><CheckCircle className="h-4 w-4 text-green-500" /></TableCell>
                        <TableCell>Full TARIC including 11th digit</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-medium">DDS_Quantity_Allocated_KG</TableCell>
                        <TableCell><Badge variant="outline">Decimal</Badge></TableCell>
                        <TableCell>0.00</TableCell>
                        <TableCell><CheckCircle className="h-4 w-4 text-green-500" /></TableCell>
                        <TableCell>Quantity (kg) allocated from DDS</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-medium">DDS_In_Excess_Tracking</TableCell>
                        <TableCell><Badge variant="outline">Boolean</Badge></TableCell>
                        <TableCell>Yes/No</TableCell>
                        <TableCell><CheckCircle className="h-4 w-4 text-green-500" /></TableCell>
                        <TableCell>Multi-shipment DDS reuse enabled</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-medium">Y129_Flag</TableCell>
                        <TableCell><Badge variant="outline">Boolean</Badge></TableCell>
                        <TableCell>Yes/No</TableCell>
                        <TableCell>Optional</TableCell>
                        <TableCell>Y129 declaration submitted</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-medium">Customs_Cleared</TableCell>
                        <TableCell><Badge variant="outline">Boolean</Badge></TableCell>
                        <TableCell>Yes/No</TableCell>
                        <TableCell><CheckCircle className="h-4 w-4 text-green-500" /></TableCell>
                        <TableCell>Customs clearance status</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-medium">Customs_Clearance_Date</TableCell>
                        <TableCell><Badge variant="outline">DateTime</Badge></TableCell>
                        <TableCell>YYYY-MM-DD HH:MM:SS</TableCell>
                        <TableCell>Optional</TableCell>
                        <TableCell>Date/time of customs clearance</TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Purchase & Sales Line Extensions</CardTitle>
                  <CardDescription>Fields to add to purchase/sales document lines</CardDescription>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Field Name</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Usage</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      <TableRow>
                        <TableCell className="font-medium">C717_Reference</TableCell>
                        <TableCell><Badge variant="outline">Text[50]</Badge></TableCell>
                        <TableCell>Pass DDS reference from lot to sales/export line</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-medium">Y129_Declaration</TableCell>
                        <TableCell><Badge variant="outline">Boolean</Badge></TableCell>
                        <TableCell>Indicate Y129 requirement on line level</TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-medium">EUDR_Compliant</TableCell>
                        <TableCell><Badge variant="outline">Boolean</Badge></TableCell>
                        <TableCell>Line-level EUDR compliance flag</TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="edi-customs" className="space-y-6 mt-6">
              <Alert>
                <FileText className="h-4 w-4" />
                <AlertTitle>EDI & Customs Integration</AlertTitle>
                <AlertDescription>
                  EDIFACT/UBL mapping and customs declaration pass-through for C717 and Y129
                </AlertDescription>
              </Alert>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">ATLAS Import: DDS-Referenz in Feld 44</CardTitle>
                  <CardDescription>Pflichteingabe der DDS-Referenznummer in der Zollanmeldung</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-sm text-muted-foreground">
                    Für alle EUDR-relevanten Warencodes muss die DDS-Referenznummer in ATLAS hinterlegt werden. Nutzung über
                    Feld 44 „Zusätzliche Angaben/Belege" mit dem EUDR-Dokumentencode (voraussichtlich C690).
                  </p>
                  <div className="bg-muted p-4 rounded-lg font-mono text-sm">
                    <div className="font-semibold mb-1">Feld 44 Eintrag</div>
                    <div>C690 — DDS Reference No. EU-EUDR-2025-00012345</div>
                  </div>
                  <ul className="list-disc pl-5 text-sm text-muted-foreground space-y-1">
                    <li>Dokumentenartencode: C690 (oder finaler EUDR-spezifischer Code, sobald veröffentlicht).</li>
                    <li>Referenznummer: automatisch vom EU-System generiert nach Hinterlegung der Sorgfaltserklärung.</li>
                    <li>Gilt als Muss-Angabe bei der elektronischen Zollanmeldung für EUDR-Waren.</li>
                  </ul>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Empfohlene Platzierung der DDS-Nummer</CardTitle>
                  <CardDescription>Transparenz für Zollprüfung und Sendungszuordnung</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  <p className="text-sm text-muted-foreground">
                    Obwohl rechtlich nicht überall zwingend, soll die DDS-Referenz in BC auf sämtlichen relevanten Belegen
                    ausgegeben werden, um die Verknüpfung zwischen Zollanmeldung und physischer Sendung sicherzustellen.
                  </p>
                  <ul className="list-disc pl-5 text-sm text-muted-foreground space-y-1">
                    <li>Handelsrechnung (Invoice) – Kopf/Fußzeile: „EUDR DDS Reference No.: EU-EUDR-2025-00012345”.</li>
                    <li>Packliste / Lieferschein und Versandauftrag.</li>
                    <li>Frachtpapiere (Bill of Lading, Airway Bill) sowie DESADV/EDI-Nachrichten.</li>
                    <li>Einkaufsaufträge an Lieferanten, um die Rückmeldung der DDS-Nummer abzusichern.</li>
                  </ul>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Interne Dokumentation & Nachweisführung</CardTitle>
                  <CardDescription>DDS-Referenz mit allen Compliance-Unterlagen verknüpfen</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  <p className="text-sm text-muted-foreground">
                    Alle relevanten Unterlagen müssen für mindestens fünf Jahre rückwirkend nachvollziehbar mit der DDS-Referenz
                    verbunden sein.
                  </p>
                  <ul className="list-disc pl-5 text-sm text-muted-foreground space-y-1">
                    <li>Sorgfaltserklärung (PDF/XML aus dem EU-System) und verknüpfte Geodaten.</li>
                    <li>Wareneingangsbelege, Ursprungsnachweise und Lieferantenerklärungen.</li>
                    <li>Auditberichte, Zertifikate und DDS-Mengenverbrauch ("in excess") pro Charge.</li>
                  </ul>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">EDIFACT DESADV Mapping (Delivery Note)</CardTitle>
                  <CardDescription>Advance shipping notification with EUDR data</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="bg-muted p-4 rounded-lg font-mono text-sm">
                    <div className="mb-2 font-bold">UNH+1+DESADV:D:96A:UN'</div>
                    <div>BGM+351+DN12345+9'</div>
                    <div>DTM+137:20250113:102'</div>
                    <div className="text-orange-600 font-semibold">// Line item with EUDR data</div>
                    <div>LIN+1++ARTICLE123:SA'</div>
                    <div>PIA+5+4801000000:HS' <span className="text-blue-600">// HS Code (6 digits)</span></div>
                    <div>PIA+5+48010000:CN' <span className="text-blue-600">// CN Code (8 digits)</span></div>
                    <div>PIA+5+4801000000:TARIC' <span className="text-blue-600">// TARIC Code (10 digits)</span></div>
                    <div>QTY+12:1000:KGM' <span className="text-blue-600">// Quantity in kg</span></div>
                    <div className="text-green-600 font-semibold">// EUDR-specific segments (custom)</div>
                    <div>RFF+DDS:DDS-2025-00123' <span className="text-blue-600">// C717 DDS Reference</span></div>
                    <div>RFF+LOT:LOT-ABC-001' <span className="text-blue-600">// Lot/Batch number</span></div>
                    <div>MEA+AAE+FSC:FSC-C123456' <span className="text-blue-600">// FSC Certificate</span></div>
                    <div>FTX+AAI+++Y129:NOT_AFFECTED' <span className="text-blue-600">// Y129 flag if ex-position</span></div>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    <strong>Key segments:</strong> RFF (Reference) for DDS/C717, MEA (Measurements) for certificates,
                    FTX (Free text) for Y129 declarations. Map from BC Lot fields.
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">CUSDEC - Customs Declaration (C717 & Y129)</CardTitle>
                  <CardDescription>Electronic customs submission with EUDR codes</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="bg-muted p-4 rounded-lg font-mono text-sm">
                    <div className="mb-2 font-bold">UNH+1+CUSDEC:D:96B:UN'</div>
                    <div>BGM+ZZZ+IMP2025-001+9'</div>
                    <div>DTM+137:20250113:102'</div>
                    <div className="text-orange-600 font-semibold">// Customs line with TARIC + C717</div>
                    <div>LIN+1++ARTICLE123:SA'</div>
                    <div>PIA+5+4801000000:TARIC' <span className="text-blue-600">// Full 10-digit TARIC code</span></div>
                    <div>QTY+12:1000:KGM'</div>
                    <div className="text-green-600 font-semibold">// Document codes for EUDR</div>
                    <div>DOC+C717+DDS-2025-00123' <span className="text-blue-600">// C717: DDS reference number</span></div>
                    <div>DOC+Y129+NOT_AFFECTED' <span className="text-blue-600">// Y129: if ex-position not affected</span></div>
                    <div>LOC+11+BR::5' <span className="text-blue-600">// Country of origin/harvest</span></div>
                  </div>
                  <Alert>
                    <AlertDescription>
                      <strong>Critical:</strong> C717 MUST be present for all EUDR-relevant goods. Y129 only for
                      ex-positions where the specific shipment does NOT contain EUDR goods. Customs will validate
                      C717 against TRACES database.
                    </AlertDescription>
                  </Alert>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">UBL Invoice Mapping (Optional)</CardTitle>
                  <CardDescription>XML-based invoicing with EUDR extensions</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="bg-muted p-4 rounded-lg font-mono text-sm overflow-x-auto">
                    <div>&lt;Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"&gt;</div>
                    <div className="ml-4">&lt;InvoiceLine&gt;</div>
                    <div className="ml-8">&lt;ID&gt;1&lt;/ID&gt;</div>
                    <div className="ml-8">&lt;Item&gt;</div>
                    <div className="ml-12">&lt;CommodityClassification&gt;</div>
                    <div className="ml-16">&lt;ItemClassificationCode listID="HS"&gt;480100&lt;/ItemClassificationCode&gt;</div>
                    <div className="ml-16">&lt;ItemClassificationCode listID="TARIC"&gt;4801000000&lt;/ItemClassificationCode&gt;</div>
                    <div className="ml-12">&lt;/CommodityClassification&gt;</div>
                    <div className="ml-12 text-green-600">// EUDR extension (custom namespace)</div>
                    <div className="ml-12">&lt;AdditionalItemProperty&gt;</div>
                    <div className="ml-16">&lt;Name&gt;EUDR_DDS_Reference&lt;/Name&gt;</div>
                    <div className="ml-16">&lt;Value&gt;DDS-2025-00123&lt;/Value&gt;</div>
                    <div className="ml-12">&lt;/AdditionalItemProperty&gt;</div>
                    <div className="ml-12">&lt;AdditionalItemProperty&gt;</div>
                    <div className="ml-16">&lt;Name&gt;Y129_Declaration&lt;/Name&gt;</div>
                    <div className="ml-16">&lt;Value&gt;NOT_AFFECTED&lt;/Value&gt;</div>
                    <div className="ml-12">&lt;/AdditionalItemProperty&gt;</div>
                    <div className="ml-8">&lt;/Item&gt;</div>
                    <div className="ml-4">&lt;/InvoiceLine&gt;</div>
                    <div>&lt;/Invoice&gt;</div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">BC to Customs Service Provider Integration</CardTitle>
                  <CardDescription>Automated data flow from BC to customs declaration</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex items-start gap-3">
                      <div className="bg-primary text-primary-foreground rounded-full w-8 h-8 flex items-center justify-center flex-shrink-0 font-bold">1</div>
                      <div>
                        <h4 className="font-semibold">BC Export Document Created</h4>
                        <p className="text-sm text-muted-foreground">
                          Sales order/shipment with lot tracking → Pulls C717, Y129, TARIC from lot
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <div className="bg-primary text-primary-foreground rounded-full w-8 h-8 flex items-center justify-center flex-shrink-0 font-bold">2</div>
                      <div>
                        <h4 className="font-semibold">Generate CUSDEC/XML Message</h4>
                        <p className="text-sm text-muted-foreground">
                          BC extension generates EDIFACT CUSDEC or XML with DOC+C717 and DOC+Y129 segments
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <div className="bg-primary text-primary-foreground rounded-full w-8 h-8 flex items-center justify-center flex-shrink-0 font-bold">3</div>
                      <div>
                        <h4 className="font-semibold">Send to Customs Broker/AES System</h4>
                        <p className="text-sm text-muted-foreground">
                          Automated transmission via EDI gateway or API to customs service provider
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <div className="bg-primary text-primary-foreground rounded-full w-8 h-8 flex items-center justify-center flex-shrink-0 font-bold">4</div>
                      <div>
                        <h4 className="font-semibold">Customs Validates C717 with TRACES</h4>
                        <p className="text-sm text-muted-foreground">
                          Customs authority cross-checks DDS reference in TRACES database
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <div className="bg-primary text-primary-foreground rounded-full w-8 h-8 flex items-center justify-center flex-shrink-0 font-bold">5</div>
                      <div>
                        <h4 className="font-semibold">Clearance Confirmation → Update BC</h4>
                        <p className="text-sm text-muted-foreground">
                          Receive customs clearance status → Mark "Customs_Cleared" = Yes, log clearance date
                        </p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

          <TabsContent value="traces-workflow" className="space-y-6 mt-6">
            <Alert>
              <ArrowRight className="h-4 w-4" />
              <AlertTitle>Complete EUDR Workflow</AlertTitle>
              <AlertDescription>
                End-to-end process from supplier data to customs clearance
              </AlertDescription>
            </Alert>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">EUDR Compliance Workflow Steps</CardTitle>
                <CardDescription>
                  Follow these steps to ensure full EUDR compliance for timber products
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  <div className="flex items-start gap-4">
                    <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold">
                      1
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-lg mb-2">Collect Supplier Data</h3>
                      <ul className="text-sm text-muted-foreground space-y-1 list-disc pl-5">
                        <li>Species (scientific name, e.g., Eucalyptus grandis)</li>
                        <li>Country of harvest (ISO 3166-1 alpha-2 code)</li>
                        <li>Geodata (polygon if &gt;4 ha, otherwise coordinate point)</li>
                        <li>FSC certificate (number and expiry date) - if applicable</li>
                        <li>First processing date</li>
                        <li>Risk classification (Low, Standard, Enhanced)</li>
                      </ul>
                    </div>
                  </div>

                  <div className="flex items-start gap-4">
                    <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold">
                      2
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-lg mb-2">Submit DDS in TRACES</h3>
                      <ul className="text-sm text-muted-foreground space-y-1 list-disc pl-5">
                        <li>Create Due Diligence Statement in TRACES-NT</li>
                        <li>Upload geodata (GeoJSON or XML polygon/point)</li>
                        <li>Receive DDS reference number</li>
                        <li>Get C717 verification number from TRACES</li>
                        <li>TRACES bleibt eigenständig – die DDS-Referenz wird manuell in BC gepflegt (keine TRACES/Osapiens-Integration).</li>
                        <li>Note: DDS can cover multiple shipments (reusable)</li>
                      </ul>
                    </div>
                  </div>

                  <div className="flex items-start gap-4">
                    <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold">
                      3
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-lg mb-2">Create Lot in BC with EUDR Fields</h3>
                      <ul className="text-sm text-muted-foreground space-y-1 list-disc pl-5">
                        <li>Link lot to product (with HS/CN/TARIC codes)</li>
                        <li>Save C717 DDS reference in lot (DDS_Reference_C717 field)</li>
                        <li>Consume appropriate quantity from DDS</li>
                        <li>Stelle sicher, dass die DDS-Referenz automatisch auf Aufträge, Rechnungen, Versandaufträge, Lieferscheine und DESADV gedruckt wird.</li>
                        <li>Capture external batch number if required</li>
                        <li>Link geodata document to lot</li>
                      </ul>
                    </div>
                  </div>

                  <div className="flex items-start gap-4">
                    <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold">
                      4
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-lg mb-2">Pass C717 to Customs Declaration</h3>
                      <ul className="text-sm text-muted-foreground space-y-1 list-disc pl-5">
                        <li>Export C717 reference from lot to customs documents</li>
                        <li>Include in EDI message (CUSCAR/CUSDEC) or manual entry</li>
                        <li>Reference appears in customs field 44 with document code C690 (DDS reference), matching ATLAS requirements</li>
                        <li>TARIC code must match product classification (11 digits)</li>
                      </ul>
                    </div>
                  </div>

                  <div className="flex items-start gap-4">
                    <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold">
                      5
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-lg mb-2">Y129 Declaration (if applicable)</h3>
                      <ul className="text-sm text-muted-foreground space-y-1 list-disc pl-5">
                        <li>Only for ex-position goods (mixed products)</li>
                        <li>Declare Y129 if product contains non-EUDR items</li>
                        <li>Flag must be set in product master and lot</li>
                        <li>Include in customs declaration alongside C717</li>
                      </ul>
                    </div>
                  </div>

                  <div className="flex items-start gap-4">
                    <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold">
                      6
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-lg mb-2">Confirm Customs Clearance</h3>
                      <ul className="text-sm text-muted-foreground space-y-1 list-disc pl-5">
                        <li>Receive customs clearance confirmation</li>
                        <li>Update BC lot fields (Customs_Cleared = Yes)</li>
                        <li>Record clearance date and time</li>
                        <li>Update status to reflect cleared goods</li>
                      </ul>
                    </div>
                  </div>

                  <div className="flex items-start gap-4">
                    <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold">
                      7
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-lg mb-2">Maintain Consumption Log</h3>
                      <ul className="text-sm text-muted-foreground space-y-1 list-disc pl-5">
                        <li>Track DDS consumption across multiple lots</li>
                        <li>Log each quantity allocation from DDS</li>
                        <li>Monitor remaining DDS balance</li>
                        <li>Audit trail for DDS reuse validation</li>
                        <li>Ensure DDS quantity is never exceeded</li>
                      </ul>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  </div>
  );
}
