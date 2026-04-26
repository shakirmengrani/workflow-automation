-- Create role enum
CREATE TYPE public.app_role AS ENUM ('admin', 'staff', 'viewer');

-- Create profiles table
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create user_roles table (separate from profiles for security)
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role app_role NOT NULL DEFAULT 'viewer',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

-- Products table
CREATE TABLE public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  sku TEXT,
  unit_of_measure TEXT NOT NULL,
  cost_price DECIMAL(15,2) NOT NULL DEFAULT 0,
  sale_price DECIMAL(15,2) NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Accounts (Chart of Accounts)
CREATE TABLE public.accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('ASSET', 'LIABILITY', 'EQUITY', 'REVENUE', 'EXPENSE')),
  balance DECIMAL(15,2) NOT NULL DEFAULT 0,
  parent_id UUID REFERENCES public.accounts(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Taxes
CREATE TABLE public.taxes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  rate DECIMAL(5,2) NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('PURCHASE', 'SALES', 'BOTH')),
  account_id UUID REFERENCES public.accounts(id),
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Batches (optional tracking)
CREATE TABLE public.batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID REFERENCES public.products(id) ON DELETE CASCADE NOT NULL,
  quantity DECIMAL(15,2) NOT NULL DEFAULT 0,
  purchase_date DATE NOT NULL DEFAULT CURRENT_DATE,
  expiry_date DATE,
  cost_price DECIMAL(15,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Inventory Transactions
CREATE TABLE public.inventory_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID REFERENCES public.products(id) ON DELETE CASCADE NOT NULL,
  batch_id UUID REFERENCES public.batches(id),
  type TEXT NOT NULL CHECK (type IN ('IN', 'OUT', 'DAMAGE', 'LOSS', 'RETURN_SALE')),
  quantity DECIMAL(15,2) NOT NULL,
  unit_price DECIMAL(15,2) NOT NULL,
  tax_id UUID REFERENCES public.taxes(id),
  tax_rate DECIMAL(5,2) NOT NULL DEFAULT 0,
  tax_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  net_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  total_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  reference TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Quotations
CREATE TABLE public.quotations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quotation_no TEXT NOT NULL UNIQUE,
  customer_name TEXT NOT NULL,
  customer_email TEXT,
  customer_phone TEXT,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  valid_until DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'SENT', 'ACCEPTED', 'REJECTED', 'EXPIRED', 'CONVERTED')),
  subtotal DECIMAL(15,2) NOT NULL DEFAULT 0,
  tax_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  total_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Quotation Items
CREATE TABLE public.quotation_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quotation_id UUID REFERENCES public.quotations(id) ON DELETE CASCADE NOT NULL,
  product_id UUID REFERENCES public.products(id) NOT NULL,
  quantity DECIMAL(15,2) NOT NULL,
  unit_price DECIMAL(15,2) NOT NULL,
  tax_id UUID REFERENCES public.taxes(id),
  tax_rate DECIMAL(5,2) NOT NULL DEFAULT 0,
  tax_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  net_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  total_amount DECIMAL(15,2) NOT NULL DEFAULT 0
);

-- Delivery Challans
CREATE TABLE public.delivery_challans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  challan_no TEXT NOT NULL UNIQUE,
  quotation_id UUID REFERENCES public.quotations(id),
  customer_name TEXT NOT NULL,
  customer_address TEXT,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'DELIVERED', 'CANCELLED', 'INVOICED')),
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Delivery Challan Items
CREATE TABLE public.delivery_challan_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  challan_id UUID REFERENCES public.delivery_challans(id) ON DELETE CASCADE NOT NULL,
  product_id UUID REFERENCES public.products(id) NOT NULL,
  quantity DECIMAL(15,2) NOT NULL
);

-- Sales Invoices
CREATE TABLE public.sales_invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_no TEXT NOT NULL UNIQUE,
  quotation_id UUID REFERENCES public.quotations(id),
  challan_id UUID REFERENCES public.delivery_challans(id),
  customer_name TEXT NOT NULL,
  customer_email TEXT,
  customer_phone TEXT,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  due_date DATE,
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'SENT', 'PAID', 'PARTIAL', 'OVERDUE', 'CANCELLED')),
  subtotal DECIMAL(15,2) NOT NULL DEFAULT 0,
  tax_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  total_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  amount_paid DECIMAL(15,2) NOT NULL DEFAULT 0,
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Sales Invoice Items
CREATE TABLE public.sales_invoice_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID REFERENCES public.sales_invoices(id) ON DELETE CASCADE NOT NULL,
  product_id UUID REFERENCES public.products(id) NOT NULL,
  quantity DECIMAL(15,2) NOT NULL,
  unit_price DECIMAL(15,2) NOT NULL,
  tax_id UUID REFERENCES public.taxes(id),
  tax_rate DECIMAL(5,2) NOT NULL DEFAULT 0,
  tax_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  net_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  total_amount DECIMAL(15,2) NOT NULL DEFAULT 0
);

-- Journal Entries
CREATE TABLE public.journal_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  description TEXT NOT NULL,
  reference TEXT,
  source_type TEXT,
  source_id UUID,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Journal Lines
CREATE TABLE public.journal_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  journal_id UUID REFERENCES public.journal_entries(id) ON DELETE CASCADE NOT NULL,
  account_id UUID REFERENCES public.accounts(id) NOT NULL,
  debit DECIMAL(15,2) NOT NULL DEFAULT 0,
  credit DECIMAL(15,2) NOT NULL DEFAULT 0
);

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.taxes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotation_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_challans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_challan_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_invoice_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.journal_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.journal_lines ENABLE ROW LEVEL SECURITY;

-- Security definer function to check roles (prevents RLS recursion)
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

-- Function to check if user has any role (authenticated)
CREATE OR REPLACE FUNCTION public.has_any_role(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = _user_id
  )
$$;

-- Function to check write access (admin or staff)
CREATE OR REPLACE FUNCTION public.has_write_access(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role IN ('admin', 'staff')
  )
$$;

-- Profiles RLS policies
CREATE POLICY "Users can view own profile" ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Admins can view all profiles" ON public.profiles FOR SELECT USING (public.has_role(auth.uid(), 'admin'));

-- User roles RLS policies
CREATE POLICY "Users can view own roles" ON public.user_roles FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Admins can manage all roles" ON public.user_roles FOR ALL USING (public.has_role(auth.uid(), 'admin'));

-- Products RLS policies (all authenticated can read, admin/staff can write)
CREATE POLICY "Authenticated users can view products" ON public.products FOR SELECT USING (public.has_any_role(auth.uid()));
CREATE POLICY "Admin/Staff can manage products" ON public.products FOR ALL USING (public.has_write_access(auth.uid()));

-- Accounts RLS policies
CREATE POLICY "Authenticated users can view accounts" ON public.accounts FOR SELECT USING (public.has_any_role(auth.uid()));
CREATE POLICY "Admin/Staff can manage accounts" ON public.accounts FOR ALL USING (public.has_write_access(auth.uid()));

-- Taxes RLS policies
CREATE POLICY "Authenticated users can view taxes" ON public.taxes FOR SELECT USING (public.has_any_role(auth.uid()));
CREATE POLICY "Admin can manage taxes" ON public.taxes FOR ALL USING (public.has_role(auth.uid(), 'admin'));

-- Batches RLS policies
CREATE POLICY "Authenticated users can view batches" ON public.batches FOR SELECT USING (public.has_any_role(auth.uid()));
CREATE POLICY "Admin/Staff can manage batches" ON public.batches FOR ALL USING (public.has_write_access(auth.uid()));

-- Inventory transactions RLS policies
CREATE POLICY "Authenticated users can view transactions" ON public.inventory_transactions FOR SELECT USING (public.has_any_role(auth.uid()));
CREATE POLICY "Admin/Staff can manage transactions" ON public.inventory_transactions FOR ALL USING (public.has_write_access(auth.uid()));

-- Quotations RLS policies
CREATE POLICY "Authenticated users can view quotations" ON public.quotations FOR SELECT USING (public.has_any_role(auth.uid()));
CREATE POLICY "Admin/Staff can manage quotations" ON public.quotations FOR ALL USING (public.has_write_access(auth.uid()));

-- Quotation items RLS policies
CREATE POLICY "Authenticated users can view quotation items" ON public.quotation_items FOR SELECT USING (public.has_any_role(auth.uid()));
CREATE POLICY "Admin/Staff can manage quotation items" ON public.quotation_items FOR ALL USING (public.has_write_access(auth.uid()));

-- Delivery challans RLS policies
CREATE POLICY "Authenticated users can view challans" ON public.delivery_challans FOR SELECT USING (public.has_any_role(auth.uid()));
CREATE POLICY "Admin/Staff can manage challans" ON public.delivery_challans FOR ALL USING (public.has_write_access(auth.uid()));

-- Delivery challan items RLS policies
CREATE POLICY "Authenticated users can view challan items" ON public.delivery_challan_items FOR SELECT USING (public.has_any_role(auth.uid()));
CREATE POLICY "Admin/Staff can manage challan items" ON public.delivery_challan_items FOR ALL USING (public.has_write_access(auth.uid()));

-- Sales invoices RLS policies
CREATE POLICY "Authenticated users can view invoices" ON public.sales_invoices FOR SELECT USING (public.has_any_role(auth.uid()));
CREATE POLICY "Admin/Staff can manage invoices" ON public.sales_invoices FOR ALL USING (public.has_write_access(auth.uid()));

-- Sales invoice items RLS policies
CREATE POLICY "Authenticated users can view invoice items" ON public.sales_invoice_items FOR SELECT USING (public.has_any_role(auth.uid()));
CREATE POLICY "Admin/Staff can manage invoice items" ON public.sales_invoice_items FOR ALL USING (public.has_write_access(auth.uid()));

-- Journal entries RLS policies
CREATE POLICY "Authenticated users can view journals" ON public.journal_entries FOR SELECT USING (public.has_any_role(auth.uid()));
CREATE POLICY "Admin/Staff can manage journals" ON public.journal_entries FOR ALL USING (public.has_write_access(auth.uid()));

-- Journal lines RLS policies
CREATE POLICY "Authenticated users can view journal lines" ON public.journal_lines FOR SELECT USING (public.has_any_role(auth.uid()));
CREATE POLICY "Admin/Staff can manage journal lines" ON public.journal_lines FOR ALL USING (public.has_write_access(auth.uid()));

-- Trigger to create profile and assign default role on user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (NEW.id, NEW.email, NEW.raw_user_meta_data ->> 'full_name');
  
  -- First user gets admin role, subsequent users get viewer role
  IF (SELECT COUNT(*) FROM public.user_roles) = 0 THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin');
  ELSE
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'viewer');
  END IF;
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Function to update timestamps
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Add updated_at triggers
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_products_updated_at BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_accounts_updated_at BEFORE UPDATE ON public.accounts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_taxes_updated_at BEFORE UPDATE ON public.taxes FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_quotations_updated_at BEFORE UPDATE ON public.quotations FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_delivery_challans_updated_at BEFORE UPDATE ON public.delivery_challans FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_sales_invoices_updated_at BEFORE UPDATE ON public.sales_invoices FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Function to calculate current stock for a product
CREATE OR REPLACE FUNCTION public.get_product_stock(p_product_id UUID)
RETURNS DECIMAL(15,2)
LANGUAGE sql
STABLE
AS $$
  SELECT COALESCE(
    SUM(
      CASE 
        WHEN type IN ('IN', 'RETURN_SALE') THEN quantity
        WHEN type IN ('OUT', 'DAMAGE', 'LOSS') THEN -quantity
        ELSE 0
      END
    ), 0
  )
  FROM public.inventory_transactions
  WHERE product_id = p_product_id
$$;

-- Function to generate next quotation number
CREATE OR REPLACE FUNCTION public.generate_quotation_no()
RETURNS TEXT
LANGUAGE sql
AS $$
  SELECT 'QT-' || LPAD((COALESCE(MAX(CAST(SUBSTRING(quotation_no FROM 4) AS INTEGER)), 0) + 1)::TEXT, 6, '0')
  FROM public.quotations
$$;

-- Function to generate next challan number
CREATE OR REPLACE FUNCTION public.generate_challan_no()
RETURNS TEXT
LANGUAGE sql
AS $$
  SELECT 'DC-' || LPAD((COALESCE(MAX(CAST(SUBSTRING(challan_no FROM 4) AS INTEGER)), 0) + 1)::TEXT, 6, '0')
  FROM public.delivery_challans
$$;

-- Function to generate next invoice number
CREATE OR REPLACE FUNCTION public.generate_invoice_no()
RETURNS TEXT
LANGUAGE sql
AS $$
  SELECT 'INV-' || LPAD((COALESCE(MAX(CAST(SUBSTRING(invoice_no FROM 5) AS INTEGER)), 0) + 1)::TEXT, 6, '0')
  FROM public.sales_invoices
$$;

-- Create indexes for better query performance
CREATE INDEX idx_products_active ON public.products(active);
CREATE INDEX idx_products_sku ON public.products(sku);
CREATE INDEX idx_inventory_transactions_product ON public.inventory_transactions(product_id);
CREATE INDEX idx_inventory_transactions_type ON public.inventory_transactions(type);
CREATE INDEX idx_inventory_transactions_date ON public.inventory_transactions(date);
CREATE INDEX idx_quotations_status ON public.quotations(status);
CREATE INDEX idx_quotations_date ON public.quotations(date);
CREATE INDEX idx_delivery_challans_status ON public.delivery_challans(status);
CREATE INDEX idx_sales_invoices_status ON public.sales_invoices(status);
CREATE INDEX idx_sales_invoices_date ON public.sales_invoices(date);
CREATE INDEX idx_journal_entries_date ON public.journal_entries(date);
CREATE INDEX idx_user_roles_user ON public.user_roles(user_id);

-- Insert default chart of accounts
INSERT INTO public.accounts (code, name, type) VALUES
  ('1010', 'Cash', 'ASSET'),
  ('1020', 'Bank Account', 'ASSET'),
  ('1030', 'Inventory', 'ASSET'),
  ('1100', 'Accounts Receivable', 'ASSET'),
  ('1110', 'Tax Receivable', 'ASSET'),
  ('2010', 'Accounts Payable', 'LIABILITY'),
  ('2020', 'Tax Payable', 'LIABILITY'),
  ('3010', 'Owner Equity', 'EQUITY'),
  ('4010', 'Sales Revenue', 'REVENUE'),
  ('5010', 'Cost of Goods Sold', 'EXPENSE'),
  ('5020', 'Purchase Expense', 'EXPENSE'),
  ('5030', 'Inventory Loss', 'EXPENSE'),
  ('5040', 'Damaged Goods Expense', 'EXPENSE');

-- Insert default taxes
INSERT INTO public.taxes (name, rate, type, account_id) VALUES
  ('GST 17%', 17.00, 'BOTH', (SELECT id FROM public.accounts WHERE code = '2020')),
  ('GST 5%', 5.00, 'SALES', (SELECT id FROM public.accounts WHERE code = '2020')),
  ('Import Duty 10%', 10.00, 'PURCHASE', (SELECT id FROM public.accounts WHERE code = '1110'));