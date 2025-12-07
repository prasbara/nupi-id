-- ============================================
-- NUPI.ID - UMKM MODULE V3
-- Production-Ready Database Schema
-- ============================================
-- Date: December 7, 2025
-- Compatible with: PostgreSQL 14+, Supabase
-- Note: Run this FIRST before Distributor module
-- ============================================

-- Enable Required Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================
-- SECTION 1: CORE SHARED TABLE
-- ============================================

-- ============================================
-- 1.1 PROFILES (Shared by UMKM & Distributor)
-- ============================================

DROP TABLE IF EXISTS profiles CASCADE;

CREATE TABLE profiles (
  -- Primary Key
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  
  -- User Information
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255),
  phone VARCHAR(50),
  
  -- Business Type (CRITICAL for role separation)
  business_type VARCHAR(50) NOT NULL CHECK (business_type IN ('umkm', 'distributor')),
  
  -- Business Details
  business_name VARCHAR(255) NOT NULL,
  business_category VARCHAR(100),
  business_description TEXT,
  
  -- Location
  address TEXT,
  city VARCHAR(100),
  province VARCHAR(100),
  postal_code VARCHAR(10),
  country VARCHAR(50) DEFAULT 'Indonesia',
  
  -- Contact
  business_phone VARCHAR(50),
  business_email VARCHAR(255),
  website VARCHAR(255),
  
  -- Social Media
  instagram_handle VARCHAR(100),
  facebook_handle VARCHAR(100),
  tiktok_handle VARCHAR(100),
  
  -- Profile Media
  avatar_url TEXT,
  cover_photo_url TEXT,
  
  -- Verification & Status
  is_verified BOOLEAN DEFAULT FALSE,
  is_active BOOLEAN DEFAULT TRUE,
  kyc_status VARCHAR(50) DEFAULT 'PENDING' CHECK (kyc_status IN (
    'PENDING', 'SUBMITTED', 'VERIFIED', 'REJECTED'
  )),
  kyc_submitted_at TIMESTAMP WITH TIME ZONE,
  kyc_verified_at TIMESTAMP WITH TIME ZONE,
  
  -- Preferences
  language VARCHAR(10) DEFAULT 'id',
  timezone VARCHAR(50) DEFAULT 'Asia/Jakarta',
  currency VARCHAR(10) DEFAULT 'IDR',
  
  -- Metadata
  metadata JSONB DEFAULT '{}'::jsonb,
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  last_login_at TIMESTAMP WITH TIME ZONE,
  deleted_at TIMESTAMP WITH TIME ZONE
);

-- Indexes
CREATE INDEX idx_profiles_business_type ON profiles(business_type) WHERE deleted_at IS NULL;
CREATE INDEX idx_profiles_email ON profiles(email) WHERE deleted_at IS NULL;
CREATE INDEX idx_profiles_city ON profiles(city) WHERE deleted_at IS NULL;
CREATE INDEX idx_profiles_verified ON profiles(is_verified, is_active) WHERE deleted_at IS NULL;

COMMENT ON TABLE profiles IS 'Shared user profiles for both UMKM and Distributors';

-- ============================================
-- SECTION 2: UMKM-SPECIFIC TABLES
-- ============================================

-- ============================================
-- 2.1 UMKM_BUSINESS_INFO
-- ============================================

DROP TABLE IF EXISTS umkm_business_info CASCADE;

CREATE TABLE umkm_business_info (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES profiles(id) ON DELETE CASCADE,
  
  -- Registration
  nib_number VARCHAR(100),
  tax_id_number VARCHAR(100),
  siup_number VARCHAR(100),
  
  -- Business Scale
  business_scale VARCHAR(50) DEFAULT 'MIKRO' CHECK (business_scale IN (
    'MIKRO', 'KECIL', 'MENENGAH'
  )),
  employee_count INTEGER DEFAULT 1 CHECK (employee_count >= 0),
  establishment_year INTEGER CHECK (establishment_year >= 1900 AND establishment_year <= EXTRACT(YEAR FROM NOW())),
  
  -- Financial Info
  estimated_monthly_revenue_idr DECIMAL(15,2) DEFAULT 0 CHECK (estimated_monthly_revenue_idr >= 0),
  estimated_monthly_expense_idr DECIMAL(15,2) DEFAULT 0 CHECK (estimated_monthly_expense_idr >= 0),
  capital_idr DECIMAL(15,2) DEFAULT 0 CHECK (capital_idr >= 0),
  
  -- Product Categories
  primary_product_category VARCHAR(100),
  secondary_product_categories TEXT[],
  
  -- Operational
  has_physical_store BOOLEAN DEFAULT FALSE,
  has_online_store BOOLEAN DEFAULT FALSE,
  online_store_platforms TEXT[],
  
  -- Bank Account
  bank_name VARCHAR(100),
  bank_account_number VARCHAR(50),
  bank_account_holder_name VARCHAR(255),
  
  -- Business Goals
  business_goals TEXT,
  target_monthly_revenue_idr DECIMAL(15,2),
  
  -- Performance Metrics (Auto-calculated)
  total_transactions INTEGER DEFAULT 0,
  total_revenue_idr DECIMAL(15,2) DEFAULT 0,
  total_expenses_idr DECIMAL(15,2) DEFAULT 0,
  total_profit_idr DECIMAL(15,2) DEFAULT 0,
  inventory_value_idr DECIMAL(15,2) DEFAULT 0,
  
  -- Partnerships
  total_distributor_partnerships INTEGER DEFAULT 0,
  active_partnerships INTEGER DEFAULT 0,
  
  -- Metadata
  metadata JSONB DEFAULT '{}'::jsonb,
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  deleted_at TIMESTAMP WITH TIME ZONE
);

-- Indexes
CREATE INDEX idx_umkm_info_user ON umkm_business_info(user_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_umkm_info_scale ON umkm_business_info(business_scale) WHERE deleted_at IS NULL;

COMMENT ON TABLE umkm_business_info IS 'Extended business information for UMKM users';

-- ============================================
-- 2.2 FINANCIAL_TRANSACTIONS
-- ============================================

DROP TABLE IF EXISTS financial_transactions CASCADE;

CREATE TABLE financial_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_number VARCHAR(50) UNIQUE,
  
  -- Owner
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  
  -- Type
  type VARCHAR(50) NOT NULL CHECK (type IN ('PEMASUKAN', 'PENGELUARAN')),
  
  -- Category
  category VARCHAR(100) NOT NULL,
  subcategory VARCHAR(100),
  
  -- Amount
  amount_idr DECIMAL(15,2) NOT NULL CHECK (amount_idr > 0),
  
  -- Details
  description TEXT,
  notes TEXT,
  
  -- Date
  transaction_date DATE NOT NULL DEFAULT CURRENT_DATE,
  
  -- Payment Method
  payment_method VARCHAR(50) CHECK (payment_method IN (
    'CASH', 'BANK_TRANSFER', 'E_WALLET', 'CREDIT_CARD', 'DEBIT_CARD', 'OTHER'
  )),
  
  -- Proof
  receipt_url TEXT,
  invoice_url TEXT,
  
  -- Related Entities
  related_shipment_id UUID,
  related_inventory_id UUID,
  
  -- Tags
  tags TEXT[],
  
  -- Recurring
  is_recurring BOOLEAN DEFAULT FALSE,
  recurring_frequency VARCHAR(50),
  recurring_next_date DATE,
  
  -- Status
  status VARCHAR(50) DEFAULT 'COMPLETED' CHECK (status IN (
    'DRAFT', 'PENDING', 'COMPLETED', 'CANCELLED', 'VOID'
  )),
  
  -- Metadata
  metadata JSONB DEFAULT '{}'::jsonb,
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  deleted_at TIMESTAMP WITH TIME ZONE,
  
  -- Constraints
  CONSTRAINT chk_transaction_date_valid CHECK (
    transaction_date >= '2000-01-01' AND 
    transaction_date <= CURRENT_DATE + INTERVAL '1 year'
  )
);

-- Indexes
CREATE INDEX idx_transactions_user ON financial_transactions(user_id, transaction_date DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_transactions_type ON financial_transactions(type, transaction_date DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_transactions_date ON financial_transactions(transaction_date DESC) WHERE deleted_at IS NULL;

COMMENT ON TABLE financial_transactions IS 'Income and expense transactions for UMKM';

-- ============================================
-- 2.3 INVENTORY_ITEMS
-- ============================================

DROP TABLE IF EXISTS inventory_items CASCADE;

CREATE TABLE inventory_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Owner
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  
  -- Product Details
  name VARCHAR(255) NOT NULL,
  sku VARCHAR(100),
  barcode VARCHAR(100),
  
  -- Category
  category VARCHAR(100),
  subcategory VARCHAR(100),
  
  -- Description
  description TEXT,
  specifications TEXT,
  
  -- Stock
  quantity DECIMAL(10,2) NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  unit VARCHAR(50) NOT NULL DEFAULT 'pcs',
  
  -- Reorder Point
  reorder_point DECIMAL(10,2) DEFAULT 10,
  reorder_quantity DECIMAL(10,2) DEFAULT 50,
  
  -- Pricing
  purchase_price_idr DECIMAL(15,2) CHECK (purchase_price_idr >= 0),
  selling_price_idr DECIMAL(15,2) CHECK (selling_price_idr >= 0),
  
  -- Location
  warehouse_location VARCHAR(255),
  shelf_location VARCHAR(100),
  
  -- Media
  image_url TEXT,
  additional_images TEXT[],
  
  -- Status
  is_active BOOLEAN DEFAULT TRUE,
  is_available BOOLEAN DEFAULT TRUE,
  
  -- Tracking
  total_sold DECIMAL(10,2) DEFAULT 0,
  total_purchased DECIMAL(10,2) DEFAULT 0,
  last_restock_date DATE,
  last_sale_date DATE,
  
  -- Metadata
  metadata JSONB DEFAULT '{}'::jsonb,
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  deleted_at TIMESTAMP WITH TIME ZONE
);

-- Indexes
CREATE INDEX idx_inventory_user ON inventory_items(user_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_inventory_name ON inventory_items(name) WHERE deleted_at IS NULL;
CREATE INDEX idx_inventory_sku ON inventory_items(sku) WHERE deleted_at IS NULL AND sku IS NOT NULL;
CREATE INDEX idx_inventory_low_stock ON inventory_items(user_id) WHERE deleted_at IS NULL AND quantity <= reorder_point;

COMMENT ON TABLE inventory_items IS 'Product inventory for UMKM';

-- ============================================
-- 2.4 INVENTORY_MOVEMENTS
-- ============================================

DROP TABLE IF EXISTS inventory_movements CASCADE;

CREATE TABLE inventory_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- References
  item_id UUID NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  
  -- Movement Type
  type VARCHAR(50) NOT NULL CHECK (type IN (
    'MASUK', 'KELUAR', 'ADJUSTMENT', 'TRANSFER'
  )),
  
  -- Quantity Change
  quantity DECIMAL(10,2) NOT NULL CHECK (quantity != 0),
  unit VARCHAR(50) NOT NULL,
  
  -- Stock Tracking
  stock_before DECIMAL(10,2) NOT NULL,
  stock_after DECIMAL(10,2) NOT NULL,
  
  -- Reason
  reason VARCHAR(100),
  
  -- Details
  description TEXT,
  notes TEXT,
  
  -- Date
  movement_date DATE NOT NULL DEFAULT CURRENT_DATE,
  
  -- Related Entities
  related_transaction_id UUID,
  related_shipment_id UUID,
  
  -- Cost
  unit_cost_idr DECIMAL(15,2),
  total_cost_idr DECIMAL(15,2),
  
  -- Proof
  document_url TEXT,
  
  -- Performed By
  performed_by_user_id UUID,
  
  -- Metadata
  metadata JSONB DEFAULT '{}'::jsonb,
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  deleted_at TIMESTAMP WITH TIME ZONE
);

-- Indexes
CREATE INDEX idx_movements_item ON inventory_movements(item_id, movement_date DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_movements_user ON inventory_movements(user_id, movement_date DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_movements_type ON inventory_movements(type) WHERE deleted_at IS NULL;

COMMENT ON TABLE inventory_movements IS 'Stock movement history for inventory tracking';

-- ============================================
-- 2.5 UMKM_SUPPLY_REQUESTS
-- ============================================

DROP TABLE IF EXISTS umkm_supply_requests CASCADE;

CREATE TABLE umkm_supply_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_number VARCHAR(50) UNIQUE NOT NULL,
  
  -- Parties
  umkm_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  distributor_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  
  -- Status
  status VARCHAR(50) DEFAULT 'PENDING' CHECK (status IN (
    'DRAFT', 'PENDING', 'QUOTED', 'ACCEPTED', 'CONFIRMED', 
    'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'REJECTED'
  )),
  
  -- Items (JSON array)
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  
  -- Pricing
  estimated_total_idr DECIMAL(15,2),
  quoted_subtotal_idr DECIMAL(15,2),
  quoted_discount_idr DECIMAL(15,2) DEFAULT 0,
  quoted_shipping_idr DECIMAL(15,2) DEFAULT 0,
  quoted_total_idr DECIMAL(15,2),
  
  -- Delivery
  delivery_method VARCHAR(50) DEFAULT 'DELIVERY' CHECK (delivery_method IN ('DELIVERY', 'PICKUP')),
  delivery_address TEXT,
  delivery_city VARCHAR(100),
  delivery_contact_name VARCHAR(255),
  delivery_contact_phone VARCHAR(50),
  requested_delivery_date DATE,
  
  -- Payment
  payment_method VARCHAR(50) CHECK (payment_method IN ('COD', 'TRANSFER', 'CREDIT', 'E_WALLET')),
  payment_terms VARCHAR(50),
  
  -- Notes
  umkm_notes TEXT,
  distributor_notes TEXT,
  
  -- Linked Shipment
  linked_shipment_id UUID,
  
  -- Timing
  requested_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  quoted_at TIMESTAMP WITH TIME ZONE,
  accepted_at TIMESTAMP WITH TIME ZONE,
  confirmed_at TIMESTAMP WITH TIME ZONE,
  completed_at TIMESTAMP WITH TIME ZONE,
  
  -- Cancellation
  cancelled_by_user_id UUID,
  cancellation_reason TEXT,
  cancelled_at TIMESTAMP WITH TIME ZONE,
  
  -- Rejection
  rejection_reason TEXT,
  rejected_at TIMESTAMP WITH TIME ZONE,
  
  -- Metadata
  metadata JSONB DEFAULT '{}'::jsonb,
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  deleted_at TIMESTAMP WITH TIME ZONE,
  
  -- Constraints
  CONSTRAINT chk_supply_different_users CHECK (umkm_id != distributor_id)
);

-- Indexes
CREATE INDEX idx_supply_umkm ON umkm_supply_requests(umkm_id, status) WHERE deleted_at IS NULL;
CREATE INDEX idx_supply_dist ON umkm_supply_requests(distributor_id, status) WHERE deleted_at IS NULL;
CREATE INDEX idx_supply_status ON umkm_supply_requests(status) WHERE deleted_at IS NULL;

COMMENT ON TABLE umkm_supply_requests IS 'Supply requests from UMKM to distributors';

-- ============================================
-- 2.6 UMKM_NOTIFICATIONS
-- ============================================

DROP TABLE IF EXISTS umkm_notifications CASCADE;

CREATE TABLE umkm_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Target
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  
  -- Content
  type VARCHAR(100) NOT NULL,
  title VARCHAR(255) NOT NULL,
  message TEXT,
  
  -- Priority
  priority VARCHAR(20) DEFAULT 'NORMAL' CHECK (priority IN ('LOW', 'NORMAL', 'HIGH', 'URGENT')),
  
  -- Status
  is_read BOOLEAN DEFAULT FALSE,
  read_at TIMESTAMP WITH TIME ZONE,
  
  -- Action
  action_label VARCHAR(100),
  action_url VARCHAR(255),
  
  -- Related Entity
  related_entity_type VARCHAR(50),
  related_entity_id UUID,
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  deleted_at TIMESTAMP WITH TIME ZONE
);

-- Indexes
CREATE INDEX idx_umkm_notif_user ON umkm_notifications(user_id, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_umkm_notif_unread ON umkm_notifications(user_id, is_read) WHERE deleted_at IS NULL AND is_read = FALSE;

COMMENT ON TABLE umkm_notifications IS 'Notifications for UMKM users';

-- ============================================
-- SECTION 3: AUTO-CREATE PROFILE TRIGGER
-- ============================================

-- ============================================
-- 3.1 Handle New User Registration
-- ============================================

CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  user_business_type VARCHAR(100);
  user_role VARCHAR(100);
BEGIN
  -- Get metadata
  user_business_type := NEW.raw_user_meta_data->>'business_type';
  user_role := NEW.raw_user_meta_data->>'user_role';
  
  -- CRITICAL: If user_role is 'distributor', force business_type to 'distributor'
  IF user_role = 'distributor' THEN
    user_business_type := 'distributor';
  END IF;
  
  -- Insert profile
  INSERT INTO public.profiles (id, name, business_name, business_type, phone)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'name', NEW.email),
    COALESCE(NEW.raw_user_meta_data->>'business_name', 'My Business'),
    COALESCE(user_business_type, 'umkm'),
    COALESCE(NEW.raw_user_meta_data->>'phone', NULL)
  )
  ON CONFLICT (id) DO NOTHING;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ============================================
-- SECTION 4: OTHER TRIGGERS
-- ============================================

-- ============================================
-- 4.1 Auto-update updated_at
-- ============================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply to all tables
CREATE TRIGGER trigger_profiles_updated
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_umkm_info_updated
  BEFORE UPDATE ON umkm_business_info
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_transactions_updated
  BEFORE UPDATE ON financial_transactions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_inventory_updated
  BEFORE UPDATE ON inventory_items
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_movements_updated
  BEFORE UPDATE ON inventory_movements
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_supply_requests_updated
  BEFORE UPDATE ON umkm_supply_requests
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_umkm_notif_updated
  BEFORE UPDATE ON umkm_notifications
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- 4.2 Auto-generate Supply Request Number
-- ============================================

CREATE OR REPLACE FUNCTION generate_supply_request_number()
RETURNS TRIGGER AS $$
DECLARE
  new_number VARCHAR(50);
  date_part VARCHAR(8);
  count_today INTEGER;
BEGIN
  IF NEW.request_number IS NOT NULL AND NEW.request_number != '' THEN
    RETURN NEW;
  END IF;

  date_part := TO_CHAR(NOW(), 'YYYYMMDD');
  
  SELECT COUNT(*) INTO count_today
  FROM umkm_supply_requests
  WHERE DATE(created_at) = CURRENT_DATE;
  
  new_number := 'REQ-' || date_part || '-' || LPAD((count_today + 1)::TEXT, 3, '0');
  NEW.request_number := new_number;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_gen_request_number
  BEFORE INSERT ON umkm_supply_requests
  FOR EACH ROW
  EXECUTE FUNCTION generate_supply_request_number();

-- ============================================
-- 4.3 Update Inventory on Movement
-- ============================================

CREATE OR REPLACE FUNCTION update_inventory_on_movement()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE inventory_items
    SET 
      quantity = NEW.stock_after,
      last_restock_date = CASE 
        WHEN NEW.type = 'MASUK' THEN NEW.movement_date 
        ELSE last_restock_date 
      END,
      last_sale_date = CASE 
        WHEN NEW.type = 'KELUAR' AND NEW.reason = 'SALE' THEN NEW.movement_date 
        ELSE last_sale_date 
      END,
      total_sold = CASE 
        WHEN NEW.type = 'KELUAR' AND NEW.reason = 'SALE' THEN total_sold + ABS(NEW.quantity)
        ELSE total_sold
      END,
      total_purchased = CASE 
        WHEN NEW.type = 'MASUK' AND NEW.reason = 'PURCHASE' THEN total_purchased + NEW.quantity
        ELSE total_purchased
      END
    WHERE id = NEW.item_id;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_inventory
  AFTER INSERT ON inventory_movements
  FOR EACH ROW EXECUTE FUNCTION update_inventory_on_movement();

-- ============================================
-- 4.4 Update UMKM Stats on Transaction
-- ============================================

CREATE OR REPLACE FUNCTION update_umkm_stats()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' OR TG_OP = 'UPDATE' THEN
    UPDATE umkm_business_info
    SET
      total_transactions = (
        SELECT COUNT(*) FROM financial_transactions 
        WHERE user_id = NEW.user_id 
          AND status = 'COMPLETED'
          AND deleted_at IS NULL
      ),
      total_revenue_idr = (
        SELECT COALESCE(SUM(amount_idr), 0) FROM financial_transactions 
        WHERE user_id = NEW.user_id 
          AND type = 'PEMASUKAN'
          AND status = 'COMPLETED'
          AND deleted_at IS NULL
      ),
      total_expenses_idr = (
        SELECT COALESCE(SUM(amount_idr), 0) FROM financial_transactions 
        WHERE user_id = NEW.user_id 
          AND type = 'PENGELUARAN'
          AND status = 'COMPLETED'
          AND deleted_at IS NULL
      )
    WHERE user_id = NEW.user_id;
    
    -- Update profit
    UPDATE umkm_business_info
    SET total_profit_idr = total_revenue_idr - total_expenses_idr
    WHERE user_id = NEW.user_id;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_umkm_stats
  AFTER INSERT OR UPDATE ON financial_transactions
  FOR EACH ROW EXECUTE FUNCTION update_umkm_stats();

-- ============================================
-- SECTION 5: VIEWS
-- ============================================

-- ============================================
-- 5.1 UMKM Dashboard Stats
-- ============================================

CREATE OR REPLACE VIEW v_umkm_dashboard AS
SELECT 
  p.id AS umkm_id,
  p.business_name,
  p.city,
  p.is_verified,
  
  ubi.business_scale,
  ubi.total_transactions,
  ubi.total_revenue_idr,
  ubi.total_expenses_idr,
  ubi.total_profit_idr,
  ubi.active_partnerships,
  
  -- Last 30 days
  COALESCE(SUM(ft.amount_idr) FILTER (
    WHERE ft.type = 'PEMASUKAN' 
      AND ft.transaction_date >= CURRENT_DATE - INTERVAL '30 days'
      AND ft.deleted_at IS NULL
  ), 0) AS revenue_last_30_days_idr,
  
  COALESCE(SUM(ft.amount_idr) FILTER (
    WHERE ft.type = 'PENGELUARAN' 
      AND ft.transaction_date >= CURRENT_DATE - INTERVAL '30 days'
      AND ft.deleted_at IS NULL
  ), 0) AS expenses_last_30_days_idr,
  
  -- Inventory
  COUNT(DISTINCT ii.id) FILTER (WHERE ii.deleted_at IS NULL) AS total_products,
  COUNT(DISTINCT ii.id) FILTER (WHERE ii.quantity <= ii.reorder_point AND ii.deleted_at IS NULL) AS low_stock_items,
  
  -- Supply Requests
  COUNT(DISTINCT sr.id) FILTER (WHERE sr.status = 'PENDING' AND sr.deleted_at IS NULL) AS pending_supply_requests,
  
  -- Notifications
  COUNT(DISTINCT un.id) FILTER (WHERE un.is_read = FALSE AND un.deleted_at IS NULL) AS unread_notifications

FROM profiles p
LEFT JOIN umkm_business_info ubi ON ubi.user_id = p.id AND ubi.deleted_at IS NULL
LEFT JOIN financial_transactions ft ON ft.user_id = p.id AND ft.deleted_at IS NULL
LEFT JOIN inventory_items ii ON ii.user_id = p.id AND ii.deleted_at IS NULL
LEFT JOIN umkm_supply_requests sr ON sr.umkm_id = p.id AND sr.deleted_at IS NULL
LEFT JOIN umkm_notifications un ON un.user_id = p.id AND un.deleted_at IS NULL
WHERE p.business_type = 'umkm' 
  AND p.deleted_at IS NULL
GROUP BY p.id, p.business_name, p.city, p.is_verified, ubi.business_scale, ubi.total_transactions, 
         ubi.total_revenue_idr, ubi.total_expenses_idr, ubi.total_profit_idr, ubi.active_partnerships;

COMMENT ON VIEW v_umkm_dashboard IS 'Pre-aggregated dashboard stats for UMKM';

-- ============================================
-- SECTION 6: ROW LEVEL SECURITY (RLS)
-- ============================================

-- Enable RLS
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE umkm_business_info ENABLE ROW LEVEL SECURITY;
ALTER TABLE financial_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE umkm_supply_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE umkm_notifications ENABLE ROW LEVEL SECURITY;

-- ============================================
-- RLS: profiles
-- ============================================

CREATE POLICY "Users view own profile"
  ON profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users update own profile"
  ON profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users view verified profiles"
  ON profiles FOR SELECT
  USING (is_verified = TRUE AND is_active = TRUE AND deleted_at IS NULL);

-- ============================================
-- RLS: umkm_business_info
-- ============================================

CREATE POLICY "Users manage own business info"
  ON umkm_business_info FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ============================================
-- RLS: financial_transactions
-- ============================================

CREATE POLICY "Users manage own transactions"
  ON financial_transactions FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ============================================
-- RLS: inventory_items
-- ============================================

CREATE POLICY "Users manage own inventory"
  ON inventory_items FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ============================================
-- RLS: inventory_movements
-- ============================================

CREATE POLICY "Users manage own movements"
  ON inventory_movements FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ============================================
-- RLS: umkm_supply_requests
-- ============================================

CREATE POLICY "View own supply requests"
  ON umkm_supply_requests FOR SELECT
  USING (auth.uid() = umkm_id OR auth.uid() = distributor_id);

CREATE POLICY "UMKM create requests"
  ON umkm_supply_requests FOR INSERT
  WITH CHECK (auth.uid() = umkm_id);

CREATE POLICY "UMKM update own requests"
  ON umkm_supply_requests FOR UPDATE
  USING (auth.uid() = umkm_id)
  WITH CHECK (auth.uid() = umkm_id);

-- ============================================
-- RLS: umkm_notifications
-- ============================================

CREATE POLICY "View own notifications"
  ON umkm_notifications FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Update own notifications"
  ON umkm_notifications FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ============================================
-- SECTION 7: HELPER FUNCTIONS
-- ============================================

-- ============================================
-- Get Unread Notifications Count
-- ============================================

CREATE OR REPLACE FUNCTION get_umkm_unread_notifications(uid UUID)
RETURNS INTEGER AS $$
DECLARE
  count INTEGER;
BEGIN
  SELECT COUNT(*) INTO count
  FROM umkm_notifications
  WHERE user_id = uid
    AND is_read = FALSE
    AND deleted_at IS NULL;
  
  RETURN COALESCE(count, 0);
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- Get Low Stock Items Count
-- ============================================

CREATE OR REPLACE FUNCTION get_low_stock_count(uid UUID)
RETURNS INTEGER AS $$
DECLARE
  count INTEGER;
BEGIN
  SELECT COUNT(*) INTO count
  FROM inventory_items
  WHERE user_id = uid
    AND quantity <= reorder_point
    AND deleted_at IS NULL;
  
  RETURN COALESCE(count, 0);
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- SUCCESS MESSAGE
-- ============================================

DO $$
BEGIN
  RAISE NOTICE '✅ UMKM MODULE V3 - MIGRATION COMPLETE!';
  RAISE NOTICE '';
  RAISE NOTICE '📊 Tables Created: 7';
  RAISE NOTICE '  1. profiles (shared with distributor)';
  RAISE NOTICE '  2. umkm_business_info';
  RAISE NOTICE '  3. financial_transactions';
  RAISE NOTICE '  4. inventory_items';
  RAISE NOTICE '  5. inventory_movements';
  RAISE NOTICE '  6. umkm_supply_requests';
  RAISE NOTICE '  7. umkm_notifications';
  RAISE NOTICE '';
  RAISE NOTICE '⚡ Triggers Created: 10';
  RAISE NOTICE '  - handle_new_user (auto-create profile)';
  RAISE NOTICE '  - updated_at triggers (7 tables)';
  RAISE NOTICE '  - generate_supply_request_number';
  RAISE NOTICE '  - update_inventory_on_movement';
  RAISE NOTICE '  - update_umkm_stats';
  RAISE NOTICE '';
  RAISE NOTICE '🔒 RLS Policies: Applied to all tables';
  RAISE NOTICE '📈 Views Created: 1 (v_umkm_dashboard)';
  RAISE NOTICE '🎯 Helper Functions: 2';
  RAISE NOTICE '';
  RAISE NOTICE '🚀 READY FOR PRODUCTION!';
  RAISE NOTICE '';
  RAISE NOTICE '📝 Next Steps:';
  RAISE NOTICE '  1. Test UMKM registration';
  RAISE NOTICE '  2. Create sample transactions';
  RAISE NOTICE '  3. Add inventory items';
  RAISE NOTICE '  4. Run DATABASE_DISTRIBUTOR_V3.sql next';
END $$;
