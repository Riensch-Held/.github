import { Building2, Phone, Mail, Globe, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useNavigate } from "react-router-dom";
import SimpleLogoDisplay from "@/components/SimpleLogoDisplay";
export default function CompanyInfo() {
  const navigate = useNavigate();
  return <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted/20">
      <header className="border-b bg-card/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <SimpleLogoDisplay />
          <Button onClick={() => navigate("/")} variant="outline">
            Zurück
          </Button>
        </div>
      </header>

      <main className="container mx-auto px-4 py-12 bg-neutral-200">
        <div className="max-w-6xl mx-auto space-y-8">
          {/* Hero Section */}
          <div className="text-center space-y-4 mb-12">
            <div className="flex justify-center mb-6">
              
            </div>
            <h1 className="text-4xl font-bold font-sans text-red-600 md:text-5xl">
              Riensch & Held GmbH & Co. KG
            </h1>
            <p className="text-xl font-sans font-normal text-slate-950">
              Filtertechnik für industrielle Anwendungen
            </p>
          </div>

          {/* Contact Information */}
          <Card className="border-primary/20">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="w-5 h-5 text-primary" />
                Kontaktinformationen
              </CardTitle>
            </CardHeader>
            <CardContent className="grid md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-primary mt-1 flex-shrink-0" />
                  <div>
                    <p className="font-medium">Adresse</p>
                    <p className="text-sm text-muted-foreground">Hans-Duncker-Str. 1</p>
                    <p className="text-sm text-muted-foreground">21035 Hamburg</p>
                    <p className="text-sm text-muted-foreground">Deutschland</p>
                  </div>
                </div>
              </div>
              
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <Phone className="w-5 h-5 text-primary flex-shrink-0" />
                  <div>
                    <p className="font-medium">Telefon</p>
                    <a href="tel:+494073424-0" className="text-sm text-primary hover:underline">
                      +49 40 73424 0
                    </a>
                    <p className="text-sm text-muted-foreground">Fax: +49 40 73424 160</p>
                  </div>
                </div>
                
                <div className="flex items-center gap-3">
                  <Mail className="w-5 h-5 text-primary flex-shrink-0" />
                  <div>
                    <p className="font-medium">E-Mail</p>
                    <a href="mailto:info@riensch.de" className="text-sm text-primary hover:underline">
                      info@riensch.de
                    </a>
                  </div>
                </div>
                
                <div className="flex items-center gap-3 bg-transparent">
                  <Globe className="w-5 h-5 text-primary flex-shrink-0" />
                  <div>
                    <p className="font-medium">Website</p>
                    <a href="https://www.riensch.de" target="_blank" rel="noopener noreferrer" className="text-sm text-primary hover:underline">
                      www.riensch.de
                    </a>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Company Portrait - German */}
          <Card>
            <CardHeader>
              <CardTitle>Firmenporträt</CardTitle>
              <CardDescription className="text-lg font-semibold text-red-600">
                Filtertechnik für industrielle Anwendungen
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-muted-foreground">
              <p className="font-medium text-foreground">
                Riensch und Held ist Ihr Ansprechpartner für innovative und kundenindividuelle Filtrationslösungen!
              </p>
              
              <p>
                An unserem Firmensitz in Hamburg entwickeln und produzieren wir Filter für industrielle Anwendungen, 
                Hausgeräte und Medizintechnik. Dabei decken wir die gängigen Filterklassen von ISO Coarse 
                (DIN EN ISO 16890) über EPA bis zu HEPA (DIN EN 1822) Filtern ab. Durch langjährige Partnerschaften 
                mit international führenden OEMs haben wir umfangreiche Erfahrung in vielen Anwendungen, wie z.B. 
                Filter für Absauganlagen, Entstaubung, Schutzbelüftung, Staubsauger- und Wohnraumfilter, Wasserfilter 
                auf Aktivkohlebasis sowie Respirationsfilter für medizinische und CPAP Anwendungen. Für die Filtration 
                von Gasen und Rauchen beinhaltet unser Sortiment Aktivkohlefilter, in Form von abgefüllten Granulaten 
                oder in kombinierter Form von Vliesen mit Kohlebeaufschlagung.
              </p>
              
              <p>
                Eine hohe Fertigungstiefe vom Spritzguss über das Stanzen, Ultraschallverschweißen oder Plissieren 
                von Filtermedien bis zum eigenen Prüflabor ermöglicht eine schnelle und zugleich professionelle 
                Entwicklung sowie Serienfertigung kundenindividueller Lösungen aus einer Hand.
              </p>
            </CardContent>
          </Card>

          {/* Company Portrait - English */}
          <Card>
            <CardHeader>
              <CardTitle>Company Portrait</CardTitle>
              <CardDescription className="text-lg font-semibold text-red-600">
                Filtration technology for industrial applications
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-muted-foreground">
              <p className="font-medium text-foreground">
                Riensch und Held is your supplier for innovative and customised filtration solutions!
              </p>
              
              <p>
                Based in Hamburg, Germany we develop and produce filters for industrial applications, household 
                appliances and medical technology. We cover the common filter classes from ISO Coarse (DIN EN ISO 16890) 
                to EPA and HEPA (DIN EN 1822) filters. Due to longstanding partnerships with international OEMs we 
                have extensive experience in many applications such as filters for extraction systems, dust separation, 
                protective ventilation, vacuum cleaners and domestic ventilation, water filters based on activated 
                carbon as well as respiratory filters for medical and CPAP applications. For the filtration of gases 
                and fumes we supply activated carbon filters, either with dosed granules or in combined nonwoven 
                fabrics with carbon loading.
              </p>
              
              <p>
                A large manufacturing range, from injection moulding to the stamping, ultrasonic welding or pleating 
                of filter media to our own test laboratory, enables fast and professional product development and 
                series production of customised solutions from a single source.
              </p>
            </CardContent>
          </Card>

          {/* Product Gallery */}
          <Card>
            <CardHeader>
              <CardTitle>Unsere Produkte</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid md:grid-cols-3 gap-4">
                <div className="aspect-video bg-muted rounded-lg overflow-hidden">
                  <img src="https://fs-journal.de/wp-content/uploads/2022/05/Filter5.jpg" alt="Filter Produkte" className="w-full h-full object-cover hover:scale-105 transition-transform duration-300" />
                </div>
                <div className="aspect-video bg-muted rounded-lg overflow-hidden">
                  <img src="https://fs-journal.de/wp-content/uploads/2022/05/Gruppe-Design-1.jpg" alt="Filter Design Gruppe 1" className="w-full h-full object-cover hover:scale-105 transition-transform duration-300" />
                </div>
                <div className="aspect-video bg-muted rounded-lg overflow-hidden">
                  <img src="https://fs-journal.de/wp-content/uploads/2022/05/Gruppe-Design-2a.jpg" alt="Filter Design Gruppe 2" className="w-full h-full object-cover hover:scale-105 transition-transform duration-300" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>;
}