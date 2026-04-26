import { relations } from "drizzle-orm/relations";
import { usersInAuth, profiles, userRoles, accounts, taxes, products, batches, quotationItems, quotations, deliveryChallans, deliveryChallanItems, salesInvoices, salesInvoiceItems, journalEntries, journalLines, customers, customerSupplierLinks, suppliers, productSupplierRates, inventoryTransactions, purchaseOrders, purchaseOrderItems, productImages, poDocuments, invoiceDocuments } from "./schema";

export const profilesRelations = relations(profiles, ({one}) => ({
	usersInAuth: one(usersInAuth, {
		fields: [profiles.id],
		references: [usersInAuth.id]
	}),
}));

export const usersInAuthRelations = relations(usersInAuth, ({many}) => ({
	profiles: many(profiles),
	userRoles: many(userRoles),
	journalEntries: many(journalEntries),
	quotations: many(quotations),
	salesInvoices: many(salesInvoices),
	inventoryTransactions: many(inventoryTransactions),
	poDocuments: many(poDocuments),
	invoiceDocuments: many(invoiceDocuments),
	deliveryChallans: many(deliveryChallans),
}));

export const userRolesRelations = relations(userRoles, ({one}) => ({
	usersInAuth: one(usersInAuth, {
		fields: [userRoles.userId],
		references: [usersInAuth.id]
	}),
}));

export const accountsRelations = relations(accounts, ({one, many}) => ({
	account: one(accounts, {
		fields: [accounts.parentId],
		references: [accounts.id],
		relationName: "accounts_parentId_accounts_id"
	}),
	accounts: many(accounts, {
		relationName: "accounts_parentId_accounts_id"
	}),
	taxes: many(taxes),
	journalLines: many(journalLines),
}));

export const taxesRelations = relations(taxes, ({one, many}) => ({
	account: one(accounts, {
		fields: [taxes.accountId],
		references: [accounts.id]
	}),
	quotationItems: many(quotationItems),
	salesInvoiceItems: many(salesInvoiceItems),
	inventoryTransactions: many(inventoryTransactions),
	purchaseOrderItems: many(purchaseOrderItems),
}));

export const batchesRelations = relations(batches, ({one, many}) => ({
	product: one(products, {
		fields: [batches.productId],
		references: [products.id]
	}),
	inventoryTransactions: many(inventoryTransactions),
}));

export const productsRelations = relations(products, ({many}) => ({
	batches: many(batches),
	quotationItems: many(quotationItems),
	deliveryChallanItems: many(deliveryChallanItems),
	salesInvoiceItems: many(salesInvoiceItems),
	productSupplierRates: many(productSupplierRates),
	inventoryTransactions: many(inventoryTransactions),
	purchaseOrderItems: many(purchaseOrderItems),
	productImages: many(productImages),
}));

export const quotationItemsRelations = relations(quotationItems, ({one}) => ({
	product: one(products, {
		fields: [quotationItems.productId],
		references: [products.id]
	}),
	quotation: one(quotations, {
		fields: [quotationItems.quotationId],
		references: [quotations.id]
	}),
	tax: one(taxes, {
		fields: [quotationItems.taxId],
		references: [taxes.id]
	}),
}));

export const quotationsRelations = relations(quotations, ({one, many}) => ({
	quotationItems: many(quotationItems),
	usersInAuth: one(usersInAuth, {
		fields: [quotations.createdBy],
		references: [usersInAuth.id]
	}),
	customer: one(customers, {
		fields: [quotations.customerId],
		references: [customers.id]
	}),
	salesInvoices: many(salesInvoices),
	deliveryChallans: many(deliveryChallans),
}));

export const deliveryChallanItemsRelations = relations(deliveryChallanItems, ({one}) => ({
	deliveryChallan: one(deliveryChallans, {
		fields: [deliveryChallanItems.challanId],
		references: [deliveryChallans.id]
	}),
	product: one(products, {
		fields: [deliveryChallanItems.productId],
		references: [products.id]
	}),
}));

export const deliveryChallansRelations = relations(deliveryChallans, ({one, many}) => ({
	deliveryChallanItems: many(deliveryChallanItems),
	salesInvoices: many(salesInvoices),
	usersInAuth: one(usersInAuth, {
		fields: [deliveryChallans.createdBy],
		references: [usersInAuth.id]
	}),
	customer: one(customers, {
		fields: [deliveryChallans.customerId],
		references: [customers.id]
	}),
	quotation: one(quotations, {
		fields: [deliveryChallans.quotationId],
		references: [quotations.id]
	}),
}));

export const salesInvoiceItemsRelations = relations(salesInvoiceItems, ({one}) => ({
	salesInvoice: one(salesInvoices, {
		fields: [salesInvoiceItems.invoiceId],
		references: [salesInvoices.id]
	}),
	product: one(products, {
		fields: [salesInvoiceItems.productId],
		references: [products.id]
	}),
	tax: one(taxes, {
		fields: [salesInvoiceItems.taxId],
		references: [taxes.id]
	}),
}));

export const salesInvoicesRelations = relations(salesInvoices, ({one, many}) => ({
	salesInvoiceItems: many(salesInvoiceItems),
	deliveryChallan: one(deliveryChallans, {
		fields: [salesInvoices.challanId],
		references: [deliveryChallans.id]
	}),
	usersInAuth: one(usersInAuth, {
		fields: [salesInvoices.createdBy],
		references: [usersInAuth.id]
	}),
	customer: one(customers, {
		fields: [salesInvoices.customerId],
		references: [customers.id]
	}),
	quotation: one(quotations, {
		fields: [salesInvoices.quotationId],
		references: [quotations.id]
	}),
	invoiceDocuments: many(invoiceDocuments),
}));

export const journalEntriesRelations = relations(journalEntries, ({one, many}) => ({
	usersInAuth: one(usersInAuth, {
		fields: [journalEntries.createdBy],
		references: [usersInAuth.id]
	}),
	journalLines: many(journalLines),
}));

export const journalLinesRelations = relations(journalLines, ({one}) => ({
	account: one(accounts, {
		fields: [journalLines.accountId],
		references: [accounts.id]
	}),
	journalEntry: one(journalEntries, {
		fields: [journalLines.journalId],
		references: [journalEntries.id]
	}),
}));

export const customersRelations = relations(customers, ({many}) => ({
	quotations: many(quotations),
	salesInvoices: many(salesInvoices),
	customerSupplierLinks: many(customerSupplierLinks),
	deliveryChallans: many(deliveryChallans),
}));

export const customerSupplierLinksRelations = relations(customerSupplierLinks, ({one}) => ({
	customer: one(customers, {
		fields: [customerSupplierLinks.customerId],
		references: [customers.id]
	}),
	supplier: one(suppliers, {
		fields: [customerSupplierLinks.supplierId],
		references: [suppliers.id]
	}),
}));

export const suppliersRelations = relations(suppliers, ({many}) => ({
	customerSupplierLinks: many(customerSupplierLinks),
	productSupplierRates: many(productSupplierRates),
	inventoryTransactions: many(inventoryTransactions),
	purchaseOrders: many(purchaseOrders),
}));

export const productSupplierRatesRelations = relations(productSupplierRates, ({one}) => ({
	product: one(products, {
		fields: [productSupplierRates.productId],
		references: [products.id]
	}),
	supplier: one(suppliers, {
		fields: [productSupplierRates.supplierId],
		references: [suppliers.id]
	}),
}));

export const inventoryTransactionsRelations = relations(inventoryTransactions, ({one}) => ({
	batch: one(batches, {
		fields: [inventoryTransactions.batchId],
		references: [batches.id]
	}),
	usersInAuth: one(usersInAuth, {
		fields: [inventoryTransactions.createdBy],
		references: [usersInAuth.id]
	}),
	purchaseOrder: one(purchaseOrders, {
		fields: [inventoryTransactions.poId],
		references: [purchaseOrders.id]
	}),
	product: one(products, {
		fields: [inventoryTransactions.productId],
		references: [products.id]
	}),
	supplier: one(suppliers, {
		fields: [inventoryTransactions.supplierId],
		references: [suppliers.id]
	}),
	tax: one(taxes, {
		fields: [inventoryTransactions.taxId],
		references: [taxes.id]
	}),
}));

export const purchaseOrdersRelations = relations(purchaseOrders, ({one, many}) => ({
	inventoryTransactions: many(inventoryTransactions),
	supplier: one(suppliers, {
		fields: [purchaseOrders.supplierId],
		references: [suppliers.id]
	}),
	purchaseOrderItems: many(purchaseOrderItems),
	poDocuments: many(poDocuments),
}));

export const purchaseOrderItemsRelations = relations(purchaseOrderItems, ({one}) => ({
	purchaseOrder: one(purchaseOrders, {
		fields: [purchaseOrderItems.poId],
		references: [purchaseOrders.id]
	}),
	product: one(products, {
		fields: [purchaseOrderItems.productId],
		references: [products.id]
	}),
	tax: one(taxes, {
		fields: [purchaseOrderItems.taxId],
		references: [taxes.id]
	}),
}));

export const productImagesRelations = relations(productImages, ({one}) => ({
	product: one(products, {
		fields: [productImages.productId],
		references: [products.id]
	}),
}));

export const poDocumentsRelations = relations(poDocuments, ({one}) => ({
	usersInAuth: one(usersInAuth, {
		fields: [poDocuments.createdBy],
		references: [usersInAuth.id]
	}),
	purchaseOrder: one(purchaseOrders, {
		fields: [poDocuments.poId],
		references: [purchaseOrders.id]
	}),
}));

export const invoiceDocumentsRelations = relations(invoiceDocuments, ({one}) => ({
	usersInAuth: one(usersInAuth, {
		fields: [invoiceDocuments.createdBy],
		references: [usersInAuth.id]
	}),
	salesInvoice: one(salesInvoices, {
		fields: [invoiceDocuments.invoiceId],
		references: [salesInvoices.id]
	}),
}));