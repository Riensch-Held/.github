import { createClient } from "https://esm.sh/@supabase/supabase-js@2.58.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface SyncRequest {
  document_id: string;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Authenticate user
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("Missing authorization header");
    }

    const { data: { user }, error: userError } = await supabase.auth.getUser(
      authHeader.replace("Bearer ", "")
    );

    if (userError || !user) {
      throw new Error("Unauthorized");
    }

    const { document_id } = await req.json() as SyncRequest;

    if (!document_id) {
      throw new Error("document_id is required");
    }

    console.log(`Starting BC sync for document: ${document_id}`);

    // Get document details
    const { data: document, error: docError } = await supabase
      .from("bc_documents")
      .select(`
        *,
        document_type:bc_document_types(*)
      `)
      .eq("id", document_id)
      .single();

    if (docError || !document) {
      throw new Error(`Document not found: ${docError?.message}`);
    }

    console.log(`Document details loaded: ${document.file_name}`);

    // Get active BC OData config
    const { data: bcConfig, error: configError } = await supabase
      .from("bc_odata_config")
      .select("*")
      .eq("is_active", true)
      .single();

    if (configError || !bcConfig) {
      throw new Error("No active BC configuration found");
    }

    // Download file from storage
    const { data: fileData, error: downloadError } = await supabase.storage
      .from("documents")
      .download(document.file_path);

    if (downloadError || !fileData) {
      throw new Error(`Failed to download file: ${downloadError?.message}`);
    }

    console.log(`File downloaded: ${document.file_name}, size: ${fileData.size} bytes`);

    // Convert file to base64
    const arrayBuffer = await fileData.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);
    const base64Content = btoa(String.fromCharCode(...bytes));

    // Prepare BC document attachment payload
    const bcPayload = {
      fileName: document.file_name,
      documentType: document.document_type.document_category,
      targetFolder: document.document_type.target_folder_bc,
      content: base64Content,
      uploadPage: document.document_type.upload_page,
      notes: document.notes || "",
    };

    // Upload to BC via OData API
    // Note: This endpoint structure depends on BC configuration
    // Typically it would be something like: /ODataV4/Company('CompanyName')/DocumentAttachments
    const bcUrl = `${bcConfig.base_url}/ODataV4/Company('${encodeURIComponent(bcConfig.company_name)}')/DocumentAttachments`;

    const bcUsername = bcConfig.username;
    const bcPassword = Deno.env.get("BC_ONPREM_PASSWORD");

    if (!bcPassword) {
      throw new Error("BC_ONPREM_PASSWORD not configured");
    }

    const basicAuth = btoa(`${bcUsername}:${bcPassword}`);

    console.log(`Uploading to BC: ${bcUrl}`);

    const bcResponse = await fetch(bcUrl, {
      method: "POST",
      headers: {
        "Authorization": `Basic ${basicAuth}`,
        "Content-Type": "application/json",
        "Accept": "application/json",
      },
      body: JSON.stringify(bcPayload),
    });

    if (!bcResponse.ok) {
      const errorText = await bcResponse.text();
      console.error(`BC API error: ${bcResponse.status} - ${errorText}`);
      throw new Error(`BC sync failed: ${bcResponse.status} - ${errorText}`);
    }

    const bcResult = await bcResponse.json();
    console.log("BC upload successful:", bcResult);

    // Update document sync status
    const { error: updateError } = await supabase
      .from("bc_documents")
      .update({
        bc_synced: true,
        bc_sync_date: new Date().toISOString(),
      })
      .eq("id", document_id);

    if (updateError) {
      console.error("Failed to update sync status:", updateError);
      throw new Error(`Failed to update sync status: ${updateError.message}`);
    }

    // Log API call
    await supabase.from("bc_api_call_logs").insert({
      config_id: bcConfig.id,
      method: "POST",
      endpoint_path: "/DocumentAttachments",
      request_body: { fileName: document.file_name },
      response_status: bcResponse.status,
      response_body: bcResult,
      called_by: user.id,
    });

    console.log(`Document ${document_id} synced successfully`);

    return new Response(
      JSON.stringify({
        success: true,
        message: "Document synced to BC successfully",
        document_id,
        bc_result: bcResult,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      }
    );
  } catch (error: any) {
    console.error("Error in sync-bc-document:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      }
    );
  }
});
