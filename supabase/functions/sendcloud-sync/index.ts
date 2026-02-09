import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const sendcloudApiKey = Deno.env.get('SENDCLOUD_API_KEY');
    const sendcloudApiSecret = Deno.env.get('SENDCLOUD_API_SECRET');

    if (!sendcloudApiKey || !sendcloudApiSecret) {
      return new Response(
        JSON.stringify({ error: 'SendCloud API credentials not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get request parameters
    const { action, shipmentId, orderId, subsidiaryCode, subsidiaryEmail } = await req.json();

    // Construct Basic Auth header
    const authHeader = `Basic ${btoa(`${sendcloudApiKey}:${sendcloudApiSecret}`)}`;

    switch (action) {
      case 'sync_shipments': {
        // Fetch shipments from SendCloud API
        const response = await fetch('https://panel.sendcloud.sc/api/v2/parcels', {
          method: 'GET',
          headers: {
            'Authorization': authHeader,
            'Content-Type': 'application/json',
          },
        });

        if (!response.ok) {
          const errorText = await response.text();
          console.error('SendCloud API error:', errorText);
          return new Response(
            JSON.stringify({ error: 'Failed to fetch shipments from SendCloud' }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        const data = await response.json();
        const shipments = data.parcels || [];

        // Sync shipments to database
        const syncedShipments = [];
        for (const shipment of shipments) {
          const { data: shopifyOrder } = await supabase
            .from('shopify_orders')
            .select('id')
            .eq('order_number', shipment.order_number)
            .single();

          const shipmentData = {
            sendcloud_shipment_id: String(shipment.id),
            shopify_order_id: shopifyOrder?.id || null,
            order_number: shipment.order_number || '',
            parcel_id: shipment.parcel_id,
            tracking_number: shipment.tracking_number,
            tracking_url: shipment.tracking_url,
            carrier_name: shipment.carrier?.name,
            carrier_code: shipment.carrier?.code,
            status: shipment.status?.message || 'pending',
            weight_kg: shipment.weight ? parseFloat(shipment.weight) : null,
            label_url: shipment.label?.normal_printer?.[0],
            label_format: shipment.label?.label_printer,
            shipment_date: shipment.shipment_date,
            country_from: shipment.country,
            country_to: shipment.to_country,
            address_to: shipment.address,
            shipping_cost: shipment.shipment?.price,
            currency: 'EUR',
            metadata: shipment,
          };

          const { data: inserted, error } = await supabase
            .from('sendcloud_shipments')
            .upsert(shipmentData, { onConflict: 'sendcloud_shipment_id' })
            .select()
            .single();

          if (error) {
            console.error('Error upserting shipment:', error);
          } else {
            syncedShipments.push(inserted);
          }
        }

        return new Response(
          JSON.stringify({ success: true, synced: syncedShipments.length, shipments: syncedShipments }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      case 'sync_invoices': {
        const response = await fetch('https://panel.sendcloud.sc/api/v2/parcels', {
          method: 'GET',
          headers: {
            'Authorization': authHeader,
            'Content-Type': 'application/json',
          },
        });

        if (!response.ok) {
          const errorText = await response.text();
          console.error('SendCloud API error:', errorText);
          return new Response(
            JSON.stringify({ error: 'Failed to fetch shipments for invoice sync' }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        const data = await response.json();
        const shipments = data.parcels || [];
        const syncedInvoices = [] as any[];

        for (const shipment of shipments) {
          const invoiceDate = shipment.created_at
            ? new Date(shipment.created_at).toISOString().substring(0, 10)
            : new Date().toISOString().substring(0, 10);

          const invoiceData = {
            sendcloud_shipment_id: String(shipment.id),
            order_number: shipment.order_number || '',
            invoice_number: `INV-${shipment.id}`,
            invoice_date: invoiceDate,
            amount: shipment.shipment?.price || null,
            currency: 'EUR',
            subsidiary_code: subsidiaryCode || null,
            subsidiary_email: subsidiaryEmail || null,
            forward_status: subsidiaryEmail ? 'ready' : 'pending',
            metadata: shipment,
          };

          const { data: inserted, error } = await supabase
            .from('sendcloud_invoices')
            .upsert(invoiceData, { onConflict: 'sendcloud_shipment_id' })
            .select()
            .single();

          if (error) {
            console.error('Error upserting invoice:', error);
          } else if (inserted) {
            syncedInvoices.push(inserted);
          }
        }

        return new Response(
          JSON.stringify({
            success: true,
            synced: syncedInvoices.length,
            invoices: syncedInvoices,
            forwarding_hint: 'Markiere exportierte Rechnungen als bereit und leite sie an die Tochtergesellschaft weiter.',
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      case 'create_label': {
        if (!orderId) {
          return new Response(
            JSON.stringify({ error: 'Order ID required' }),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        // Get Shopify order details
        const { data: order, error: orderError } = await supabase
          .from('shopify_orders')
          .select('*')
          .eq('id', orderId)
          .single();

        if (orderError || !order) {
          return new Response(
            JSON.stringify({ error: 'Order not found' }),
            { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        // Create parcel in SendCloud
        const shippingAddress = order.shipping_address as any;
        const parcelData = {
          parcel: {
            name: shippingAddress.name || order.customer_name,
            company_name: shippingAddress.company,
            address: shippingAddress.address1,
            address_2: shippingAddress.address2,
            house_number: '',
            city: shippingAddress.city,
            postal_code: shippingAddress.zip,
            country: shippingAddress.country_code || shippingAddress.country,
            telephone: order.phone,
            email: order.email,
            order_number: order.order_number,
            weight: '1.000', // Default weight, should be calculated
            shipment: {
              id: 8, // Default carrier, should be configurable
            },
          },
        };

        const createResponse = await fetch('https://panel.sendcloud.sc/api/v2/parcels', {
          method: 'POST',
          headers: {
            'Authorization': authHeader,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(parcelData),
        });

        if (!createResponse.ok) {
          const errorText = await createResponse.text();
          console.error('SendCloud create label error:', errorText);
          return new Response(
            JSON.stringify({ error: 'Failed to create label' }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        const createdParcel = await createResponse.json();

        // Save shipment to database
        const shipmentData = {
          sendcloud_shipment_id: String(createdParcel.parcel.id),
          shopify_order_id: orderId,
          order_number: order.order_number,
          parcel_id: createdParcel.parcel.id,
          tracking_number: createdParcel.parcel.tracking_number,
          tracking_url: createdParcel.parcel.tracking_url,
          carrier_name: createdParcel.parcel.carrier?.name,
          carrier_code: createdParcel.parcel.carrier?.code,
          status: 'created',
          label_url: createdParcel.parcel.label?.normal_printer?.[0],
          country_to: shippingAddress.country_code || shippingAddress.country,
          address_to: shippingAddress,
          metadata: createdParcel.parcel,
        };

        const { data: shipment, error: shipmentError } = await supabase
          .from('sendcloud_shipments')
          .insert(shipmentData)
          .select()
          .single();

        if (shipmentError) {
          console.error('Error saving shipment:', shipmentError);
        }

        return new Response(
          JSON.stringify({ success: true, shipment }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      case 'get_tracking': {
        if (!shipmentId) {
          return new Response(
            JSON.stringify({ error: 'Shipment ID required' }),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        // Get shipment from database
        const { data: shipment } = await supabase
          .from('sendcloud_shipments')
          .select('*')
          .eq('id', shipmentId)
          .single();

        if (!shipment) {
          return new Response(
            JSON.stringify({ error: 'Shipment not found' }),
            { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        // Fetch latest tracking info from SendCloud
        const trackingResponse = await fetch(
          `https://panel.sendcloud.sc/api/v2/parcels/${shipment.sendcloud_shipment_id}`,
          {
            method: 'GET',
            headers: {
              'Authorization': authHeader,
              'Content-Type': 'application/json',
            },
          }
        );

        if (!trackingResponse.ok) {
          return new Response(
            JSON.stringify({ error: 'Failed to fetch tracking info' }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        const trackingData = await trackingResponse.json();

        // Update shipment status in database
        await supabase
          .from('sendcloud_shipments')
          .update({
            status: trackingData.parcel.status?.message || shipment.status,
            tracking_number: trackingData.parcel.tracking_number || shipment.tracking_number,
            tracking_url: trackingData.parcel.tracking_url || shipment.tracking_url,
            metadata: trackingData.parcel,
          })
          .eq('id', shipmentId);

        return new Response(
          JSON.stringify({ success: true, tracking: trackingData.parcel }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      default:
        return new Response(
          JSON.stringify({ error: 'Invalid action' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
    }
  } catch (error) {
    console.error('SendCloud sync error:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});