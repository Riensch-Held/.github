import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Input validation schema
const LotDataSchema = z.object({
  lot_number: z.string().trim().min(1, 'Lot number is required').max(100, 'Lot number must be less than 100 characters'),
  product_id: z.string().uuid('Invalid product ID format'),
  dds_id: z.string().uuid('Invalid DDS ID format'),
  quantity_kg: z.number().positive('Quantity must be positive').max(1000000, 'Quantity exceeds maximum allowed'),
  supplier_name: z.string().trim().min(1, 'Supplier name is required').max(255, 'Supplier name must be less than 255 characters'),
  supplier_country: z.string().trim().min(2, 'Supplier country is required').max(100, 'Supplier country must be less than 100 characters'),
  purchase_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Purchase date must be in format YYYY-MM-DD'),
  fsc_certificate_number: z.string().trim().max(100).optional().nullable(),
  fsc_certificate_expiry: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'FSC expiry date must be in format YYYY-MM-DD').optional().nullable(),
  customs_cleared: z.boolean().optional().nullable(),
  customs_clearance_date: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/, 'Invalid customs clearance date format').optional().nullable(),
  paper_grade: z.string().trim().max(100).optional().nullable(),
  delivery_number: z.string().trim().max(100).optional().nullable(),
  purchase_order_number: z.string().trim().max(100).optional().nullable(),
  goods_receipt_number: z.string().trim().max(100).optional().nullable(),
  goods_receipt_date: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/, 'Invalid goods receipt date format').optional().nullable(),
  bc_external_batch_captured: z.boolean().optional().nullable(),
  notes: z.string().trim().max(1000, 'Notes must be less than 1000 characters').optional().nullable()
});

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        global: {
          headers: { Authorization: req.headers.get('Authorization')! },
        },
      }
    );

    // Verify user is authenticated and is admin
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check admin role
    const { data: roleData } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .eq('role', 'admin')
      .single();

    if (!roleData) {
      return new Response(
        JSON.stringify({ error: 'Admin access required' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const requestBody = await req.json();

    // Validate and sanitize input data
    const validationResult = LotDataSchema.safeParse(requestBody);
    
    if (!validationResult.success) {
      console.error('Validation error:', validationResult.error.errors);
      return new Response(
        JSON.stringify({ 
          error: 'Invalid input data',
          details: validationResult.error.errors.map(e => ({
            field: e.path.join('.'),
            message: e.message
          }))
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    const lotData = validationResult.data;

    // Call the database function (created_by now handled by function internally)
    const { data, error } = await supabase.rpc('create_lot_with_dds_consumption', {
      p_lot_number: lotData.lot_number,
      p_product_id: lotData.product_id,
      p_dds_id: lotData.dds_id,
      p_quantity_kg: lotData.quantity_kg,
      p_supplier_name: lotData.supplier_name,
      p_supplier_country: lotData.supplier_country,
      p_purchase_date: lotData.purchase_date,
      p_fsc_certificate_number: lotData.fsc_certificate_number || null,
      p_fsc_certificate_expiry: lotData.fsc_certificate_expiry || null,
      p_customs_cleared: lotData.customs_cleared || false,
      p_customs_clearance_date: lotData.customs_clearance_date || null,
      p_paper_grade: lotData.paper_grade || null,
      p_delivery_number: lotData.delivery_number || null,
      p_purchase_order_number: lotData.purchase_order_number || null,
      p_goods_receipt_number: lotData.goods_receipt_number || null,
      p_goods_receipt_date: lotData.goods_receipt_date || null,
      p_bc_external_batch_captured: lotData.bc_external_batch_captured || false,
      p_notes: lotData.notes || null,
    });

    if (error) {
      console.error('Database function error:', error);
      return new Response(
        JSON.stringify({ error: error.message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check if the function returned an error in the result
    if (data && !data.success) {
      return new Response(
        JSON.stringify({ error: data.error }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify(data),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Edge function error:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
