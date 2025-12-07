-- =====================================================
-- NUPI.ID PRODUCTION TRIGGERS
-- Auto-update timestamps & blockchain logging
-- =====================================================

-- =====================================================
-- FUNCTION: Auto-update updated_at timestamp
-- =====================================================
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Attach to tables with updated_at
DROP TRIGGER IF EXISTS trigger_profiles_updated_at ON public.profiles;
CREATE TRIGGER trigger_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS trigger_finance_updated_at ON public.finance_transactions;
CREATE TRIGGER trigger_finance_updated_at
  BEFORE UPDATE ON public.finance_transactions
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS trigger_inventory_updated_at ON public.inventory_items;
CREATE TRIGGER trigger_inventory_updated_at
  BEFORE UPDATE ON public.inventory_items
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

-- =====================================================
-- FUNCTION: Auto-update inventory stock on movement
-- =====================================================
CREATE OR REPLACE FUNCTION update_inventory_stock()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.tipe = 'masuk' THEN
    UPDATE public.inventory_items
    SET stok_saat_ini = stok_saat_ini + NEW.qty,
        updated_at = NOW()
    WHERE id = NEW.item_id;
  ELSIF NEW.tipe = 'keluar' THEN
    UPDATE public.inventory_items
    SET stok_saat_ini = GREATEST(stok_saat_ini - NEW.qty, 0),
        updated_at = NOW()
    WHERE id = NEW.item_id;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Attach to inventory_movements
DROP TRIGGER IF EXISTS trigger_update_stock ON public.inventory_movements;
CREATE TRIGGER trigger_update_stock
  AFTER INSERT ON public.inventory_movements
  FOR EACH ROW
  EXECUTE FUNCTION update_inventory_stock();

-- =====================================================
-- FUNCTION: Send low stock alert
-- =====================================================
CREATE OR REPLACE FUNCTION check_low_stock()
RETURNS TRIGGER AS $$
DECLARE
  v_alert_type TEXT;
BEGIN
  -- Check if stock is low or out
  IF NEW.stok_saat_ini = 0 THEN
    v_alert_type := 'out_of_stock';
  ELSIF NEW.stok_saat_ini <= NEW.stok_minimum THEN
    v_alert_type := 'low_stock';
  ELSE
    RETURN NEW;
  END IF;

  -- Insert alert (will be picked up by edge function)
  INSERT INTO public.stock_alerts (user_id, item_id, alert_type)
  VALUES (NEW.user_id, NEW.id, v_alert_type)
  ON CONFLICT DO NOTHING;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Attach to inventory_items
DROP TRIGGER IF EXISTS trigger_low_stock_alert ON public.inventory_items;
CREATE TRIGGER trigger_low_stock_alert
  AFTER INSERT OR UPDATE OF stok_saat_ini ON public.inventory_items
  FOR EACH ROW
  EXECUTE FUNCTION check_low_stock();

-- =====================================================
-- SUCCESS MESSAGE
-- =====================================================
DO $$
BEGIN
  RAISE NOTICE '✅ Production triggers created!';
  RAISE NOTICE '⚡ Auto-triggers enabled:';
  RAISE NOTICE '   - Auto-update timestamps';
  RAISE NOTICE '   - Auto-update inventory stock';
  RAISE NOTICE '   - Auto-send low stock alerts';
END $$;
