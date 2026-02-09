# 🔍 Integration Diagnostic Report: Shopify ↔ Supabase ↔ Business Central

**Erstellt:** 2025-11-11  
**Status:** Analyse abgeschlossen  
**Projekt:** Riensch & Held GmbH & Co. KG Integration

---

## ✅ BEREITS IMPLEMENTIERT

### 1. Edge Functions (Erfolgreich deployed)
- ✅ `bc-sync` - Synchronisiert BC Daten (products, inventory, orders, product-units, desadv)
- ✅ `sync-bc-document` - Lädt Dokumente zu BC hoch und aktualisiert bc_synced Status
- ✅ `sync-shopify-orders` - Holt Shopify Bestellungen → Supabase
- ✅ `process-shopify-orders-to-bc` - Verarbeitet Shopify Orders mit AI → BC
- ✅ `bc-ai-orchestrator` - Natural Language BC Abfragen mit Lovable AI
- ✅ `bc-ai-query` - OData Abfragen mit AI-Interpretation
- ✅ `bc-odata-proxy` - Sicherer OData API Proxy
- ✅ `import-bc-products` - Import BC Produkte → Shopify
- ✅ Scheduler Functions für automatische Synchronisation

### 2. Supabase Backend
- ✅ Vollständige Datenbank-Schema mit RLS Policies
- ✅ Tabellen: bc_connection_config, shopify_orders, products, product_units, bc_documents, etc.
- ✅ Storage Buckets: documents, eudr-certificates, receipts
- ✅ Authentifizierung und Autorisierung

### 3. UI/Frontend
- ✅ BC Dashboard mit Sync-Controls
- ✅ Document Management System
- ✅ AI Query Interface
- ✅ Shopify Integration Pages
- ✅ Monitoring Dashboards

---

## ❌ FEHLENDE KONFIGURATIONEN & PROBLEME

### 🔴 KRITISCH: Multi-Store Configuration

**Problem:** Nur ein Shopify Store konfiguriert
- ❌ Aktuell: `riensch-und-held-a23w8.myshopify.com` (Entwicklungs-/Test-Store)
- ❌ Fehlt: Finum Shop Europe (`finumb2b.eu`)
- ❌ Fehlt: Finum North America Corp (`finumb2b.com`)

**Benötigte Informationen:**
```
📋 FEHLENDE DATEN - BITTE BEREITSTELLEN:

1. FINUM SHOP EUROPE:
   - Shopify Permanent Domain: _________________.myshopify.com
   - Storefront Access Token: _________________________________
   - Admin API Access Token: __________________________________

2. FINUM NORTH AMERICA CORP:
   - Shopify Permanent Domain: _________________.myshopify.com
   - Storefront Access Token: _________________________________
   - Admin API Access Token: __________________________________

3. BUSINESS CENTRAL API:
   - API Base URL (z.B. https://api.businesscentral.dynamics.com/v2.0/...): ________
   - Company ID (GUID oder Name): _______________________________
   - Ist eine API-Seite für DocumentAttachments konfiguriert? Ja/Nein
   - BC OData Endpoints für Inventory verfügbar? Ja/Nein
```

---

### 🟡 MITTELSCHWER: Inventory Synchronisation

**Problem:** Bestandsänderungen werden nicht zwischen Systemen synchronisiert

**Aktuelle Implementierung:**
- ✅ BC → Supabase: Sync funktioniert (liest `item.inventory` Feld)
- ❌ BC ↔ Shopify: KEINE bidirektionale Sync
- ❌ Shopify → BC: Bestandsänderungen werden nicht übertragen
- ❌ Real-time Updates: Keine Webhooks für Inventory

**Was fehlt:**
1. Shopify Inventory Webhooks (`inventory_items/update`)
2. BC Inventory API Push (nicht nur Read)
3. Konflikt-Auflösung bei unterschiedlichen Beständen
4. Inventory Reconciliation Jobs

**Benötigte Informationen:**
```
📋 INVENTORY SYNC - ANFORDERUNGEN:

1. Welches System ist die "Source of Truth" für Bestände?
   [ ] Business Central (bevorzugt für ERP)
   [ ] Shopify (bevorzugt für E-Commerce)
   [ ] Hybrid (je nach Produkt)

2. Wie oft sollen Bestände synchronisiert werden?
   [ ] Real-time (Webhooks)
   [ ] Alle 15 Minuten
   [ ] Stündlich
   [ ] Täglich

3. Welche Produkte sollen synchronisiert werden?
   [ ] Alle Produkte
   [ ] Nur aktive Produkte mit Bestand > 0
   [ ] Nach Produkt-Tags/Kategorien filtern
```

---

### 🟡 MITTELSCHWER: Bestellungen nicht sichtbar in BC

**Problem:** Shopify Bestellungen erscheinen nicht in Business Central

**Aktuelle Diagnose:**
1. ✅ Shopify → Supabase Sync funktioniert (`sync-shopify-orders`)
2. ⚠️ Supabase → BC Transfer nutzt AI Agent (`process-shopify-orders-to-bc`)
3. ❌ Mögliche Fehlerquellen:
   - BC Sales Order API nicht korrekt konfiguriert
   - AI Agent generiert ungültiges Payload
   - Authentifizierung fehlgeschlagen
   - Fehlende Artikel-Nummern/SKUs in BC

**Debug-Schritte erforderlich:**
```sql
-- Prüfen Sie in Ihrer Supabase DB:
SELECT 
  order_number,
  bc_sync_status,
  bc_sync_error,
  bc_sync_attempts,
  last_bc_sync_attempt
FROM shopify_orders
WHERE bc_sync_status IN ('pending', 'failed')
ORDER BY order_date DESC
LIMIT 20;
```

**Benötigte Informationen:**
```
📋 ORDER SYNC - DEBUG INFO:

1. Haben Sie Beispiel-Bestellungen in shopify_orders Tabelle?
   Ja/Nein: ______

2. Wenn ja, was steht in bc_sync_error Spalte?
   Error Message: _________________________________________

3. Sind alle Produkt-SKUs in Shopify mit BC article_number verknüpft?
   Ja/Nein: ______

4. BC Sales Order API Endpoint verfügbar?
   URL: https://api.businesscentral.dynamics.com/.../salesOrders
   Funktioniert: Ja/Nein
```

---

### 🟡 MITTELSCHWER: RAG System für Accounting Reports

**Problem:** AI Agent nutzt kein RAG, nur direkte API Calls

**Fehlende Features:**
1. ❌ Dokumenten-Vektorisierung für BC Reports
2. ❌ Embedding-basierte Suche in BC Daten
3. ❌ Automatische Steuerberichts-Generierung
4. ❌ Historische Daten-Analyse

**Benötigte Informationen:**
```
📋 RAG SYSTEM - ANFORDERUNGEN:

1. Welche BC-Berichte sollen automatisch generiert werden?
   [ ] Umsatzsteuer-Voranmeldung (UStVA)
   [ ] Gewinn- und Verlustrechnung (GuV)
   [ ] Bilanz
   [ ] Kundenumsätze
   [ ] Lieferantenrechnungen
   [ ] Andere: _____________________

2. Welche Zeiträume?
   [ ] Monatlich
   [ ] Quartalsweise
   [ ] Jährlich

3. Sollen historische Daten analysiert werden?
   Ja/Nein: ______
   Wie viele Jahre zurück? ______
```

---

### 🟢 NIEDRIG: BC On-Premise Dokumenten-Sync

**Problem:** BC On-Premise Password fehlt für Dokumenten-Upload

**Betroffen:**
- Edge Function `sync-bc-document` nutzt `BC_ONPREM_PASSWORD` Secret
- Nur relevant wenn Sie BC On-Premise nutzen (nicht Cloud)

**Benötigte Informationen:**
```
📋 BC DEPLOYMENT:

Nutzen Sie Business Central:
[ ] Cloud (Microsoft-hosted)
[ ] On-Premise (eigener Server)

Falls On-Premise:
- Benötigt: BC_ONPREM_PASSWORD Secret
- BC OData Base URL: ___________________________
- DocumentAttachments API Page verfügbar? Ja/Nein
```

---

## 🔧 SOFORT-AKTIONEN (Heute umsetzbar)

### 1. Multi-Store Konfiguration implementieren

**Änderungen:**
- Neue Datenbank-Tabelle `shopify_stores` erstellen
- Store-spezifische Access Tokens verwalten
- Edge Functions erweitern für Multi-Store Support

**Benötige ich von Ihnen:**
- Shopify Admin API Tokens für beide Stores
- Store Permanent Domains
- Welche Produkte in welchem Store verkauft werden

---

### 2. Inventory Sync verbessern

**Änderungen:**
- BC Inventory Endpoint korrekt implementieren
- Shopify Inventory Update API nutzen
- Bidirektionale Sync Logic
- Konflikt-Auflösung

**Benötige ich von Ihnen:**
- Source of Truth System definieren
- Sync-Frequenz festlegen

---

### 3. Order Sync Debugging

**Änderungen:**
- Detailliertes Logging in `process-shopify-orders-to-bc`
- Error Handling verbessern
- AI Prompt für BC Sales Orders optimieren
- Retry-Logic für fehlgeschlagene Orders

**Benötige ich von Ihnen:**
- Zugriff auf BC Sales Order API (Test-Call)
- Beispiel BC Sales Order JSON Payload
- Artikel-Mapping zwischen Shopify SKU und BC Article Number

---

### 4. RAG System aufbauen

**Änderungen:**
- Vector Database für BC Dokumente (Supabase pgvector)
- Embedding-Generierung mit Lovable AI
- Retrieval Pipeline für Reports
- Automatische Report-Generierung

**Benötige ich von Ihnen:**
- Welche BC Reports relevant sind
- Zugriff auf BC Report APIs
- Steuerberater-Anforderungen

---

## 📊 NÄCHSTE SCHRITTE

### Priorisierung:

**Phase 1 (Diese Woche):**
1. Multi-Store Configuration aufsetzen
2. Inventory Sync testen und debuggen
3. Order Sync Fehler beheben

**Phase 2 (Nächste Woche):**
4. RAG System Grundgerüst
5. Automatische Berichte
6. Real-time Webhooks

**Phase 3 (Später):**
7. Advanced Analytics
8. Predictive Inventory
9. Automated Reconciliation

---

## 📝 AKTION: Bitte füllen Sie dieses Formular aus

```
=== SHOPIFY STORES ===

FINUM SHOP EUROPE:
- Domain: _______________.myshopify.com
- Admin Token: ___________________________
- Storefront Token: ______________________

FINUM NORTH AMERICA:
- Domain: _______________.myshopify.com
- Admin Token: ___________________________
- Storefront Token: ______________________

=== BUSINESS CENTRAL ===

- Deployment Type: [ ] Cloud [ ] On-Premise
- API Base URL: ___________________________
- Company ID/Name: ________________________
- DocumentAttachments API: [ ] Ja [ ] Nein
- Sales Order API funktioniert: [ ] Ja [ ] Nein

=== SYNCHRONISATION ===

- Inventory Source of Truth: [ ] BC [ ] Shopify [ ] Hybrid
- Sync Frequenz: [ ] Real-time [ ] 15min [ ] Stündlich
- Welche Reports benötigt: _________________

=== DEBUG INFO ===

BC Sync Fehler (falls vorhanden): __________
Order Sync Fehler (falls vorhanden): _______
```

---

## ✉️ Support

Bei Fragen oder Problemen:
1. Prüfen Sie Edge Function Logs in Lovable Cloud
2. Checken Sie Supabase Tabellen auf Fehler-Einträge
3. Teilen Sie mir Error Messages mit

**Status:** Warte auf Ihre Angaben zu fehlenden Konfigurationen
