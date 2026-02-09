import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface ParcelItem {
  description: string;
  quantity: number;
  weight: string;
  value: string;
  hs_code?: string;
  sku?: string;
  product_id?: string;
}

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
    const { action, shipmentId, orderId, startDate, endDate, limit = 200 } = await req.json();
    const authHeader = `Basic ${btoa(`${sendcloudApiKey}:${sendcloudApiSecret}`)}`;

    switch (action) {
      case 'sync_shipments': {
        console.log('Starting SendCloud shipment sync...');
        
        // Build URL with pagination and filters
        let allShipments: any[] = [];
        let page = 1;
        let hasMore = true;
        const maxPages = 10; // Safety limit
        
        while (hasMore && page <= maxPages) {
          let url = `https://panel.sendcloud.sc/api/v2/parcels?limit=${limit}`;
          
          // Add date filters if provided
          if (startDate) {
            url += `&created_at__gte=${startDate}`;
          }
          if (endDate) {
            url += `&created_at__lte=${endDate}`;
          }
          
          // Add pagination cursor
          if (page > 1) {
            url += `&cursor=${page}`;
          }
          
          console.log(`Fetching page ${page}: ${url}`);
          
          const response = await fetch(url, {
            method: 'GET',
            headers: {
              'Authorization': authHeader,
              'Content-Type': 'application/json',
            },
          });

          if (!response.ok) {
            const errorText = await response.text();
            console.error('SendCloud API error:', response.status, errorText);
            return new Response(
              JSON.stringify({ error: 'Failed to fetch shipments from SendCloud', details: errorText }),
              { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
          }

          const data = await response.json();
          const shipments = data.parcels || [];
          
          console.log(`Page ${page}: Found ${shipments.length} shipments`);
          allShipments = [...allShipments, ...shipments];
          
          // Check if there are more pages
          hasMore = shipments.length === limit && data.next;
          page++;
        }

        console.log(`Total shipments fetched: ${allShipments.length}`);

        // Sync shipments to database with parcel_items
        const syncedShipments = [];
        const errors: string[] = [];
        
        for (const shipment of allShipments) {
          try {
            // Extract parcel_items from the shipment
            const parcelItems: ParcelItem[] = shipment.parcel_items?.map((item: any) => ({
              description: item.description || '',
              quantity: item.quantity || 1,
              weight: item.weight || '0',
              value: item.value || '0',
              hs_code: item.hs_code,
              sku: item.sku,
              product_id: item.product_id,
            })) || [];

            // Try to match with Shopify order
            const { data: shopifyOrder } = await supabase
              .from('shopify_orders')
              .select('id')
              .eq('order_number', shipment.order_number)
              .maybeSingle();

            const shipmentData = {
              sendcloud_shipment_id: String(shipment.id),
              shopify_order_id: shopifyOrder?.id || null,
              order_number: shipment.order_number || '',
              parcel_id: String(shipment.id),
              tracking_number: shipment.tracking_number,
              tracking_url: shipment.tracking_url,
              carrier_name: shipment.carrier?.name || shipment.shipment?.name,
              carrier_code: shipment.carrier?.code,
              status: shipment.status?.message || 'pending',
              weight_kg: shipment.weight ? parseFloat(shipment.weight) / 1000 : null, // Convert grams to kg
              label_url: shipment.label?.normal_printer?.[0] || shipment.label?.label_printer?.[0],
              label_format: 'pdf',
              shipment_date: shipment.date_created || shipment.created_at,
              country_from: 'DE', // Default from country
              country_to: shipment.country?.iso_2 || shipment.to_country,
              address_to: {
                name: shipment.name,
                company: shipment.company_name,
                address: shipment.address,
                address_2: shipment.address_2,
                city: shipment.city,
                postal_code: shipment.postal_code,
                country: shipment.country?.iso_2,
                phone: shipment.telephone,
                email: shipment.email,
              },
              shipping_cost: shipment.shipment?.price ? parseFloat(shipment.shipment.price) : null,
              currency: 'EUR',
              parcel_items: parcelItems,
              metadata: shipment,
            };

            const { data: inserted, error } = await supabase
              .from('sendcloud_shipments')
              .upsert(shipmentData, { onConflict: 'sendcloud_shipment_id' })
              .select()
              .single();

            if (error) {
              console.error('Error upserting shipment:', shipment.id, error.message);
              errors.push(`Shipment ${shipment.id}: ${error.message}`);
            } else {
              syncedShipments.push(inserted);
            }
          } catch (itemError) {
            console.error('Error processing shipment:', shipment.id, itemError);
            errors.push(`Shipment ${shipment.id}: ${itemError}`);
          }
        }

        console.log(`Sync complete: ${syncedShipments.length} synced, ${errors.length} errors`);

        return new Response(
          JSON.stringify({ 
            success: true, 
            synced: syncedShipments.length, 
            total_fetched: allShipments.length,
            errors: errors.length > 0 ? errors.slice(0, 10) : undefined,
            shipments: syncedShipments.slice(0, 10) // Return first 10 for preview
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

        const shippingAddress = order.shipping_address as any;
        const parcelData = {
          parcel: {
            name: shippingAddress?.name || order.customer_name,
            company_name: shippingAddress?.company,
            address: shippingAddress?.address1,
            address_2: shippingAddress?.address2,
            house_number: '',
            city: shippingAddress?.city,
            postal_code: shippingAddress?.zip,
            country: shippingAddress?.country_code || shippingAddress?.country,
            telephone: order.phone,
            email: order.email,
            order_number: order.order_number,
            weight: '1000', // Default weight in grams
            shipment: { id: 8 },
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

        const shipmentData = {
          sendcloud_shipment_id: String(createdParcel.parcel.id),
          shopify_order_id: orderId,
          order_number: order.order_number,
          parcel_id: String(createdParcel.parcel.id),
          tracking_number: createdParcel.parcel.tracking_number,
          tracking_url: createdParcel.parcel.tracking_url,
          carrier_name: createdParcel.parcel.carrier?.name,
          carrier_code: createdParcel.parcel.carrier?.code,
          status: 'created',
          label_url: createdParcel.parcel.label?.normal_printer?.[0],
          country_to: shippingAddress?.country_code || shippingAddress?.country,
          address_to: shippingAddress,
          parcel_items: createdParcel.parcel.parcel_items || [],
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

        await supabase
          .from('sendcloud_shipments')
          .update({
            status: trackingData.parcel.status?.message || shipment.status,
            tracking_number: trackingData.parcel.tracking_number || shipment.tracking_number,
            tracking_url: trackingData.parcel.tracking_url || shipment.tracking_url,
            parcel_items: trackingData.parcel.parcel_items || shipment.parcel_items,
            metadata: trackingData.parcel,
          })
          .eq('id', shipmentId);

        return new Response(
          JSON.stringify({ success: true, tracking: trackingData.parcel }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      case 'get_parcel_details': {
        // Fetch detailed parcel info including parcel_items
        if (!shipmentId) {
          return new Response(
            JSON.stringify({ error: 'Shipment ID required' }),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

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

        // Fetch full parcel details from SendCloud
        const parcelResponse = await fetch(
          `https://panel.sendcloud.sc/api/v2/parcels/${shipment.sendcloud_shipment_id}`,
          {
            method: 'GET',
            headers: {
              'Authorization': authHeader,
              'Content-Type': 'application/json',
            },
          }
        );

        if (!parcelResponse.ok) {
          return new Response(
            JSON.stringify({ error: 'Failed to fetch parcel details' }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        const parcelData = await parcelResponse.json();
        const parcelItems = parcelData.parcel?.parcel_items || [];

        // Update shipment with latest parcel_items
        await supabase
          .from('sendcloud_shipments')
          .update({
            parcel_items: parcelItems,
            metadata: parcelData.parcel,
          })
          .eq('id', shipmentId);

        return new Response(
          JSON.stringify({ 
            success: true, 
            parcel: parcelData.parcel,
            parcel_items: parcelItems 
          }),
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
