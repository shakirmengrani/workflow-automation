ALTER TABLE public.delivery_challans
DROP CONSTRAINT delivery_challans_status_check;

ALTER TABLE public.delivery_challans
ADD CONSTRAINT delivery_challans_status_check
CHECK (status IN ('DRAFT', 'DISPATCHED', 'DELIVERED', 'CANCELLED', 'INVOICED'));
