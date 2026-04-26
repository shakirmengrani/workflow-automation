import { pgTable, foreignKey, pgPolicy, uuid, text, timestamp, index, unique, numeric, boolean, check, date, integer, pgEnum } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"

const users: any = {};

export const appRole = pgEnum("app_role", ['admin', 'staff', 'viewer'])


export const profiles = pgTable("profiles", {
	id: uuid().primaryKey().notNull(),
	email: text().notNull(),
	fullName: text("full_name"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.id],
			foreignColumns: [users.id],
			name: "profiles_id_fkey"
		}).onDelete("cascade"),
	pgPolicy("Users can view own profile", { as: "permissive", for: "select", to: ["public"], using: sql`(auth.uid() = id)` }),
	pgPolicy("Users can update own profile", { as: "permissive", for: "update", to: ["public"] }),
	pgPolicy("Admins can view all profiles", { as: "permissive", for: "select", to: ["public"] }),
]);

export const userRoles = pgTable("user_roles", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	userId: uuid("user_id").notNull(),
	role: appRole().default('viewer').notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_user_roles_user").using("btree", table.userId.asc().nullsLast().op("uuid_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "user_roles_user_id_fkey"
		}).onDelete("cascade"),
	unique("user_roles_user_id_role_key").on(table.userId, table.role),
	pgPolicy("Users can view own roles", { as: "permissive", for: "select", to: ["public"], using: sql`(auth.uid() = user_id)` }),
	pgPolicy("Admins can manage all roles", { as: "permissive", for: "all", to: ["public"] }),
]);

export const products = pgTable("products", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	name: text().notNull(),
	sku: text(),
	unitOfMeasure: text("unit_of_measure").notNull(),
	costPrice: numeric("cost_price", { precision: 15, scale:  2 }).default('0').notNull(),
	salePrice: numeric("sale_price", { precision: 15, scale:  2 }).default('0').notNull(),
	active: boolean().default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_products_active").using("btree", table.active.asc().nullsLast().op("bool_ops")),
	index("idx_products_sku").using("btree", table.sku.asc().nullsLast().op("text_ops")),
	pgPolicy("Authenticated users can view products", { as: "permissive", for: "select", to: ["public"], using: sql`has_any_role(auth.uid())` }),
	pgPolicy("Admin/Staff can manage products", { as: "permissive", for: "all", to: ["public"] }),
]);

export const accounts = pgTable("accounts", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	code: text().notNull(),
	name: text().notNull(),
	type: text().notNull(),
	balance: numeric({ precision: 15, scale:  2 }).default('0').notNull(),
	parentId: uuid("parent_id"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.parentId],
			foreignColumns: [table.id],
			name: "accounts_parent_id_fkey"
		}),
	unique("accounts_code_key").on(table.code),
	pgPolicy("Authenticated users can view accounts", { as: "permissive", for: "select", to: ["public"], using: sql`has_any_role(auth.uid())` }),
	pgPolicy("Admin/Staff can manage accounts", { as: "permissive", for: "all", to: ["public"] }),
	check("accounts_type_check", sql`type = ANY (ARRAY['ASSET'::text, 'LIABILITY'::text, 'EQUITY'::text, 'REVENUE'::text, 'EXPENSE'::text])`),
]);

export const taxes = pgTable("taxes", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	name: text().notNull(),
	rate: numeric({ precision: 5, scale:  2 }).notNull(),
	type: text().notNull(),
	accountId: uuid("account_id"),
	active: boolean().default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.accountId],
			foreignColumns: [accounts.id],
			name: "taxes_account_id_fkey"
		}),
	pgPolicy("Authenticated users can view taxes", { as: "permissive", for: "select", to: ["public"], using: sql`has_any_role(auth.uid())` }),
	pgPolicy("Admin can manage taxes", { as: "permissive", for: "all", to: ["public"] }),
	check("taxes_type_check", sql`type = ANY (ARRAY['PURCHASE'::text, 'SALES'::text, 'BOTH'::text])`),
]);

export const batches = pgTable("batches", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	productId: uuid("product_id").notNull(),
	quantity: numeric({ precision: 15, scale:  2 }).default('0').notNull(),
	purchaseDate: date("purchase_date").default(sql`CURRENT_DATE`).notNull(),
	expiryDate: date("expiry_date"),
	costPrice: numeric("cost_price", { precision: 15, scale:  2 }).default('0').notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.productId],
			foreignColumns: [products.id],
			name: "batches_product_id_fkey"
		}).onDelete("cascade"),
	pgPolicy("Authenticated users can view batches", { as: "permissive", for: "select", to: ["public"], using: sql`has_any_role(auth.uid())` }),
	pgPolicy("Admin/Staff can manage batches", { as: "permissive", for: "all", to: ["public"] }),
]);

export const quotationItems = pgTable("quotation_items", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	quotationId: uuid("quotation_id").notNull(),
	productId: uuid("product_id").notNull(),
	quantity: numeric({ precision: 15, scale:  2 }).notNull(),
	unitPrice: numeric("unit_price", { precision: 15, scale:  2 }).notNull(),
	taxId: uuid("tax_id"),
	taxRate: numeric("tax_rate", { precision: 5, scale:  2 }).default('0').notNull(),
	taxAmount: numeric("tax_amount", { precision: 15, scale:  2 }).default('0').notNull(),
	netAmount: numeric("net_amount", { precision: 15, scale:  2 }).default('0').notNull(),
	totalAmount: numeric("total_amount", { precision: 15, scale:  2 }).default('0').notNull(),
}, (table) => [
	foreignKey({
			columns: [table.productId],
			foreignColumns: [products.id],
			name: "quotation_items_product_id_fkey"
		}),
	foreignKey({
			columns: [table.quotationId],
			foreignColumns: [quotations.id],
			name: "quotation_items_quotation_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.taxId],
			foreignColumns: [taxes.id],
			name: "quotation_items_tax_id_fkey"
		}),
	pgPolicy("Authenticated users can view quotation items", { as: "permissive", for: "select", to: ["public"], using: sql`has_any_role(auth.uid())` }),
	pgPolicy("Admin/Staff can manage quotation items", { as: "permissive", for: "all", to: ["public"] }),
]);

export const deliveryChallanItems = pgTable("delivery_challan_items", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	challanId: uuid("challan_id").notNull(),
	productId: uuid("product_id").notNull(),
	quantity: numeric({ precision: 15, scale:  2 }).notNull(),
}, (table) => [
	foreignKey({
			columns: [table.challanId],
			foreignColumns: [deliveryChallans.id],
			name: "delivery_challan_items_challan_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.productId],
			foreignColumns: [products.id],
			name: "delivery_challan_items_product_id_fkey"
		}),
	pgPolicy("Authenticated users can view challan items", { as: "permissive", for: "select", to: ["public"], using: sql`has_any_role(auth.uid())` }),
	pgPolicy("Admin/Staff can manage challan items", { as: "permissive", for: "all", to: ["public"] }),
]);

export const salesInvoiceItems = pgTable("sales_invoice_items", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	invoiceId: uuid("invoice_id").notNull(),
	productId: uuid("product_id").notNull(),
	quantity: numeric({ precision: 15, scale:  2 }).notNull(),
	unitPrice: numeric("unit_price", { precision: 15, scale:  2 }).notNull(),
	taxId: uuid("tax_id"),
	taxRate: numeric("tax_rate", { precision: 5, scale:  2 }).default('0').notNull(),
	taxAmount: numeric("tax_amount", { precision: 15, scale:  2 }).default('0').notNull(),
	netAmount: numeric("net_amount", { precision: 15, scale:  2 }).default('0').notNull(),
	totalAmount: numeric("total_amount", { precision: 15, scale:  2 }).default('0').notNull(),
}, (table) => [
	foreignKey({
			columns: [table.invoiceId],
			foreignColumns: [salesInvoices.id],
			name: "sales_invoice_items_invoice_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.productId],
			foreignColumns: [products.id],
			name: "sales_invoice_items_product_id_fkey"
		}),
	foreignKey({
			columns: [table.taxId],
			foreignColumns: [taxes.id],
			name: "sales_invoice_items_tax_id_fkey"
		}),
	pgPolicy("Authenticated users can view invoice items", { as: "permissive", for: "select", to: ["public"], using: sql`has_any_role(auth.uid())` }),
	pgPolicy("Admin/Staff can manage invoice items", { as: "permissive", for: "all", to: ["public"] }),
]);

export const journalEntries = pgTable("journal_entries", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	date: date().default(sql`CURRENT_DATE`).notNull(),
	description: text().notNull(),
	reference: text(),
	sourceType: text("source_type"),
	sourceId: uuid("source_id"),
	createdBy: uuid("created_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("idx_journal_entries_date").using("btree", table.date.asc().nullsLast().op("date_ops")),
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [users.id],
			name: "journal_entries_created_by_fkey"
		}),
	pgPolicy("Authenticated users can view journals", { as: "permissive", for: "select", to: ["public"], using: sql`has_any_role(auth.uid())` }),
	pgPolicy("Admin/Staff can manage journals", { as: "permissive", for: "all", to: ["public"] }),
]);

export const journalLines = pgTable("journal_lines", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	journalId: uuid("journal_id").notNull(),
	accountId: uuid("account_id").notNull(),
	debit: numeric({ precision: 15, scale:  2 }).default('0').notNull(),
	credit: numeric({ precision: 15, scale:  2 }).default('0').notNull(),
}, (table) => [
	foreignKey({
			columns: [table.accountId],
			foreignColumns: [accounts.id],
			name: "journal_lines_account_id_fkey"
		}),
	foreignKey({
			columns: [table.journalId],
			foreignColumns: [journalEntries.id],
			name: "journal_lines_journal_id_fkey"
		}).onDelete("cascade"),
	pgPolicy("Authenticated users can view journal lines", { as: "permissive", for: "select", to: ["public"], using: sql`has_any_role(auth.uid())` }),
	pgPolicy("Admin/Staff can manage journal lines", { as: "permissive", for: "all", to: ["public"] }),
]);

export const quotations = pgTable("quotations", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	quotationNo: text("quotation_no").notNull(),
	customerName: text("customer_name").notNull(),
	customerEmail: text("customer_email"),
	customerPhone: text("customer_phone"),
	date: date().default(sql`CURRENT_DATE`).notNull(),
	validUntil: date("valid_until").notNull(),
	status: text().default('DRAFT').notNull(),
	subtotal: numeric({ precision: 15, scale:  2 }).default('0').notNull(),
	taxAmount: numeric("tax_amount", { precision: 15, scale:  2 }).default('0').notNull(),
	totalAmount: numeric("total_amount", { precision: 15, scale:  2 }).default('0').notNull(),
	notes: text(),
	createdBy: uuid("created_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	customerId: uuid("customer_id"),
}, (table) => [
	index("idx_quotations_date").using("btree", table.date.asc().nullsLast().op("date_ops")),
	index("idx_quotations_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [users.id],
			name: "quotations_created_by_fkey"
		}),
	foreignKey({
			columns: [table.customerId],
			foreignColumns: [customers.id],
			name: "quotations_customer_id_fkey"
		}),
	unique("quotations_quotation_no_key").on(table.quotationNo),
	pgPolicy("Authenticated users can view quotations", { as: "permissive", for: "select", to: ["public"], using: sql`has_any_role(auth.uid())` }),
	pgPolicy("Admin/Staff can manage quotations", { as: "permissive", for: "all", to: ["public"] }),
	check("quotations_status_check", sql`status = ANY (ARRAY['DRAFT'::text, 'SENT'::text, 'ACCEPTED'::text, 'REJECTED'::text, 'EXPIRED'::text, 'CONVERTED'::text])`),
]);

export const customers = pgTable("customers", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	name: text().notNull(),
	email: text(),
	phone: text(),
	address: text(),
	paymentTerms: text("payment_terms").default('30 days'),
	notes: text(),
	active: boolean().default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	pgPolicy("Authenticated users can view customers", { as: "permissive", for: "select", to: ["public"], using: sql`has_any_role(auth.uid())` }),
	pgPolicy("Admin/Staff can manage customers", { as: "permissive", for: "all", to: ["public"] }),
]);

export const salesInvoices = pgTable("sales_invoices", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	invoiceNo: text("invoice_no").notNull(),
	quotationId: uuid("quotation_id"),
	challanId: uuid("challan_id"),
	customerName: text("customer_name").notNull(),
	customerEmail: text("customer_email"),
	customerPhone: text("customer_phone"),
	date: date().default(sql`CURRENT_DATE`).notNull(),
	dueDate: date("due_date"),
	status: text().default('DRAFT').notNull(),
	subtotal: numeric({ precision: 15, scale:  2 }).default('0').notNull(),
	taxAmount: numeric("tax_amount", { precision: 15, scale:  2 }).default('0').notNull(),
	totalAmount: numeric("total_amount", { precision: 15, scale:  2 }).default('0').notNull(),
	amountPaid: numeric("amount_paid", { precision: 15, scale:  2 }).default('0').notNull(),
	notes: text(),
	createdBy: uuid("created_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	customerId: uuid("customer_id"),
}, (table) => [
	index("idx_sales_invoices_date").using("btree", table.date.asc().nullsLast().op("date_ops")),
	index("idx_sales_invoices_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.challanId],
			foreignColumns: [deliveryChallans.id],
			name: "sales_invoices_challan_id_fkey"
		}),
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [users.id],
			name: "sales_invoices_created_by_fkey"
		}),
	foreignKey({
			columns: [table.customerId],
			foreignColumns: [customers.id],
			name: "sales_invoices_customer_id_fkey"
		}),
	foreignKey({
			columns: [table.quotationId],
			foreignColumns: [quotations.id],
			name: "sales_invoices_quotation_id_fkey"
		}),
	unique("sales_invoices_invoice_no_key").on(table.invoiceNo),
	pgPolicy("Authenticated users can view invoices", { as: "permissive", for: "select", to: ["public"], using: sql`has_any_role(auth.uid())` }),
	pgPolicy("Admin/Staff can manage invoices", { as: "permissive", for: "all", to: ["public"] }),
	check("sales_invoices_status_check", sql`status = ANY (ARRAY['DRAFT'::text, 'SENT'::text, 'PAID'::text, 'PARTIAL'::text, 'OVERDUE'::text, 'CANCELLED'::text])`),
]);

export const suppliers = pgTable("suppliers", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	name: text().notNull(),
	email: text(),
	phone: text(),
	address: text(),
	paymentTerms: text("payment_terms").default('30 days'),
	notes: text(),
	active: boolean().default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	pgPolicy("Authenticated users can view suppliers", { as: "permissive", for: "select", to: ["public"], using: sql`has_any_role(auth.uid())` }),
	pgPolicy("Admin/Staff can manage suppliers", { as: "permissive", for: "all", to: ["public"] }),
]);

export const customerSupplierLinks = pgTable("customer_supplier_links", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	customerId: uuid("customer_id").notNull(),
	supplierId: uuid("supplier_id").notNull(),
	relationshipType: text("relationship_type").default('related'),
	notes: text(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.customerId],
			foreignColumns: [customers.id],
			name: "customer_supplier_links_customer_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.supplierId],
			foreignColumns: [suppliers.id],
			name: "customer_supplier_links_supplier_id_fkey"
		}).onDelete("cascade"),
	unique("customer_supplier_links_customer_id_supplier_id_key").on(table.customerId, table.supplierId),
	pgPolicy("Users can view all links", { as: "permissive", for: "select", to: ["authenticated"], using: sql`true` }),
	pgPolicy("Staff can manage links", { as: "permissive", for: "all", to: ["authenticated"] }),
]);

export const productSupplierRates = pgTable("product_supplier_rates", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	productId: uuid("product_id").notNull(),
	supplierId: uuid("supplier_id").notNull(),
	unitPrice: numeric("unit_price").default('0').notNull(),
	leadTimeDays: integer("lead_time_days"),
	notes: text(),
	isPreferred: boolean("is_preferred").default(false).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.productId],
			foreignColumns: [products.id],
			name: "product_supplier_rates_product_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.supplierId],
			foreignColumns: [suppliers.id],
			name: "product_supplier_rates_supplier_id_fkey"
		}).onDelete("cascade"),
	unique("product_supplier_rates_product_id_supplier_id_key").on(table.productId, table.supplierId),
	pgPolicy("Authenticated users can view product supplier rates", { as: "permissive", for: "select", to: ["public"], using: sql`has_any_role(auth.uid())` }),
	pgPolicy("Admin/Staff can manage product supplier rates", { as: "permissive", for: "all", to: ["public"] }),
]);

export const inventoryTransactions = pgTable("inventory_transactions", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	productId: uuid("product_id").notNull(),
	batchId: uuid("batch_id"),
	type: text().notNull(),
	quantity: numeric({ precision: 15, scale:  2 }).notNull(),
	unitPrice: numeric("unit_price", { precision: 15, scale:  2 }).notNull(),
	taxId: uuid("tax_id"),
	taxRate: numeric("tax_rate", { precision: 5, scale:  2 }).default('0').notNull(),
	taxAmount: numeric("tax_amount", { precision: 15, scale:  2 }).default('0').notNull(),
	netAmount: numeric("net_amount", { precision: 15, scale:  2 }).default('0').notNull(),
	totalAmount: numeric("total_amount", { precision: 15, scale:  2 }).default('0').notNull(),
	date: date().default(sql`CURRENT_DATE`).notNull(),
	reference: text(),
	createdBy: uuid("created_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	supplierId: uuid("supplier_id"),
	poId: uuid("po_id"),
}, (table) => [
	index("idx_inventory_transactions_date").using("btree", table.date.asc().nullsLast().op("date_ops")),
	index("idx_inventory_transactions_product").using("btree", table.productId.asc().nullsLast().op("uuid_ops")),
	index("idx_inventory_transactions_type").using("btree", table.type.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.batchId],
			foreignColumns: [batches.id],
			name: "inventory_transactions_batch_id_fkey"
		}),
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [users.id],
			name: "inventory_transactions_created_by_fkey"
		}),
	foreignKey({
			columns: [table.poId],
			foreignColumns: [purchaseOrders.id],
			name: "inventory_transactions_po_id_fkey"
		}),
	foreignKey({
			columns: [table.productId],
			foreignColumns: [products.id],
			name: "inventory_transactions_product_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.supplierId],
			foreignColumns: [suppliers.id],
			name: "inventory_transactions_supplier_id_fkey"
		}),
	foreignKey({
			columns: [table.taxId],
			foreignColumns: [taxes.id],
			name: "inventory_transactions_tax_id_fkey"
		}),
	pgPolicy("Authenticated users can view transactions", { as: "permissive", for: "select", to: ["public"], using: sql`has_any_role(auth.uid())` }),
	pgPolicy("Admin/Staff can manage transactions", { as: "permissive", for: "all", to: ["public"] }),
	check("inventory_transactions_type_check", sql`type = ANY (ARRAY['IN'::text, 'OUT'::text, 'DAMAGE'::text, 'LOSS'::text, 'RETURN_SALE'::text])`),
]);

export const purchaseOrders = pgTable("purchase_orders", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	poNumber: text("po_number").notNull(),
	supplierId: uuid("supplier_id"),
	supplierName: text("supplier_name").notNull(),
	date: date().default(sql`CURRENT_DATE`).notNull(),
	expectedDate: date("expected_date"),
	status: text().default('DRAFT').notNull(),
	subtotal: numeric().default('0').notNull(),
	taxAmount: numeric("tax_amount").default('0').notNull(),
	totalAmount: numeric("total_amount").default('0').notNull(),
	notes: text(),
	createdBy: uuid("created_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.supplierId],
			foreignColumns: [suppliers.id],
			name: "purchase_orders_supplier_id_fkey"
		}),
	unique("purchase_orders_po_number_key").on(table.poNumber),
	pgPolicy("Authenticated users can view purchase orders", { as: "permissive", for: "select", to: ["public"], using: sql`has_any_role(auth.uid())` }),
	pgPolicy("Admin/Staff can manage purchase orders", { as: "permissive", for: "all", to: ["public"] }),
	check("purchase_orders_status_check", sql`status = ANY (ARRAY['DRAFT'::text, 'SENT'::text, 'CONFIRMED'::text, 'RECEIVED'::text, 'CANCELLED'::text])`),
]);

export const purchaseOrderItems = pgTable("purchase_order_items", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	poId: uuid("po_id").notNull(),
	productId: uuid("product_id").notNull(),
	quantity: numeric().notNull(),
	unitPrice: numeric("unit_price").notNull(),
	taxId: uuid("tax_id"),
	taxRate: numeric("tax_rate").default('0').notNull(),
	taxAmount: numeric("tax_amount").default('0').notNull(),
	netAmount: numeric("net_amount").default('0').notNull(),
	totalAmount: numeric("total_amount").default('0').notNull(),
}, (table) => [
	foreignKey({
			columns: [table.poId],
			foreignColumns: [purchaseOrders.id],
			name: "purchase_order_items_po_id_fkey"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.productId],
			foreignColumns: [products.id],
			name: "purchase_order_items_product_id_fkey"
		}),
	foreignKey({
			columns: [table.taxId],
			foreignColumns: [taxes.id],
			name: "purchase_order_items_tax_id_fkey"
		}),
	pgPolicy("Authenticated users can view PO items", { as: "permissive", for: "select", to: ["public"], using: sql`has_any_role(auth.uid())` }),
	pgPolicy("Admin/Staff can manage PO items", { as: "permissive", for: "all", to: ["public"] }),
]);

export const productImages = pgTable("product_images", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	productId: uuid("product_id").notNull(),
	filePath: text("file_path").notNull(),
	fileName: text("file_name").notNull(),
	isPrimary: boolean("is_primary").default(false).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.productId],
			foreignColumns: [products.id],
			name: "product_images_product_id_fkey"
		}).onDelete("cascade"),
	pgPolicy("Authenticated users can view product images", { as: "permissive", for: "select", to: ["public"], using: sql`has_any_role(auth.uid())` }),
	pgPolicy("Admin/Staff can manage product images", { as: "permissive", for: "all", to: ["public"] }),
]);

export const poDocuments = pgTable("po_documents", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	poId: uuid("po_id").notNull(),
	filePath: text("file_path").notNull(),
	fileName: text("file_name").notNull(),
	fileType: text("file_type"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	createdBy: uuid("created_by"),
}, (table) => [
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [users.id],
			name: "po_documents_created_by_fkey"
		}),
	foreignKey({
			columns: [table.poId],
			foreignColumns: [purchaseOrders.id],
			name: "po_documents_po_id_fkey"
		}).onDelete("cascade"),
	pgPolicy("Authenticated users can view PO documents", { as: "permissive", for: "select", to: ["public"], using: sql`has_any_role(auth.uid())` }),
	pgPolicy("Admin/Staff can manage PO documents", { as: "permissive", for: "all", to: ["public"] }),
]);

export const invoiceDocuments = pgTable("invoice_documents", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	invoiceId: uuid("invoice_id").notNull(),
	filePath: text("file_path").notNull(),
	fileName: text("file_name").notNull(),
	fileType: text("file_type"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	createdBy: uuid("created_by"),
}, (table) => [
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [users.id],
			name: "invoice_documents_created_by_fkey"
		}),
	foreignKey({
			columns: [table.invoiceId],
			foreignColumns: [salesInvoices.id],
			name: "invoice_documents_invoice_id_fkey"
		}).onDelete("cascade"),
	pgPolicy("Authenticated users can view invoice documents", { as: "permissive", for: "select", to: ["public"], using: sql`has_any_role(auth.uid())` }),
	pgPolicy("Admin/Staff can manage invoice documents", { as: "permissive", for: "all", to: ["public"] }),
]);

export const deliveryChallans = pgTable("delivery_challans", {
	id: uuid().defaultRandom().primaryKey().notNull(),
	challanNo: text("challan_no").notNull(),
	quotationId: uuid("quotation_id"),
	customerName: text("customer_name").notNull(),
	customerAddress: text("customer_address"),
	date: date().default(sql`CURRENT_DATE`).notNull(),
	status: text().default('DRAFT').notNull(),
	notes: text(),
	createdBy: uuid("created_by"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	customerId: uuid("customer_id"),
	inventoryProcessed: boolean("inventory_processed").default(false).notNull(),
}, (table) => [
	index("idx_delivery_challans_status").using("btree", table.status.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.createdBy],
			foreignColumns: [users.id],
			name: "delivery_challans_created_by_fkey"
		}),
	foreignKey({
			columns: [table.customerId],
			foreignColumns: [customers.id],
			name: "delivery_challans_customer_id_fkey"
		}),
	foreignKey({
			columns: [table.quotationId],
			foreignColumns: [quotations.id],
			name: "delivery_challans_quotation_id_fkey"
		}),
	unique("delivery_challans_challan_no_key").on(table.challanNo),
	pgPolicy("Authenticated users can view challans", { as: "permissive", for: "select", to: ["public"], using: sql`has_any_role(auth.uid())` }),
	pgPolicy("Admin/Staff can manage challans", { as: "permissive", for: "all", to: ["public"] }),
	check("delivery_challans_status_check", sql`status = ANY (ARRAY['DRAFT'::text, 'DISPATCHED'::text, 'DELIVERED'::text, 'CANCELLED'::text, 'INVOICED'::text])`),
]);
