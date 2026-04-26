-- Create customers table
CREATE TABLE public.customers (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  address TEXT,
  payment_terms TEXT DEFAULT '30 days',
  notes TEXT,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create suppliers table
CREATE TABLE public.suppliers (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  address TEXT,
  payment_terms TEXT DEFAULT '30 days',
  notes TEXT,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for customers
CREATE POLICY "Authenticated users can view customers"
ON public.customers
FOR SELECT
USING (has_any_role(auth.uid()));

CREATE POLICY "Admin/Staff can manage customers"
ON public.customers
FOR ALL
USING (has_write_access(auth.uid()));

-- Create RLS policies for suppliers
CREATE POLICY "Authenticated users can view suppliers"
ON public.suppliers
FOR SELECT
USING (has_any_role(auth.uid()));

CREATE POLICY "Admin/Staff can manage suppliers"
ON public.suppliers
FOR ALL
USING (has_write_access(auth.uid()));

-- Add foreign keys to quotations, delivery_challans, sales_invoices for customer reference
ALTER TABLE public.quotations ADD COLUMN customer_id UUID REFERENCES public.customers(id);
ALTER TABLE public.delivery_challans ADD COLUMN customer_id UUID REFERENCES public.customers(id);
ALTER TABLE public.sales_invoices ADD COLUMN customer_id UUID REFERENCES public.customers(id);

-- Add supplier reference to inventory_transactions for purchases
ALTER TABLE public.inventory_transactions ADD COLUMN supplier_id UUID REFERENCES public.suppliers(id);

-- Create triggers for updated_at
CREATE TRIGGER update_customers_updated_at
BEFORE UPDATE ON public.customers
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_suppliers_updated_at
BEFORE UPDATE ON public.suppliers
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();