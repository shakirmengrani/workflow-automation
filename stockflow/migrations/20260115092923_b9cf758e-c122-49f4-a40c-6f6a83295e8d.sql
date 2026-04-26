-- Create product_supplier_rates table for multiple suppliers with rates per product
CREATE TABLE public.product_supplier_rates (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  supplier_id UUID NOT NULL REFERENCES public.suppliers(id) ON DELETE CASCADE,
  unit_price NUMERIC NOT NULL DEFAULT 0,
  lead_time_days INTEGER,
  notes TEXT,
  is_preferred BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(product_id, supplier_id)
);

-- Enable RLS
ALTER TABLE public.product_supplier_rates ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Authenticated users can view product supplier rates"
ON public.product_supplier_rates
FOR SELECT
USING (has_any_role(auth.uid()));

CREATE POLICY "Admin/Staff can manage product supplier rates"
ON public.product_supplier_rates
FOR ALL
USING (has_write_access(auth.uid()));

-- Create trigger for updated_at
CREATE TRIGGER update_product_supplier_rates_updated_at
BEFORE UPDATE ON public.product_supplier_rates
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();