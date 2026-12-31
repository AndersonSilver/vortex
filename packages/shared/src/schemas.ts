import { z } from "zod";
import {
  ASSET_STATUSES,
  CONSIGNMENT_PAYMENT_METHODS,
  COUPON_TYPES,
  DISCOUNT_TYPES,
  EXPENSE_CATEGORY_KINDS,
  EXPENSE_CATEGORY_TARGETS,
  EXPENSE_PAYMENT_METHODS,
  EXPENSE_SOURCES,
  FILAMENT_MATERIALS,
  FILAMENT_MOVEMENT_TYPES,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  PERSONALIZATION_COLOR_FINISHES,
  PERSONALIZATION_FONT_STYLES,
  PERSONALIZED_ORDER_STATUSES,
  PREVIEW_TEMPLATES,
  PRINT_JOB_STATUSES,
  PRODUCT_BADGES,
  MEASUREMENT_UNITS,
  RECURRENCE_PERIODS,
  SHIPPING_METHODS,
  SUPPLY_MOVEMENT_TYPES,
} from "./enums";

export const registerSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email(),
  password: z.string().min(8).max(72),
  cpf: z.string().min(11).max(14).optional(),
  phone: z.string().min(8).max(20).optional(),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const addressSchema = z.object({
  label: z.string().min(1).max(60).default("Principal"),
  cep: z.string().min(8).max(9),
  state: z.string().length(2),
  city: z.string().min(1).max(120),
  neighborhood: z.string().min(1).max(120),
  street: z.string().min(1).max(200),
  number: z.string().min(1).max(20),
  complement: z.string().max(200).optional(),
});
export type AddressInput = z.infer<typeof addressSchema>;

export const productSchema = z.object({
  name: z.string().min(2).max(160),
  sku: z.string().trim().min(1).max(64).nullable().optional(),
  marketplaceAliases: z.array(z.string().trim().min(1)).default([]),
  /** Slug de uma categoria cadastrada; a existência é conferida na rota. */
  category: z.string().min(1).max(60),
  description: z.string().min(1),
  price: z.number().positive(),
  oldPrice: z.number().positive().nullable().optional(),
  emoji: z.string().min(1).max(8).default("📦"),
  imageUrl: z.string().url().nullable().optional(),
  images: z.array(z.string().url()).max(5).default([]),
  videoUrl: z.string().url().nullable().optional(),
  badge: z.enum(PRODUCT_BADGES).nullable().optional(),
  colors: z.array(z.string()).default([]),
  material: z.string().min(1),
  specs: z.record(z.string(), z.string()).default({}),
  stock: z.number().int().min(0).default(0),
  active: z.boolean().default(true),
  filamentId: z.string().uuid().nullable().optional(),
  weightGrams: z.number().positive().nullable().optional(),
  printTimeMinutes: z.number().int().positive().nullable().optional(),
  costPrice: z.number().positive().nullable().optional(),
});
export type ProductInput = z.infer<typeof productSchema>;

export const productCategorySchema = z.object({
  name: z.string().min(1).max(120),
  emoji: z.string().max(8).default("📦"),
  sortOrder: z.number().int().min(0).max(999).default(0),
  active: z.boolean().default(true),
});
export type ProductCategoryInput = z.infer<typeof productCategorySchema>;

export const cartAddItemSchema = z.object({
  productId: z.string().uuid(),
  qty: z.number().int().positive().default(1),
  color: z.string().min(1),
  material: z.string().min(1),
});
export type CartAddItemInput = z.infer<typeof cartAddItemSchema>;

export const cartUpdateItemSchema = z.object({
  qty: z.number().int().positive(),
});
export type CartUpdateItemInput = z.infer<typeof cartUpdateItemSchema>;

export const couponSchema = z.object({
  code: z
    .string()
    .min(3)
    .max(40)
    .transform((v) => v.toUpperCase().trim()),
  type: z.enum(COUPON_TYPES),
  value: z.number().min(0),
  minOrder: z.number().min(0).default(0),
  maxUses: z.number().int().positive().default(100),
  expiresAt: z.string().min(1),
  active: z.boolean().default(true),
});
export type CouponInput = z.infer<typeof couponSchema>;

export const applyCouponSchema = z.object({
  code: z.string().min(1),
});
export type ApplyCouponInput = z.infer<typeof applyCouponSchema>;

export const shippingQuoteSchema = z.object({
  cepDestino: z.string().min(8).max(9),
});
export type ShippingQuoteInput = z.infer<typeof shippingQuoteSchema>;

export const createOrderSchema = z.object({
  addressId: z.string().uuid(),
  shippingMethod: z.enum(SHIPPING_METHODS),
  paymentMethod: z.enum(PAYMENT_METHODS),
  couponCode: z.string().optional(),
});
export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export const manualOrderItemSchema = z.object({
  productId: z.string().uuid(),
  qty: z.number().int().positive(),
  color: z.string().min(1),
  material: z.string().min(1),
});

export const createManualOrderSchema = z
  .object({
    customerName: z.string().min(1).max(160),
    customerEmail: z.string().email().optional(),
    customerPhone: z.string().min(8).max(20).optional(),
    address: addressSchema,
    items: z.array(manualOrderItemSchema).min(1),
    shippingMethod: z.enum(SHIPPING_METHODS),
    shippingCost: z.number().min(0).default(0),
    discountType: z.enum(DISCOUNT_TYPES).default("fixed"),
    discountValue: z.number().min(0).default(0),
    paymentMethod: z.enum(PAYMENT_METHODS),
    paymentStatus: z.enum(PAYMENT_STATUSES).default("pending"),
    status: z.enum(ORDER_STATUSES).default("pending"),
  })
  .refine((data) => !!data.customerEmail || !!data.customerPhone, {
    message: "Informe e-mail ou telefone do cliente.",
    path: ["customerPhone"],
  })
  .refine((data) => data.discountType !== "percent" || data.discountValue <= 100, {
    message: "Desconto percentual não pode passar de 100%.",
    path: ["discountValue"],
  });
export type CreateManualOrderInput = z.infer<typeof createManualOrderSchema>;

export const customQuoteSchema = z.object({
  material: z.string().min(1),
  color: z.string().min(1),
  qty: z.number().int().positive().default(1),
  notes: z.string().max(2000).optional(),
  email: z.string().email(),
});
export type CustomQuoteInput = z.infer<typeof customQuoteSchema>;

export const storeSettingsSchema = z.object({
  storeName: z.string().min(1),
  storeEmail: z.string().email(),
  storePhone: z.string().min(1),
  storeCnpj: z.string().min(1),
  freeShippingThreshold: z.number().min(0),
  pixDiscountPercent: z.number().min(0).max(100),
  boletoDiscountPercent: z.number().min(0).max(100),
  installmentsWithoutInterest: z.number().int().min(1).max(24),
  pixKey: z.string().min(1),
  notifyNewOrder: z.boolean(),
  notifyPaymentConfirmed: z.boolean(),
  notifyLowStock: z.boolean(),
  electricityCostPerKwh: z.number().min(0),
  machineCostPerHour: z.number().min(0),
  laborCostPerHour: z.number().min(0),
  defaultWasteRatePercent: z.number().min(0).max(100),
  defaultMarginPercent: z.number().min(0).max(100),
  overheadCostPerHour: z.number().min(0),
  overheadHoursPerMonth: z.number().int().min(1).max(744),
  autoCostRates: z.boolean(),
  /** Aba do site aberta antes desta opção existir não a manda: sem ela, nada muda. */
  creditsEnabled: z.boolean().optional(),
  whatsappNumber: z
    .string()
    .regex(/^\d{10,15}$/, "WhatsApp: só dígitos, com DDI e DDD (ex.: 5535999523630)."),
});
export type StoreSettingsInput = z.infer<typeof storeSettingsSchema>;

export const filamentSchema = z.object({
  brand: z.string().min(1).max(120),
  material: z.enum(FILAMENT_MATERIALS),
  color: z.string().min(1).max(60),
  colorHex: z.string().max(9).nullable().optional(),
  spoolWeightGrams: z.number().int().positive(),
  remainingWeightGrams: z.number().int().min(0),
  costPerSpool: z.number().positive(),
  lowStockThresholdGrams: z.number().int().min(0).default(150),
  supplierId: z.string().uuid().nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
  active: z.boolean().default(true),
});
export type FilamentInput = z.infer<typeof filamentSchema>;

export const filamentUpdateSchema = filamentSchema.omit({ remainingWeightGrams: true });
export type FilamentUpdateInput = z.infer<typeof filamentUpdateSchema>;

export const filamentMovementSchema = z.object({
  type: z.enum(FILAMENT_MOVEMENT_TYPES),
  changeGrams: z.number().int().refine((v) => v !== 0, "A quantidade não pode ser zero."),
  reason: z.string().max(200).optional(),
});
export type FilamentMovementInput = z.infer<typeof filamentMovementSchema>;

export const printerSchema = z.object({
  name: z.string().min(1).max(120),
  model: z.string().max(120).nullable().optional(),
  wattage: z.number().int().positive().default(150),
  purchaseCost: z.number().positive().nullable().optional(),
  location: z.string().max(120).nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
  active: z.boolean().default(true),
});
export type PrinterInput = z.infer<typeof printerSchema>;

export const printerStatusSchema = z.object({
  status: z.enum(["idle", "maintenance", "offline"]),
});
export type PrinterStatusInput = z.infer<typeof printerStatusSchema>;

export const printerMaintenanceLogSchema = z.object({
  description: z.string().min(1).max(200),
  cost: z.number().positive().nullable().optional(),
  hoursAtMaintenance: z.number().positive().nullable().optional(),
});
export type PrinterMaintenanceLogInput = z.infer<typeof printerMaintenanceLogSchema>;

export const printJobSchema = z.object({
  label: z.string().min(1).max(200),
  printerId: z.string().uuid().nullable().optional(),
  filamentId: z.string().uuid().nullable().optional(),
  orderItemId: z.string().uuid().nullable().optional(),
  customQuoteId: z.string().uuid().nullable().optional(),
  estimatedMinutes: z.number().int().positive().nullable().optional(),
  weightGramsUsed: z.number().int().positive().nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
});
export type PrintJobInput = z.infer<typeof printJobSchema>;

export const printJobStatusUpdateSchema = z.object({
  status: z.enum(PRINT_JOB_STATUSES),
  actualMinutes: z.number().int().positive().nullable().optional(),
  weightGramsUsed: z.number().int().positive().nullable().optional(),
});
export type PrintJobStatusUpdateInput = z.infer<typeof printJobStatusUpdateSchema>;

export const supplierSchema = z.object({
  name: z.string().min(1).max(160),
  contactName: z.string().max(160).nullable().optional(),
  phone: z.string().max(40).nullable().optional(),
  email: z.string().email().nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
  active: z.boolean().default(true),
});
export type SupplierInput = z.infer<typeof supplierSchema>;

/** Dados do ativo criado quando o item é de uma categoria capex. */
export const purchaseOrderAssetSchema = z.object({
  usefulLifeMonths: z.number().int().min(1).max(600),
  salvageValue: z.number().min(0).default(0),
  expectedHoursPerMonth: z.number().min(0).max(744).default(0),
  printerId: z.string().uuid().nullable().optional(),
});
export type PurchaseOrderAssetInput = z.infer<typeof purchaseOrderAssetSchema>;

export const purchaseOrderItemSchema = z
  .object({
    categoryId: z.string().uuid(),
    description: z.string().max(200).nullable().optional(),
    filamentId: z.string().uuid().nullable().optional(),
    supplyId: z.string().uuid().nullable().optional(),
    /** Cria um insumo novo já na compra, quando supplyId não é informado. */
    newSupplyName: z.string().min(1).max(160).nullable().optional(),
    asset: purchaseOrderAssetSchema.nullable().optional(),
    quantity: z.number().positive(),
    unit: z.enum(MEASUREMENT_UNITS),
    totalCost: z.number().min(0),
  })
  .refine((item) => item.filamentId || item.supplyId || item.newSupplyName || item.description, {
    message: "Informe o filamento, o insumo ou uma descrição para o item.",
    path: ["description"],
  });
export type PurchaseOrderItemInput = z.infer<typeof purchaseOrderItemSchema>;

export const purchaseOrderSchema = z.object({
  supplierId: z.string().uuid(),
  documentNumber: z.string().max(60).nullable().optional(),
  purchasedAt: z.string().min(1).optional(),
  freightCost: z.number().min(0).default(0),
  otherCharges: z.number().min(0).default(0),
  discount: z.number().min(0).default(0),
  paymentMethod: z.enum(EXPENSE_PAYMENT_METHODS).nullable().optional(),
  installments: z.number().int().min(1).max(48).default(1),
  notes: z.string().max(2000).nullable().optional(),
  items: z.array(purchaseOrderItemSchema).min(1, "Adicione ao menos um item."),
});
export type PurchaseOrderInput = z.infer<typeof purchaseOrderSchema>;

export const purchaseOrderStatusSchema = z.object({
  status: z.enum(["received", "cancelled"]),
});
export type PurchaseOrderStatusInput = z.infer<typeof purchaseOrderStatusSchema>;

export const createPaymentSchema = z.object({
  method: z.enum(PAYMENT_METHODS),
  cardToken: z.string().optional(),
  installments: z.number().int().positive().optional(),
  paymentMethodId: z.string().optional(),
  issuerId: z.string().optional(),
  payerCpf: z.string().min(11).max(14).optional(),
  payerFirstName: z.string().optional(),
  payerLastName: z.string().optional(),
});
export type CreatePaymentInput = z.infer<typeof createPaymentSchema>;

export const updateOrderStatusSchema = z.object({
  status: z.enum(["pending", "printing", "shipped", "delivered", "cancelled"]),
});
export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>;

export const updateOrderTrackingSchema = z.object({
  trackingCode: z.string().min(1),
  trackingUrl: z.string().url().optional(),
});
export type UpdateOrderTrackingInput = z.infer<typeof updateOrderTrackingSchema>;

export const updateManualOrderDiscountSchema = z
  .object({
    discountType: z.enum(DISCOUNT_TYPES),
    discountValue: z.number().min(0),
  })
  .refine((data) => data.discountType !== "percent" || data.discountValue <= 100, {
    message: "Desconto percentual não pode passar de 100%.",
    path: ["discountValue"],
  });
export type UpdateManualOrderDiscountInput = z.infer<typeof updateManualOrderDiscountSchema>;

// --- Controle de custos -------------------------------------------------------

export const expenseCategorySchema = z.object({
  name: z.string().min(1).max(120),
  kind: z.enum(EXPENSE_CATEGORY_KINDS),
  target: z.enum(EXPENSE_CATEGORY_TARGETS).default("none"),
  emoji: z.string().max(8).default("💸"),
  active: z.boolean().default(true),
});
export type ExpenseCategoryInput = z.infer<typeof expenseCategorySchema>;

export const supplySchema = z.object({
  name: z.string().min(1).max(160),
  categoryId: z.string().uuid(),
  unit: z.enum(MEASUREMENT_UNITS),
  quantityOnHand: z.number().min(0).default(0),
  avgUnitCost: z.number().min(0).default(0),
  lowStockThreshold: z.number().min(0).default(0),
  supplierId: z.string().uuid().nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
  active: z.boolean().default(true),
});
export type SupplyInput = z.infer<typeof supplySchema>;

export const supplyUpdateSchema = supplySchema.omit({ quantityOnHand: true, avgUnitCost: true });
export type SupplyUpdateInput = z.infer<typeof supplyUpdateSchema>;

export const supplyMovementSchema = z.object({
  type: z.enum(SUPPLY_MOVEMENT_TYPES),
  changeQuantity: z.number().refine((value) => value !== 0, "A quantidade não pode ser zero."),
  unitCost: z.number().min(0).nullable().optional(),
  reason: z.string().max(200).nullable().optional(),
});
export type SupplyMovementInput = z.infer<typeof supplyMovementSchema>;

export const assetSchema = z.object({
  name: z.string().min(1).max(160),
  categoryId: z.string().uuid(),
  printerId: z.string().uuid().nullable().optional(),
  status: z.enum(ASSET_STATUSES).default("active"),
  acquiredAt: z.string().min(1),
  acquisitionCost: z.number().min(0),
  salvageValue: z.number().min(0).default(0),
  usefulLifeMonths: z.number().int().min(1).max(600),
  expectedHoursPerMonth: z.number().min(0).max(744).default(0),
  notes: z.string().max(2000).nullable().optional(),
});
export type AssetInput = z.infer<typeof assetSchema>;

export const recurringExpenseSchema = z.object({
  name: z.string().min(1).max(160),
  categoryId: z.string().uuid(),
  amount: z.number().min(0),
  period: z.enum(RECURRENCE_PERIODS).default("monthly"),
  dueDay: z.number().int().min(1).max(31).nullable().optional(),
  startDate: z.string().min(1),
  endDate: z.string().min(1).nullable().optional(),
  supplierId: z.string().uuid().nullable().optional(),
  paymentMethod: z.enum(EXPENSE_PAYMENT_METHODS).nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
  active: z.boolean().default(true),
});
export type RecurringExpenseInput = z.infer<typeof recurringExpenseSchema>;

export const expenseEntrySchema = z.object({
  categoryId: z.string().uuid(),
  description: z.string().min(1).max(200),
  amount: z.number().min(0),
  incurredAt: z.string().min(1),
  supplierId: z.string().uuid().nullable().optional(),
  paymentMethod: z.enum(EXPENSE_PAYMENT_METHODS).nullable().optional(),
  attachmentUrl: z.string().url().max(500).nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
});
export type ExpenseEntryInput = z.infer<typeof expenseEntrySchema>;

export const expenseQuerySchema = z.object({
  from: z.string().optional(),
  to: z.string().optional(),
  categoryId: z.string().uuid().optional(),
  source: z.enum(EXPENSE_SOURCES).optional(),
});
export type ExpenseQueryInput = z.infer<typeof expenseQuerySchema>;

/** Gera os lançamentos de despesa fixa e depreciação de um mês (formato YYYY-MM). */
export const postMonthSchema = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Use o formato AAAA-MM."),
});
export type PostMonthInput = z.infer<typeof postMonthSchema>;

// --- Consignação ---------------------------------------------------------------

export const consignmentStoreSchema = z.object({
  name: z.string().trim().min(2).max(160),
  document: z.string().trim().max(20).nullable().optional(),
  contactName: z.string().trim().max(120).nullable().optional(),
  phone: z.string().trim().max(20).nullable().optional(),
  email: z.string().trim().email().nullable().optional().or(z.literal("").transform(() => null)),
  address: z.string().trim().max(500).nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
  active: z.boolean().default(true),
});
export type ConsignmentStoreInput = z.infer<typeof consignmentStoreSchema>;

export const consignmentLinkUserSchema = z.object({
  email: z.string().trim().email(),
});
export type ConsignmentLinkUserInput = z.infer<typeof consignmentLinkUserSchema>;

const consignmentQtyItem = z.object({
  productId: z.string().uuid(),
  qty: z.number().int().positive("A quantidade precisa ser maior que zero."),
});

function uniqueProducts<T extends { productId: string }>(items: T[]) {
  return new Set(items.map((item) => item.productId)).size === items.length;
}

/** Venda registrada pela própria loja consignada. */
export const consignmentSaleSchema = z.object({
  items: z
    .array(consignmentQtyItem)
    .min(1, "Informe ao menos um produto.")
    .refine(uniqueProducts, "O mesmo produto apareceu mais de uma vez."),
  note: z.string().max(500).nullable().optional(),
});
export type ConsignmentSaleInput = z.infer<typeof consignmentSaleSchema>;

/** Envio de peças da Vortex para a loja. O repasse é obrigatório para produto novo na loja. */
export const consignmentShipmentSchema = z.object({
  items: z
    .array(consignmentQtyItem.extend({ transferPrice: z.number().positive().nullable().optional() }))
    .min(1, "Informe ao menos um produto.")
    .refine(uniqueProducts, "O mesmo produto apareceu mais de uma vez."),
  note: z.string().max(500).nullable().optional(),
});
export type ConsignmentShipmentInput = z.infer<typeof consignmentShipmentSchema>;

/** Devolução de peças da loja para a Vortex. */
export const consignmentReturnSchema = consignmentSaleSchema;
export type ConsignmentReturnInput = z.infer<typeof consignmentReturnSchema>;

/** Correção de contagem: positiva ou negativa. */
export const consignmentAdjustmentSchema = z.object({
  productId: z.string().uuid(),
  changeQuantity: z
    .number()
    .int()
    .refine((value) => value !== 0, "A quantidade não pode ser zero."),
  note: z.string().trim().min(1, "Explique o motivo do ajuste.").max(500),
});
export type ConsignmentAdjustmentInput = z.infer<typeof consignmentAdjustmentSchema>;

export const consignmentTransferPriceSchema = z.object({
  transferPrice: z.number().positive(),
});
export type ConsignmentTransferPriceInput = z.infer<typeof consignmentTransferPriceSchema>;

export const consignmentPaymentSchema = z.object({
  amount: z.number().positive(),
  paidAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida."),
  method: z.enum(CONSIGNMENT_PAYMENT_METHODS).default("pix"),
  note: z.string().max(500).nullable().optional(),
});
export type ConsignmentPaymentInput = z.infer<typeof consignmentPaymentSchema>;

/** Pedido de reposição aberto pela loja. */
export const consignmentRequestSchema = z.object({
  items: z
    .array(consignmentQtyItem)
    .min(1, "Informe ao menos um produto.")
    .refine(uniqueProducts, "O mesmo produto apareceu mais de uma vez."),
  note: z.string().max(1000).nullable().optional(),
});
export type ConsignmentRequestInput = z.infer<typeof consignmentRequestSchema>;

/** Aprovação do admin: quanto vai de cada item e a que repasse. qtySent 0 = item cortado. */
export const consignmentRequestApproveSchema = z.object({
  items: z
    .array(
      z.object({
        itemId: z.string().uuid(),
        qtySent: z.number().int().min(0),
        transferPrice: z.number().positive().nullable().optional(),
      }),
    )
    .min(1),
  adminNote: z.string().max(1000).nullable().optional(),
});
export type ConsignmentRequestApproveInput = z.infer<typeof consignmentRequestApproveSchema>;

export const consignmentRequestRejectSchema = z.object({
  adminNote: z.string().trim().min(1, "Explique o motivo da recusa.").max(1000),
});
export type ConsignmentRequestRejectInput = z.infer<typeof consignmentRequestRejectSchema>;

// ---- Personalizados ----

export const personalizationFontSchema = z.object({
  name: z.string().trim().min(1).max(60),
  style: z.enum(PERSONALIZATION_FONT_STYLES),
  fileUrl: z.string().trim().min(1).max(500),
  active: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(999).default(0),
});
export type PersonalizationFontInput = z.infer<typeof personalizationFontSchema>;

export const personalizationColorSchema = z.object({
  name: z.string().trim().min(1).max(40),
  hex: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Cor em hexadecimal, ex.: #FFD700."),
  finish: z.enum(PERSONALIZATION_COLOR_FINISHES).default("solid"),
  active: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(999).default(0),
});
export type PersonalizationColorInput = z.infer<typeof personalizationColorSchema>;

const uniqueLabels = (items: { label: string }[]) =>
  new Set(items.map((item) => item.label.toLowerCase())).size === items.length;

export const personalizedProductSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(2000).default(""),
  imageUrl: z.string().max(500).nullable().optional(),
  previewTemplate: z.enum(PREVIEW_TEMPLATES),
  basePrice: z.number().min(0),
  sizes: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(40),
        price: z.number().min(0),
        widthMm: z.number().positive().max(2000).optional(),
      }),
    )
    .max(12)
    .refine(uniqueLabels, "Dois tamanhos com o mesmo nome."),
  textFields: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(40),
        maxLength: z.number().int().min(1).max(60),
        placeholder: z.string().trim().max(60).default(""),
      }),
    )
    .min(1, "O produto precisa de pelo menos um campo de texto.")
    .max(3),
  options: z
    .array(z.object({ label: z.string().trim().min(1).max(60), price: z.number().min(0) }))
    .max(10)
    .refine(uniqueLabels, "Dois adicionais com o mesmo nome."),
  fontIds: z.array(z.string().uuid()).min(1, "Escolha ao menos uma fonte."),
  colorIds: z.array(z.string().uuid()).min(1, "Escolha ao menos uma cor."),
  active: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(999).default(0),
});
export type PersonalizedProductInput = z.infer<typeof personalizedProductSchema>;

/** Desenho do estúdio para abrir por link. `data` é o projeto comprimido, em base64 de endereço. */
export const sharedDesignSchema = z.object({
  slug: z.string().regex(/^(kit\/)?[a-z0-9-]{1,100}$/, "Modelo inválido."),
  data: z.string().min(8).max(900_000, "O desenho é grande demais para um link.").regex(/^[A-Za-z0-9_-]+$/, "Desenho inválido."),
});
export type SharedDesignInput = z.infer<typeof sharedDesignSchema>;

/** O que o personalizador manda. Preço não entra: a API calcula de novo. */
export const personalizedOrderCreateSchema = z.object({
  productId: z.string().uuid(),
  texts: z.array(z.string().max(60)).min(1).max(3),
  fontId: z.string().uuid(),
  colorId: z.string().uuid(),
  sizeLabel: z.string().max(40).nullable().optional(),
  optionLabels: z.array(z.string().max(60)).max(10).default([]),
});
export type PersonalizedOrderCreateInput = z.infer<typeof personalizedOrderCreateSchema>;

export const personalizedOrderUpdateSchema = z.object({
  status: z.enum(PERSONALIZED_ORDER_STATUSES).optional(),
  notes: z.string().max(2000).nullable().optional(),
  viewed: z.literal(true).optional(),
});
export type PersonalizedOrderUpdateInput = z.infer<typeof personalizedOrderUpdateSchema>;
