import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { 
  FileCode, 
  Search, 
  Sparkles, 
  Loader2,
  Clock,
  FileText,
  ChevronRight,
  Code2
} from "lucide-react";

interface KeyFunction {
  name: string;
  description: string;
  params?: string[];
  returns?: string;
}

interface Dependency {
  name: string;
  type: string;
  purpose: string;
}

interface Documentation {
  id: string;
  file_path: string;
  file_type: string;
  documentation: string;
  summary: string | null;
  key_functions: unknown;
  dependencies: unknown;
  version: number;
  generated_at: string;
}

export function CodeDocumentationPanel() {
  const [documents, setDocuments] = useState<Documentation[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<Documentation | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [newFilePath, setNewFilePath] = useState("");
  const [newFileContent, setNewFileContent] = useState("");

  useEffect(() => {
    loadDocuments();
  }, []);

  const loadDocuments = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from("code_documentation")
        .select("*")
        .order("generated_at", { ascending: false });

      if (error) throw error;

      // Get latest version for each file
      const latestDocs = Object.values(
        (data || []).reduce((acc, doc) => {
          if (!acc[doc.file_path] || acc[doc.file_path].version < doc.version) {
            acc[doc.file_path] = doc;
          }
          return acc;
        }, {} as Record<string, Documentation>)
      );

      setDocuments(latestDocs);
    } catch (error) {
      console.error("Error loading documentation:", error);
      toast.error("Fehler beim Laden der Dokumentation");
    } finally {
      setLoading(false);
    }
  };

  const generateDocumentation = async () => {
    if (!newFilePath || !newFileContent) {
      toast.error("Dateipfad und -inhalt erforderlich");
      return;
    }

    try {
      setGenerating(true);
      const fileType = newFilePath.split(".").pop() || "ts";

      const { data, error } = await supabase.functions.invoke("generate-code-documentation", {
        body: {
          action: "generate",
          filePath: newFilePath,
          fileContent: newFileContent,
          fileType,
        },
      });

      if (error) throw error;

      toast.success("Dokumentation erfolgreich generiert");
      setNewFilePath("");
      setNewFileContent("");
      await loadDocuments();
      
      if (data.documentation) {
        setSelectedDoc(data.documentation);
      }
    } catch (error) {
      console.error("Generation error:", error);
      toast.error("Dokumentation konnte nicht generiert werden");
    } finally {
      setGenerating(false);
    }
  };

  const searchDocuments = async () => {
    if (!searchQuery.trim()) {
      await loadDocuments();
      return;
    }

    try {
      setLoading(true);
      const { data, error } = await supabase.functions.invoke("generate-code-documentation", {
        body: { action: "search", query: searchQuery },
      });

      if (error) throw error;
      setDocuments(data.results || []);
    } catch (error) {
      console.error("Search error:", error);
      toast.error("Suche fehlgeschlagen");
    } finally {
      setLoading(false);
    }
  };

  const filteredDocs = documents.filter(doc =>
    doc.file_path.toLowerCase().includes(searchQuery.toLowerCase()) ||
    doc.summary?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getFileTypeIcon = (type: string) => {
    switch (type) {
      case "tsx":
      case "ts":
        return <Code2 className="h-4 w-4 text-blue-500" />;
      case "sql":
        return <FileCode className="h-4 w-4 text-orange-500" />;
      default:
        return <FileText className="h-4 w-4 text-muted-foreground" />;
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      {/* Sidebar - Document List */}
      <div className="lg:col-span-1 space-y-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              AI Code-Dokumentation
            </CardTitle>
            <CardDescription>
              Automatisch generierte technische Dokumentation
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Input
                placeholder="Suchen..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && searchDocuments()}
              />
              <Button variant="outline" size="icon" onClick={searchDocuments}>
                <Search className="h-4 w-4" />
              </Button>
            </div>

            <ScrollArea className="h-[300px]">
              {loading ? (
                <div className="flex items-center justify-center h-full">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : filteredDocs.length === 0 ? (
                <div className="text-center text-muted-foreground py-8">
                  Keine Dokumentation vorhanden
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredDocs.map((doc) => (
                    <button
                      key={doc.id}
                      className={`w-full text-left p-3 rounded-lg border transition-colors ${
                        selectedDoc?.id === doc.id
                          ? "bg-primary/10 border-primary"
                          : "bg-card hover:bg-muted/50 border-border"
                      }`}
                      onClick={() => setSelectedDoc(doc)}
                    >
                      <div className="flex items-center gap-2">
                        {getFileTypeIcon(doc.file_type)}
                        <span className="font-mono text-sm truncate flex-1">
                          {doc.file_path.split("/").pop()}
                        </span>
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      </div>
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                        {doc.summary}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </ScrollArea>
          </CardContent>
        </Card>

        {/* Generate New Documentation */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Neue Dokumentation</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input
              placeholder="Dateipfad (z.B. src/App.tsx)"
              value={newFilePath}
              onChange={(e) => setNewFilePath(e.target.value)}
            />
            <Textarea
              placeholder="Code einfügen..."
              value={newFileContent}
              onChange={(e) => setNewFileContent(e.target.value)}
              className="min-h-[120px] font-mono text-sm"
            />
            <Button 
              className="w-full" 
              onClick={generateDocumentation}
              disabled={generating || !newFilePath || !newFileContent}
            >
              {generating ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Generiere...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 mr-2" />
                  Dokumentation generieren
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Main Content - Documentation View */}
      <div className="lg:col-span-2">
        {selectedDoc ? (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="font-mono">{selectedDoc.file_path}</CardTitle>
                  <CardDescription className="flex items-center gap-2 mt-1">
                    <Clock className="h-3 w-3" />
                    {new Date(selectedDoc.generated_at).toLocaleString("de-DE")}
                    <Badge variant="outline" className="ml-2">v{selectedDoc.version}</Badge>
                  </CardDescription>
                </div>
                <Badge>{selectedDoc.file_type.toUpperCase()}</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Summary */}
              <div className="p-4 bg-primary/5 rounded-lg border border-primary/20">
                <h3 className="font-semibold mb-2">Zusammenfassung</h3>
                <p className="text-sm text-muted-foreground">{selectedDoc.summary}</p>
              </div>

              {/* Key Functions */}
              {Array.isArray(selectedDoc.key_functions) && selectedDoc.key_functions.length > 0 && (
                <div>
                  <h3 className="font-semibold mb-3">Wichtige Funktionen</h3>
                  <div className="space-y-3">
                    {(selectedDoc.key_functions as KeyFunction[]).map((fn, i) => (
                      <div key={i} className="p-3 border rounded-lg">
                        <code className="text-sm font-semibold text-primary">{fn.name}</code>
                        <p className="text-sm text-muted-foreground mt-1">{fn.description}</p>
                        {fn.params && fn.params.length > 0 && (
                          <div className="mt-2 text-xs">
                            <span className="text-muted-foreground">Parameter: </span>
                            <code>{fn.params.join(", ")}</code>
                          </div>
                        )}
                        {fn.returns && (
                          <div className="text-xs">
                            <span className="text-muted-foreground">Rückgabe: </span>
                            <code>{fn.returns}</code>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Dependencies */}
              {Array.isArray(selectedDoc.dependencies) && selectedDoc.dependencies.length > 0 && (
                <div>
                  <h3 className="font-semibold mb-3">Abhängigkeiten</h3>
                  <div className="flex flex-wrap gap-2">
                    {(selectedDoc.dependencies as Dependency[]).map((dep, i) => (
                      <Badge 
                        key={i} 
                        variant={dep.type === "external" ? "default" : "secondary"}
                        className="font-mono"
                      >
                        {dep.name}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {/* Full Documentation */}
              <div>
                <h3 className="font-semibold mb-3">Vollständige Dokumentation</h3>
                <ScrollArea className="h-[400px] border rounded-lg p-4">
                  <div className="prose prose-sm dark:prose-invert max-w-none">
                    <pre className="whitespace-pre-wrap font-sans text-sm">
                      {selectedDoc.documentation}
                    </pre>
                  </div>
                </ScrollArea>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card className="h-full flex items-center justify-center min-h-[500px]">
            <div className="text-center text-muted-foreground">
              <FileCode className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>Wählen Sie eine Datei aus oder generieren Sie neue Dokumentation</p>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
