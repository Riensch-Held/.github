import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Image, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { SHOPIFY_STORE_PERMANENT_DOMAIN, SHOPIFY_STOREFRONT_TOKEN, SHOPIFY_API_VERSION } from "@/lib/shopify";

interface SyncResult {
  articleNumber: string;
  productName: string;
  success: boolean;
  imageUrl?: string;
  error?: string;
}

export default function ShopifyImageSync() {
  const [syncing, setSyncing] = useState(false);
  const [results, setResults] = useState<SyncResult[]>([]);

  const syncImagesFromShopify = async () => {
    setSyncing(true);
    setResults([]);
    const toastId = toast.loading("Synchronisiere Produktbilder von Shopify...");

    try {
      // Fetch all products from Shopify with metafields for Herkunfts-ID
      const shopifyQuery = `
        query GetProductsWithMetafields($first: Int!) {
          products(first: $first) {
            edges {
              node {
                id
                title
                handle
                metafield(namespace: "custom", key: "herkunfts_id") {
                  value
                }
                images(first: 1) {
                  edges {
                    node {
                      url
                      altText
                    }
                  }
                }
              }
            }
          }
        }
      `;

      const shopifyUrl = `https://${SHOPIFY_STORE_PERMANENT_DOMAIN}/api/${SHOPIFY_API_VERSION}/graphql.json`;
      
      const response = await fetch(shopifyUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Shopify-Storefront-Access-Token': SHOPIFY_STOREFRONT_TOKEN
        },
        body: JSON.stringify({
          query: shopifyQuery,
          variables: { first: 250 }
        })
      });

      if (!response.ok) {
        throw new Error(`Shopify API Fehler: ${response.status}`);
      }

      const { data, errors } = await response.json();

      if (errors) {
        throw new Error(`Shopify GraphQL Fehler: ${errors.map((e: any) => e.message).join(', ')}`);
      }

      const shopifyProducts = data.products.edges;
      console.log(`${shopifyProducts.length} Shopify-Produkte gefunden`);

      // Fetch BC products from Supabase
      const { data: bcProducts, error: bcError } = await supabase
        .from('products')
        .select('id, article_number, name, image_url')
        .eq('is_active', true);

      if (bcError) throw bcError;

      if (!bcProducts || bcProducts.length === 0) {
        toast.warning("Keine BC-Produkte gefunden", { id: toastId });
        setSyncing(false);
        return;
      }

      console.log(`${bcProducts.length} BC-Produkte gefunden`);

      const syncResults: SyncResult[] = [];
      let updatedCount = 0;
      let skippedCount = 0;

      // Match Shopify products to BC products by Herkunfts-ID (metafield)
      for (const bcProduct of bcProducts) {
        // Try to find matching Shopify product
        const shopifyProduct = shopifyProducts.find((sp: any) => {
          const herkunftsId = sp.node.metafield?.value;
          // Match by Herkunfts-ID metafield or article number in title
          return herkunftsId === bcProduct.article_number || 
                 sp.node.title.includes(bcProduct.article_number);
        });

        if (!shopifyProduct) {
          syncResults.push({
            articleNumber: bcProduct.article_number,
            productName: bcProduct.name,
            success: false,
            error: 'Kein passendes Shopify-Produkt gefunden'
          });
          skippedCount++;
          continue;
        }

        const imageUrl = shopifyProduct.node.images?.edges?.[0]?.node?.url;

        if (!imageUrl) {
          syncResults.push({
            articleNumber: bcProduct.article_number,
            productName: bcProduct.name,
            success: false,
            error: 'Kein Bild in Shopify verfügbar'
          });
          skippedCount++;
          continue;
        }

        // Update BC product with Shopify image
        const { error: updateError } = await supabase
          .from('products')
          .update({ 
            image_url: imageUrl,
            updated_at: new Date().toISOString()
          })
          .eq('id', bcProduct.id);

        if (updateError) {
          syncResults.push({
            articleNumber: bcProduct.article_number,
            productName: bcProduct.name,
            success: false,
            error: updateError.message
          });
          skippedCount++;
        } else {
          syncResults.push({
            articleNumber: bcProduct.article_number,
            productName: bcProduct.name,
            success: true,
            imageUrl
          });
          updatedCount++;
        }
      }

      setResults(syncResults);

      if (updatedCount > 0) {
        toast.success(
          `✓ Bilder erfolgreich synchronisiert\n${updatedCount} aktualisiert, ${skippedCount} übersprungen`,
          { id: toastId, duration: 5000 }
        );
      } else {
        toast.warning(
          `⚠ Keine Bilder synchronisiert\n${skippedCount} Produkte übersprungen`,
          { id: toastId, duration: 5000 }
        );
      }

    } catch (error) {
      console.error('Shopify image sync error:', error);
      toast.error(
        `✗ Fehler bei der Bildsynchronisierung\n${error instanceof Error ? error.message : 'Unbekannter Fehler'}`,
        { id: toastId, duration: 5000 }
      );
    } finally {
      setSyncing(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Shopify Bildsynchronisierung</CardTitle>
            <CardDescription>
              Synchronisiert Produktbilder von Shopify zu BC-Produkten über Herkunfts-ID
            </CardDescription>
          </div>
          <Button
            onClick={syncImagesFromShopify}
            disabled={syncing}
            className="bg-[#0078d4] hover:bg-[#0078d4]/90"
          >
            {syncing ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Synchronisiere...
              </>
            ) : (
              <>
                <Image className="w-4 h-4 mr-2" />
                Bilder synchronisieren
              </>
            )}
          </Button>
        </div>
      </CardHeader>

      {results.length > 0 && (
        <CardContent>
          <div className="space-y-2 max-h-[400px] overflow-y-auto">
            <div className="text-sm font-medium mb-3">
              Synchronisierungsergebnisse ({results.length} Produkte):
            </div>
            {results.map((result, index) => (
              <div
                key={index}
                className="flex items-start gap-3 p-3 rounded-lg border bg-card text-card-foreground"
              >
                {result.success ? (
                  <CheckCircle2 className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-5 h-5 text-orange-500 flex-shrink-0 mt-0.5" />
                )}
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-sm">
                    {result.articleNumber} - {result.productName}
                  </div>
                  {result.success && result.imageUrl && (
                    <div className="text-xs text-muted-foreground mt-1 flex items-center gap-2">
                      <img 
                        src={result.imageUrl} 
                        alt={result.productName}
                        className="w-8 h-8 object-cover rounded border"
                      />
                      <span className="truncate">Bild aktualisiert</span>
                    </div>
                  )}
                  {!result.success && result.error && (
                    <div className="text-xs text-orange-500 mt-1">
                      {result.error}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      )}
    </Card>
  );
}
