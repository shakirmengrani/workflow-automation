-- Create function to update account balance when journal entries are created
CREATE OR REPLACE FUNCTION public.update_account_balance(p_account_id UUID, p_amount NUMERIC)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.accounts
  SET balance = balance + p_amount
  WHERE id = p_account_id;
END;
$$;