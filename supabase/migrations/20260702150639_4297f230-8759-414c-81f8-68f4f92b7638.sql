
-- Attach escalation-prevention triggers to profiles
DROP TRIGGER IF EXISTS profiles_prevent_insert_escalation ON public.profiles;
CREATE TRIGGER profiles_prevent_insert_escalation
  BEFORE INSERT ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_profile_insert_escalation();

DROP TRIGGER IF EXISTS profiles_prevent_update_escalation ON public.profiles;
CREATE TRIGGER profiles_prevent_update_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_profile_privilege_escalation();

-- Remove ability for users to update user_planes (downgrade to free). Only service_role via Stripe webhooks may change plans.
DROP POLICY IF EXISTS "Users can update own plan to free only" ON public.user_planes;
