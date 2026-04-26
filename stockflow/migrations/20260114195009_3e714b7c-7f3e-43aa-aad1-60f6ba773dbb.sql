-- Create a linking table between customers and suppliers
CREATE TABLE public.customer_supplier_links (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  supplier_id UUID NOT NULL REFERENCES public.suppliers(id) ON DELETE CASCADE,
  relationship_type TEXT DEFAULT 'related',
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(customer_id, supplier_id)
);

-- Enable RLS
ALTER TABLE public.customer_supplier_links ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view all links"
ON public.customer_supplier_links
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Staff can manage links"
ON public.customer_supplier_links
FOR ALL
TO authenticated
USING (public.has_write_access(auth.uid()))
WITH CHECK (public.has_write_access(auth.uid()));