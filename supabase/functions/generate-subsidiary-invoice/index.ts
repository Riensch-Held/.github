import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface ProductLine {
  articleNumber: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  trackingNumbers?: string[];
}

interface ShipmentInfo {
  trackingNumber: string;
  trackingUrl: string;
  carrier: string;
  status: string;
  createdAt: string;
  items: ParcelItem[];
}

interface ParcelItem {
  description: string;
  quantity: number;
  sku: string;
  product_id: string;
  value: string;
}

interface InvoiceRequest {
  subsidiaryCode: string;
  subsidiaryName: string;
  periodStart: string;
  periodEnd: string;
  useSendCloudData?: boolean;
  sendEmail?: boolean;
  recipientEmail?: string;
}

// Parse SKU to extract article number (same logic as article-unit-rag)
function parseShopifySKU(sku: string): { articleNumber: string; unitCode: string } | null {
  if (!sku) return null;
  
  const trimmed = sku.trim();
  
  // Format 1: "604207212 M" (9-digit article + space + unit)
  const simpleFormat = trimmed.match(/^(\d{9})\s+([A-Za-z]+)$/);
  if (simpleFormat) {
    return { articleNumber: simpleFormat[1], unitCode: mapUnitCode(simpleFormat[2].toUpperCase()) };
  }
  
  // Format 2: "63/421.60.00 S" or "60/420.57.20" (German format)
  const germanWithSuffix = trimmed.match(/^(\d{2})\/(\d{3})\.(\d{2})\.(\d{2})\s*([A-Za-z]+)?$/);
  if (germanWithSuffix) {
    const articleNumber = germanWithSuffix[1] + germanWithSuffix[2] + germanWithSuffix[3] + germanWithSuffix[4];
    return { articleNumber, unitCode: mapUnitCode(germanWithSuffix[5]?.toUpperCase() || 'M') };
  }
  
  // Format 3: "420.57.20" (dot format)
  const dotFormat = trimmed.match(/^(\d{3})\.(\d{2})\.(\d{2})$/);
  if (dotFormat) {
    return { articleNumber: dotFormat[1] + dotFormat[2] + dotFormat[3], unitCode: 'VKT M' };
  }
  
  // Format 4: Pure 9-digit number
  const pureNumber = trimmed.match(/^(\d{9})$/);
  if (pureNumber) {
    return { articleNumber: pureNumber[1], unitCode: 'VKT M' };
  }
  
  return null;
}

function mapUnitCode(shortcut: string): string {
  const map: Record<string, string> = {
    'L': 'VKT L', 'M': 'VKT M', 'S': 'VKT S',
    'STK': 'VKT M', 'ST': 'VKT M', 'STUECK': 'VKT M',
  };
  return map[shortcut] || 'VKT M';
}

// Convert article number to dot format (e.g., "604207212" -> "420.72.12")
function formatArticleNumber(articleNum: string): string {
  if (!articleNum || articleNum.length !== 9) return articleNum;
  // Extract the meaningful parts: positions 2-4 (3 digits), 5-6 (2 digits), 7-8 (2 digits)
  return `${articleNum.slice(2, 5)}.${articleNum.slice(5, 7)}.${articleNum.slice(7, 9)}`;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    
    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Invalid token' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: roleData } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .eq('role', 'admin')
      .maybeSingle();

    if (!roleData) {
      return new Response(JSON.stringify({ error: 'Admin access required' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body: InvoiceRequest = await req.json();
    const { subsidiaryCode, subsidiaryName, periodStart, periodEnd, useSendCloudData = true, sendEmail, recipientEmail } = body;

    // Validate date range
    const startDate = new Date(periodStart);
    const endDate = new Date(periodEnd);
    const today = new Date();
    const ninetyDaysAgo = new Date(today.getTime() - 90 * 24 * 60 * 60 * 1000);

    if (startDate < ninetyDaysAgo) {
      return new Response(JSON.stringify({ error: 'Start date must be within the last 90 days' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (endDate < startDate) {
      return new Response(JSON.stringify({ error: 'End date must be after start date' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    console.log(`Generating invoice for ${subsidiaryName} from ${periodStart} to ${periodEnd}`);

    // Fetch pricing catalog
    const { data: pricingCatalog } = await supabase
      .from('product_pricing_catalog')
      .select('article_number, product_name, unit_price, category')
      .eq('is_active', true);

    const priceMap = new Map<string, { name: string; price: number }>();
    pricingCatalog?.forEach(p => {
      priceMap.set(p.article_number, { name: p.product_name, price: p.unit_price });
    });

    let shipments: ShipmentInfo[] = [];
    let productAggregation = new Map<string, ProductLine>();
    let totalShipments = 0;

    if (useSendCloudData) {
      // Fetch SendCloud shipments for the period
      const { data: sendcloudData, error: sendcloudError } = await supabase
        .from('sendcloud_shipments')
        .select('*')
        .gte('shipment_date', periodStart)
        .lte('shipment_date', periodEnd + 'T23:59:59')
        .order('shipment_date', { ascending: false });

      if (sendcloudError) {
        console.error('Error fetching SendCloud data:', sendcloudError);
      } else if (sendcloudData && sendcloudData.length > 0) {
        totalShipments = sendcloudData.length;
        console.log(`Found ${totalShipments} SendCloud shipments for the period`);

        // Process each shipment
        for (const shipment of sendcloudData) {
          const trackingNumber = shipment.tracking_number || '';
          const parcelItems = shipment.parcel_items as ParcelItem[] || [];

          shipments.push({
            trackingNumber,
            trackingUrl: shipment.tracking_url || '',
            carrier: shipment.carrier || '',
            status: shipment.status || '',
            createdAt: shipment.created_at,
            items: parcelItems,
          });

          // Aggregate products from parcel_items
          for (const item of parcelItems) {
            const parsed = parseShopifySKU(item.sku || '');
            // Use raw 9-digit article number for price lookup
            const rawArticleNumber = parsed ? parsed.articleNumber : null;
            // Use formatted article number for display
            const displayArticleNumber = rawArticleNumber ? formatArticleNumber(rawArticleNumber) : item.sku;
            const quantity = item.quantity || 1;

            // Price lookup with raw 9-digit number
            const priceInfo = rawArticleNumber ? priceMap.get(rawArticleNumber) : null;
            const unitPrice = priceInfo?.price || parseFloat(item.value) || 0;
            const productName = priceInfo?.name || item.description || 'Unbekannt';

            // Use raw article number as key for aggregation (consistent matching)
            const aggregationKey = rawArticleNumber || item.sku || 'unknown';

            if (productAggregation.has(aggregationKey)) {
              const existing = productAggregation.get(aggregationKey)!;
              existing.quantity += quantity;
              existing.totalPrice = existing.quantity * existing.unitPrice;
              if (trackingNumber && !existing.trackingNumbers?.includes(trackingNumber)) {
                existing.trackingNumbers = [...(existing.trackingNumbers || []), trackingNumber];
              }
            } else {
              productAggregation.set(aggregationKey, {
                articleNumber: displayArticleNumber, // Formatted for display
                productName,
                quantity,
                unitPrice,
                totalPrice: quantity * unitPrice,
                trackingNumbers: trackingNumber ? [trackingNumber] : [],
              });
            }
          }
        }
      }
    }

    // Fallback: Also get Shopify orders for reference
    const { data: orders, error: ordersError } = await supabase
      .from('shopify_orders')
      .select('*')
      .gte('order_date', periodStart)
      .lte('order_date', periodEnd)
      .order('order_date', { ascending: false });

    if (ordersError) {
      console.error('Error fetching orders:', ordersError);
    }

    const totalOrders = orders?.length || 0;

    // If no SendCloud data, fall back to Shopify line_items
    if (productAggregation.size === 0 && orders && orders.length > 0) {
      console.log('No SendCloud data, falling back to Shopify line_items');
      for (const order of orders) {
        const lineItems = Array.isArray(order.line_items) ? order.line_items : [];
        for (const item of lineItems) {
          const sku = item.sku || item.variant_sku || '';
          const parsed = parseShopifySKU(sku);
          // Use raw 9-digit article number for price lookup
          const rawArticleNumber = parsed ? parsed.articleNumber : null;
          // Use formatted article number for display
          const displayArticleNumber = rawArticleNumber ? formatArticleNumber(rawArticleNumber) : sku;
          const quantity = parseInt(item.quantity) || 1;

          // Price lookup with raw 9-digit number
          const priceInfo = rawArticleNumber ? priceMap.get(rawArticleNumber) : null;
          const unitPrice = priceInfo?.price || parseFloat(item.price) || 0;
          const productName = priceInfo?.name || item.name || item.title || 'Unbekannt';

          // Use raw article number as key for aggregation
          const aggregationKey = rawArticleNumber || sku || 'unknown';

          if (productAggregation.has(aggregationKey)) {
            const existing = productAggregation.get(aggregationKey)!;
            existing.quantity += quantity;
            existing.totalPrice = existing.quantity * existing.unitPrice;
          } else {
            productAggregation.set(aggregationKey, {
              articleNumber: displayArticleNumber, // Formatted for display
              productName,
              quantity,
              unitPrice,
              totalPrice: quantity * unitPrice,
            });
          }
        }
      }
    }

    // Convert to array and sort by total price
    const productLines = Array.from(productAggregation.values())
      .filter(p => p.quantity > 0 && p.articleNumber)
      .sort((a, b) => b.totalPrice - a.totalPrice);

    const totalProducts = productLines.reduce((sum, p) => sum + p.quantity, 0);
    const grossRevenue = productLines.reduce((sum, p) => sum + p.totalPrice, 0);
    const platformFees = 0;
    const netAmount = grossRevenue;

    // Generate invoice number
    const dateStr = new Date().toISOString().slice(0, 7).replace('-', '');
    const randomSuffix = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    const invoiceNumber = `RH-${subsidiaryCode.toUpperCase()}-${dateStr}-${randomSuffix}`;

    const invoiceData = {
      invoiceNumber,
      issuer: {
        name: 'Riensch & Held GmbH & Co. KG',
        address: 'Hans-Duncker-Str. 1, 21035 Hamburg',
        email: 'e.justus@riensch.de',
      },
      recipient: {
        code: subsidiaryCode,
        name: subsidiaryName,
      },
      period: {
        start: periodStart,
        end: periodEnd,
      },
      summary: {
        totalOrders,
        totalShipments,
        totalProducts,
        totalPositions: productLines.length,
        grossRevenue,
        platformFees,
        netAmount,
        currency: 'EUR',
        dataSource: totalShipments > 0 ? 'SendCloud' : 'Shopify',
      },
      productLines,
      shipments: shipments.slice(0, 50), // Limit for storage
      generatedAt: new Date().toISOString(),
      generatedBy: user.id,
    };

    // Store invoice
    const { data: invoice, error: insertError } = await supabase
      .from('subsidiary_invoices')
      .insert({
        invoice_number: invoiceNumber,
        subsidiary_code: subsidiaryCode,
        subsidiary_name: subsidiaryName,
        period_start: periodStart,
        period_end: periodEnd,
        total_orders: totalOrders,
        gross_revenue: grossRevenue,
        platform_fees: platformFees,
        net_amount: netAmount,
        currency: 'EUR',
        status: 'generated',
        invoice_data: invoiceData,
        created_by: user.id,
      })
      .select()
      .single();

    if (insertError) {
      console.error('Error storing invoice:', insertError);
      throw new Error('Failed to store invoice');
    }

    console.log(`Invoice ${invoiceNumber} generated: ${totalProducts} products from ${totalShipments > 0 ? totalShipments + ' shipments' : totalOrders + ' orders'}, €${netAmount.toFixed(2)}`);

    // Send email if requested
    if (sendEmail && recipientEmail) {
      try {
        const resendApiKey = Deno.env.get('RESEND_API_KEY');
        if (resendApiKey) {
          const emailResponse = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${resendApiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              from: 'Riensch & Held <noreply@riensch.de>',
              to: recipientEmail,
              subject: `Rechnung ${invoiceNumber} - ${subsidiaryName}`,
              html: `
                <h1>Rechnung ${invoiceNumber}</h1>
                <p>Sehr geehrte Damen und Herren,</p>
                <p>anbei erhalten Sie die Rechnung für den Zeitraum ${periodStart} bis ${periodEnd}.</p>
                <h3>Zusammenfassung:</h3>
                <ul>
                  <li>Sendungen: ${totalShipments}</li>
                  <li>Bestellungen: ${totalOrders}</li>
                  <li>Positionen: ${productLines.length}</li>
                  <li>Artikel gesamt: ${totalProducts}</li>
                  <li><strong>Nettobetrag: €${netAmount.toFixed(2)}</strong></li>
                </ul>
                <p>Datenquelle: ${totalShipments > 0 ? 'SendCloud Versanddaten' : 'Shopify Bestellungen'}</p>
                <p>Mit freundlichen Grüßen,<br/>Riensch & Held GmbH & Co. KG</p>
              `,
            }),
          });

          if (emailResponse.ok) {
            await supabase
              .from('subsidiary_invoices')
              .update({
                status: 'sent',
                sent_at: new Date().toISOString(),
                sent_to: recipientEmail,
              })
              .eq('id', invoice.id);
            
            console.log(`Email sent to ${recipientEmail}`);
          }
        }
      } catch (emailError) {
        console.error('Email sending failed:', emailError);
      }
    }

    return new Response(JSON.stringify({
      success: true,
      invoice: {
        id: invoice.id,
        invoiceNumber,
        totalOrders,
        totalShipments,
        totalProducts,
        totalPositions: productLines.length,
        grossRevenue,
        netAmount,
        dataSource: totalShipments > 0 ? 'SendCloud' : 'Shopify',
      },
      invoiceData,
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('Invoice generation error:', error);
    return new Response(JSON.stringify({ 
      error: 'Invoice generation failed',
      details: error instanceof Error ? error.message : 'Unknown error',
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
