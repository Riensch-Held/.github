import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ShoppingCart, Filter, Search, Coffee, Leaf, Loader2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { getShopifyProducts, ShopifyProduct } from "@/lib/shopify";
import { CartDrawer } from "@/components/CartDrawer";
import { useCartStore } from "@/stores/cartStore";
import filter1 from "@/assets/filter-1.jpg";
import filter2 from "@/assets/filter-2.jpg";
import filter3 from "@/assets/filter-3.jpg";
import filter4 from "@/assets/filter-4.jpg";

const productSeries: Product[] = [
  {
    id: "tea-brewing-basket-m",
    article_number: "63/421.00.00",
    name: "Brewing Basket Größe M",
    description: "Teefilter mit Deckel - perfekt für die Zubereitung von losem Tee",
    image_url: filter1,
    sizes: ["M"],
    category: "Tea Filters",
    type: "Brewing Basket",
    features: ["Edelstahl-Mikrosieb", "Mit Deckel", "Spülmaschinenfest"],
    usage: "Für lose Teeblätter",
    unit_price: null,
  },
  {
    id: "tea-brewing-basket-l",
    article_number: "63/422.00.00",
    name: "Brewing Basket Größe L",
    description: "Großer Teefilter für Teekannen und große Tassen",
    image_url: filter2,
    sizes: ["L"],
    category: "Tea Filters",
    type: "Brewing Basket",
    features: ["Extra groß", "Edelstahl-Mikrosieb", "Mit Deckel"],
    usage: "Für Teekannen",
    unit_price: null,
  },
  {
    id: "coffee-filter-size-4",
    article_number: "100/424.70.00",
    name: "Coffee Filter Größe 4",
    description: "Permanenter Kaffeefilter für den täglichen Gebrauch",
    image_url: filter3,
    sizes: ["4"],
    category: "Coffee Filters",
    type: "Permanent Filter",
    features: ["Wiederverwendbar", "Edelstahlgewebe", "Umweltfreundlich"],
    usage: "Für Filterkaffeemaschinen",
    unit_price: null,
  },
  {
    id: "tea-control",
    article_number: "63/420.65.00",
    name: "Tea Control",
    description: "Innovativer Teebereiter mit Zeit- und Temperaturkontrolle",
    image_url: filter4,
    sizes: ["M"],
    category: "Tea Filters",
    type: "Tea Control",
    features: ["Zeitkontrolle", "Temperaturanzeige", "Patentiert"],
    usage: "Für perfekten Teegenuss",
    unit_price: null,
  },
  {
    id: "cold-brew-coffee-maker",
    article_number: "63/410.00.00",
    name: "Cold Brew Coffee Maker",
    description: "Cold Brew Kaffeebereiter für kalten Kaffeegenuss",
    image_url: filter1,
    sizes: ["L"],
    category: "Coffee Filters",
    type: "Cold Brew",
    features: ["Für kalte Extraktion", "1L Fassungsvermögen", "Glaskaraffe"],
    usage: "Für Cold Brew Kaffee",
    unit_price: null,
  },
  {
    id: "tea-bag-l",
    article_number: "100/401.00.00",
    name: "Tea Bag Größe L",
    description: "Wiederverwendbare Teebeutel aus Naturmaterialien",
    image_url: filter2,
    sizes: ["L"],
    category: "Tea Filters",
    type: "Tea Bag",
    features: ["100% natürlich", "Wiederverwendbar", "Für lose Tees"],
    usage: "Für Teebeutel-Liebhaber",
    unit_price: null,
  },
  {
    id: "coffee-drip-bag",
    article_number: "100/411.00.00",
    name: "Coffee Drip Bag",
    description: "Tragbare Kaffeefilter für unterwegs",
    image_url: filter3,
    sizes: ["M"],
    category: "Coffee Filters",
    type: "Drip Bag",
    features: ["Portable", "Einzelportionen", "Umweltfreundlich"],
    usage: "Für Kaffee unterwegs",
    unit_price: null,
  },
  {
    id: "tea-stick",
    article_number: "63/430.00.00",
    name: "Tea Stick",
    description: "Eleganter Teestab für die Tasse",
    image_url: filter4,
    sizes: ["M"],
    category: "Tea Filters",
    type: "Tea Stick",
    features: ["Kompakt", "Elegant", "Edelstahl"],
    usage: "Für einzelne Tassen",
    unit_price: null,
  }
];

interface Product {
  id: string;
  article_number: string;
  name: string;
  description: string | null;
  image_url: string | null;
  category: string | null;
  type: string | null;
  features: string[];
  usage: string | null;
  sizes: string[];
  unit_price: number | null;
}

// Fallback images für Produkte ohne Bild
const fallbackImages = [filter1, filter2, filter3, filter4];

export default function Shop() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const addItem = useCartStore(state => state.addItem);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [bcProducts, setBcProducts] = useState<Product[]>([]);
  const [shopifyProducts, setShopifyProducts] = useState<ShopifyProduct[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAllProducts();
  }, []);

  const fetchAllProducts = async () => {
    try {
      setLoading(true);
      
      // Load BC products
      const { data: bcData, error: bcError } = await supabase
        .from('products')
        .select('*')
        .eq('is_active', true)
        .order('article_number', { ascending: true });

      if (bcError) throw bcError;

      const transformedBcProducts: Product[] = (bcData || []).map((p) => ({
        id: p.id,
        article_number: p.article_number,
        name: p.name,
        description: p.description,
        image_url: p.image_url,
        category: p.category || 'Uncategorized',
        type: p.type || 'Product',
        features: Array.isArray(p.features) ? (p.features as string[]) : [],
        usage: p.usage,
        sizes: Array.isArray(p.sizes) ? (p.sizes as string[]) : [],
        unit_price: p.unit_price,
      }));

      setBcProducts(transformedBcProducts);

      // Load Shopify products
      try {
        const shopifyData = await getShopifyProducts(50);
        setShopifyProducts(shopifyData);
      } catch (shopifyError) {
        console.error('Error fetching Shopify products:', shopifyError);
      }
    } catch (error) {
      console.error('Error fetching products:', error);
      toast({
        title: "Fehler beim Laden",
        description: "Produkte konnten nicht geladen werden.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAddToCart = (product: ShopifyProduct) => {
    const variant = product.node.variants.edges[0]?.node;
    if (!variant) {
      toast({
        title: "Fehler",
        description: "Keine Variante verfügbar",
        variant: "destructive",
      });
      return;
    }

    addItem({
      product,
      variantId: variant.id,
      variantTitle: variant.title,
      price: variant.price,
      quantity: 1,
      selectedOptions: variant.selectedOptions,
    });

    toast({
      title: "Zum Warenkorb hinzugefügt",
      description: `${product.node.title} wurde zu Ihrem Warenkorb hinzugefügt.`,
    });
  };

  // Combine categories from both sources
  const bcCategories = Array.from(new Set(bcProducts.map(p => p.category)));
  const shopifyCategories = Array.from(new Set(shopifyProducts.map(p => p.node.productType || 'Uncategorized')));
  const allCategories = Array.from(new Set([...bcCategories, ...shopifyCategories]));
  
  const filteredBcProducts = bcProducts
    .filter(product => {
      const matchesSearch = product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                           (product.description || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                           product.article_number.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory = !selectedCategory || product.category === selectedCategory;
      return matchesSearch && matchesCategory;
    })
    .sort((a, b) => a.article_number.localeCompare(b.article_number));

  const filteredShopifyProducts = shopifyProducts
    .filter(product => {
      const matchesSearch = product.node.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                           (product.node.description || '').toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory = !selectedCategory || (product.node.productType || 'Uncategorized') === selectedCategory;
      return matchesSearch && matchesCategory;
    });

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-primary/5 to-accent/10">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-background/95 backdrop-blur-md border-b border-border shadow-sm">
        <div className="container mx-auto px-8 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => navigate("/")}
                className="hover:bg-primary/10"
              >
                <ArrowLeft className="w-5 h-5" />
              </Button>
              <div>
                <h1 className="text-2xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
                  finum®
                </h1>
                <p className="text-xs text-muted-foreground uppercase tracking-wide">
                  For less waste, more taste
                </p>
              </div>
            </div>
            <Button variant="outline" size="icon" className="relative">
              <ShoppingCart className="w-5 h-5" />
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-accent text-white text-xs rounded-full flex items-center justify-center">
                0
              </span>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative bg-gradient-to-br from-primary/20 via-background to-accent/20 py-20 overflow-hidden">
        {/* Decorative Elements */}
        <div className="absolute top-10 right-10 w-64 h-64 bg-primary/10 rounded-full blur-3xl" />
        <div className="absolute bottom-10 left-10 w-80 h-80 bg-accent/10 rounded-full blur-3xl" />
        
        <div className="container mx-auto px-8 relative z-10">
          <div className="max-w-3xl mx-auto text-center">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-primary/10 rounded-full mb-6">
              <Coffee className="w-4 h-4 text-primary" />
              <span className="text-sm font-medium text-primary">Manufacturers est. 1845</span>
              <Leaf className="w-4 h-4 text-primary" />
            </div>
            
            <h2 className="text-5xl md:text-6xl font-bold mb-6 text-foreground leading-tight">
              Entdecken Sie unsere
              <span className="block bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
                Filtertechnologie
              </span>
            </h2>
            <p className="text-lg text-muted-foreground mb-8 max-w-2xl mx-auto">
              Hochwertige Filter und Zubereiter für Tee und Kaffee – nachhaltig, praktisch und geschmackvoll
            </p>
            
            {/* Search Bar */}
            <div className="relative max-w-xl mx-auto">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Artikel oder Artikelnummer suchen..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-12 h-14 text-lg border-2 focus:border-primary"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Category Filter */}
      <section className="sticky top-[88px] z-40 bg-background/98 backdrop-blur-md border-b border-border shadow-sm">
        <div className="container mx-auto px-8 py-4">
          <div className="flex items-center gap-2 overflow-x-auto">
            <Filter className="w-4 h-4 text-muted-foreground flex-shrink-0" />
            <Button
              variant={selectedCategory === null ? "default" : "ghost"}
              size="sm"
              onClick={() => setSelectedCategory(null)}
              className={selectedCategory === null ? "bg-primary hover:bg-primary/90" : ""}
            >
              Alle Produkte
            </Button>
            {allCategories.map(category => (
              <Button
                key={category}
                variant={selectedCategory === category ? "default" : "ghost"}
                size="sm"
                onClick={() => setSelectedCategory(category)}
                className={selectedCategory === category ? "bg-primary hover:bg-primary/90" : ""}
              >
                {category}
              </Button>
            ))}
          </div>
        </div>
      </section>

      {/* Products Grid */}
      <main className="container mx-auto px-8 py-16">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-12 h-12 animate-spin text-primary" />
            <span className="ml-4 text-lg text-muted-foreground">Produkte werden geladen...</span>
          </div>
        ) : (
          <>
            {/* BC Products Section */}
            {filteredBcProducts.length > 0 && (
              <div className="mb-12">
                <h2 className="text-2xl font-bold mb-6 text-foreground">Business Central Produkte</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                  {filteredBcProducts.map((product, index) => (
                    <Card 
                      key={product.id} 
                      className="group overflow-hidden hover:shadow-xl transition-all duration-500 border-2 hover:border-primary/50 bg-card/80 backdrop-blur-sm"
                    >
                      <div className="relative overflow-hidden aspect-square bg-gradient-to-br from-primary/5 to-accent/5">
                        <img
                          src={product.image_url || fallbackImages[index % fallbackImages.length]}
                          alt={product.name}
                          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                        />
                        <div className="absolute top-3 right-3 flex flex-col gap-2">
                          <Badge className="bg-primary/90 backdrop-blur-sm text-white border-0">
                            {product.type}
                          </Badge>
                          <Badge variant="outline" className="bg-background/90 backdrop-blur-sm">
                            {product.category}
                          </Badge>
                        </div>
                      </div>
                      <CardHeader className="space-y-3">
                        <div>
                          <div className="text-xs text-muted-foreground mb-1 font-mono">
                            Art.-Nr.: {product.article_number}
                          </div>
                          <CardTitle className="text-lg group-hover:text-primary transition-colors">
                            {product.name}
                          </CardTitle>
                        </div>
                        <CardDescription className="line-clamp-2">
                          {product.description || 'Keine Beschreibung verfügbar'}
                        </CardDescription>
                        {product.unit_price && (
                          <div className="text-sm font-semibold text-primary mt-2">
                            €{product.unit_price.toFixed(2)}
                          </div>
                        )}
                      </CardHeader>
                      <CardContent>
                        <Button 
                          className="w-full bg-primary hover:bg-accent transition-colors" 
                          variant="default"
                        >
                          Mehr erfahren
                        </Button>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            )}

            {/* Shopify Products Section */}
            {filteredShopifyProducts.length > 0 ? (
              <div>
                <h2 className="text-2xl font-bold mb-6 text-foreground">Shopify Produkte</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                  {filteredShopifyProducts.map((product) => (
                    <Card
                      key={product.node.id}
                      className="group overflow-hidden hover:shadow-xl transition-all duration-500 border-2 hover:border-primary/50 bg-card/80 backdrop-blur-sm"
                    >
                      <div className="relative overflow-hidden aspect-square bg-gradient-to-br from-primary/5 to-accent/5">
                        {product.node.images.edges[0]?.node ? (
                          <img
                            src={product.node.images.edges[0].node.url}
                            alt={product.node.title}
                            className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                            Kein Bild
                          </div>
                        )}
                      </div>
                      <CardHeader className="space-y-3">
                        <CardTitle className="text-lg group-hover:text-primary transition-colors">
                          {product.node.title}
                        </CardTitle>
                        <CardDescription className="line-clamp-2">
                          {product.node.description || 'Keine Beschreibung verfügbar'}
                        </CardDescription>
                        <div className="text-sm font-semibold text-primary mt-2">
                          {product.node.priceRange.minVariantPrice.currencyCode}{' '}
                          {parseFloat(product.node.priceRange.minVariantPrice.amount).toFixed(2)}
                        </div>
                      </CardHeader>
                      <CardContent>
                        <Button
                          className="w-full bg-primary hover:bg-accent transition-colors"
                          onClick={() => handleAddToCart(product)}
                        >
                          <ShoppingCart className="h-4 w-4 mr-2" />
                          In den Warenkorb
                        </Button>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            ) : shopifyProducts.length === 0 && filteredBcProducts.length === 0 && (
              <div className="text-center py-20 bg-secondary/10 rounded-lg">
                <ShoppingCart className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-xl text-muted-foreground mb-4">Noch keine Produkte vorhanden.</p>
                <p className="text-sm text-muted-foreground">
                  Erstellen Sie Shopify-Produkte im Chat, z.B.: "Erstelle ein Produkt namens 'Premium Filter' für 49,99 €"
                </p>
              </div>
            )}

            {filteredBcProducts.length === 0 && filteredShopifyProducts.length === 0 && (bcProducts.length > 0 || shopifyProducts.length > 0) && (
              <div className="text-center py-20">
                <div className="inline-block p-6 bg-muted/50 rounded-full mb-4">
                  <Search className="w-12 h-12 text-muted-foreground" />
                </div>
                <p className="text-xl text-muted-foreground">Keine Produkte gefunden.</p>
                <p className="text-sm text-muted-foreground mt-2">Versuchen Sie einen anderen Suchbegriff</p>
              </div>
            )}
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-gradient-to-br from-primary/10 via-background to-accent/10 border-t border-border mt-16">
        <div className="container mx-auto px-8 py-12">
          <div className="text-center">
            <div className="mb-4">
              <h3 className="text-2xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent mb-2">
                finum®
              </h3>
              <p className="text-sm text-muted-foreground uppercase tracking-wide">
                Manufacturers est. 1845
              </p>
            </div>
            <p className="text-sm text-muted-foreground mb-2">
              © 2024 Finum Filtertechnik. Alle Rechte vorbehalten.
            </p>
            <a 
              href="https://www.finum.eu/" 
              target="_blank" 
              rel="noopener noreferrer" 
              className="text-primary hover:text-accent transition-colors font-medium inline-flex items-center gap-2"
            >
              www.finum.eu
              <ArrowLeft className="w-4 h-4 rotate-180" />
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
