import { z } from "zod";

// AI Query validation
export const aiQuerySchema = z.object({
  query: z.string()
    .trim()
    .min(1, "Query cannot be empty")
    .max(500, "Query must be less than 500 characters"),
  configId: z.string()
    .uuid("Invalid configuration ID"),
});

// BC Configuration validation
export const bcConfigSchema = z.object({
  tenantId: z.string()
    .trim()
    .uuid("Invalid Tenant ID format")
    .min(1, "Tenant ID is required"),
  clientId: z.string()
    .trim()
    .uuid("Invalid Client ID format")
    .min(1, "Client ID is required"),
  environment: z.enum(["Production", "Sandbox"], {
    errorMap: () => ({ message: "Environment must be Production or Sandbox" }),
  }),
  companyId: z.string()
    .trim()
    .min(1, "Company ID or name is required")
    .max(200, "Company ID or name must be less than 200 characters"),
});

// OData Configuration validation
export const odataConfigSchema = z.object({
  config_name: z.string()
    .trim()
    .min(1, "Configuration name is required")
    .max(100, "Name must be less than 100 characters"),
  base_url: z.string()
    .trim()
    .url("Invalid URL format")
    .max(500, "URL must be less than 500 characters"),
  company_name: z.string()
    .trim()
    .min(1, "Company name is required")
    .max(200, "Company name must be less than 200 characters"),
  auth_type: z.enum(["basic", "ntlm", "oauth"], {
    errorMap: () => ({ message: "Invalid authentication type" }),
  }),
  username: z.string()
    .trim()
    .min(1, "Username is required")
    .max(255, "Username must be less than 255 characters"),
  use_ntlm: z.boolean(),
  is_on_premise: z.boolean(),
});

// EUDR Lot validation
export const eudrLotSchema = z.object({
  lot_number: z.string()
    .trim()
    .min(1, "Lot number is required")
    .max(100, "Lot number must be less than 100 characters"),
  product_id: z.string()
    .uuid("Invalid product ID"),
  dds_id: z.string()
    .uuid("Invalid DDS ID"),
  quantity_kg: z.number()
    .positive("Quantity must be positive")
    .max(999999.99, "Quantity too large"),
  supplier_name: z.string()
    .trim()
    .min(1, "Supplier name is required")
    .max(200, "Supplier name must be less than 200 characters"),
  supplier_country: z.string()
    .trim()
    .min(2, "Country code required")
    .max(100, "Country must be less than 100 characters"),
  purchase_date: z.string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format (YYYY-MM-DD)"),
  fsc_certificate_number: z.string()
    .trim()
    .max(100, "Certificate number must be less than 100 characters")
    .optional()
    .or(z.literal("")),
  fsc_certificate_expiry: z.string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format (YYYY-MM-DD)")
    .optional()
    .or(z.literal("")),
  customs_cleared: z.boolean(),
  customs_clearance_date: z.string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format (YYYY-MM-DD)")
    .optional()
    .or(z.literal("")),
  paper_grade: z.string()
    .max(100, "Paper grade must be less than 100 characters")
    .optional()
    .or(z.literal("")),
  delivery_number: z.string()
    .max(100, "Delivery number must be less than 100 characters")
    .optional()
    .or(z.literal("")),
  purchase_order_number: z.string()
    .max(100, "Purchase order number must be less than 100 characters")
    .optional()
    .or(z.literal("")),
  goods_receipt_number: z.string()
    .max(100, "Goods receipt number must be less than 100 characters")
    .optional()
    .or(z.literal("")),
  goods_receipt_date: z.string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format (YYYY-MM-DD)")
    .optional()
    .or(z.literal("")),
  notes: z.string()
    .max(1000, "Notes must be less than 1000 characters")
    .optional()
    .or(z.literal("")),
  bc_external_batch_captured: z.boolean(),
});
