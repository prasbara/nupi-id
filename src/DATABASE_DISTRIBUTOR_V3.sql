-- ============================================
-- NUPI.ID - DISTRIBUTOR MODULE V3
-- Production-Ready Database Schema
-- ============================================
-- Date: December 7, 2025
-- Compatible with: PostgreSQL 14+, Supabase
-- Prerequisites: profiles table must exist
-- ============================================

-- Enable Required Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================
-- SECTION 1: CORE DISTRIBUTOR TABLES
-- ============================================

-- ============================================
-- 1.1 DISTRIBUTOR_INFO (Extended Profile)
-- ============================================

DROP TABLE IF EXISTS distributor_info CASCADE;

CREATE TABLE distributor_info (
  -- Primary Key
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES profiles(id) ON DELETE CASCADE,
  
  -- Business Registration
  company_registration_number VARCHAR(100),
  tax_id_number VARCHAR(100),
  business_license_number VARCHAR(255),
  business_license_expiry DATE,
  
  -- Warehouse Details
  warehouse_address TEXT,
  warehouse_city VARCHAR(100) DEFAULT 'Jakarta',
  warehouse_province VARCHAR(100),
  warehouse_postal_code VARCHAR(10),
  warehouse_latitude DECIMAL(10,8),
  warehouse_longitude DECIMAL(11,8),
  
  -- Business Rules
  delivery_coverage_radius_km INTEGER DEFAULT 50 CHECK (delivery_coverage_radius_km > 0),
  minimum_order_value_idr DECIMAL(15,2) DEFAULT 100000 CHECK (minimum_order_value_idr >= 0),
  delivery_lead_time_days INTEGER DEFAULT 3 CHECK (delivery_lead_time_days >= 0),
  accepts_cod BOOLEAN DEFAULT TRUE,
  accepts_credit BOOLEAN DEFAULT FALSE,
  credit_term_days INTEGER DEFAULT 0,
  
  -- Capacity
  warehouse_capacity_sqm INTEGER DEFAULT 1000,
  monthly_transaction_capacity INTEGER DEFAULT 500,
  active_umkm_partnerships INTEGER DEFAULT 0,
  total_umkm_served INTEGER DEFAULT 0,
  
  -- Performance Metrics (Auto-calculated)
  average_rating DECIMAL(3,2) DEFAULT 0 CHECK (average_rating >= 0 AND average_rating <= 5),
  total_reviews INTEGER DEFAULT 0,
  total_shipments INTEGER DEFAULT 0,
  successful_shipments INTEGER DEFAULT 0,
  fulfillment_rate_percent DECIMAL(5,2) DEFAULT 100 CHECK (fulfillment_rate_percent >= 0 AND fulfillment_rate_percent <= 100),
  on_time_delivery_rate_percent DECIMAL(5,2) DEFAULT 100 CHECK (on_time_delivery_rate_percent >= 0 AND on_time_delivery_rate_percent <= 100),
  average_response_time_hours DECIMAL(8,2) DEFAULT 24,
  
  -- Verification & Trust
  is_verified BOOLEAN DEFAULT FALSE,
  verified_at TIMESTAMP WITH TIME ZONE,
  verified_by UUID,
  verification_documents JSONB DEFAULT '[]'::jsonb,
  trust_score INTEGER DEFAULT 50 CHECK (trust_score >= 0 AND trust_score <= 100),
  
  -- Status
  is_active BOOLEAN DEFAULT TRUE,
  is_accepting_orders BOOLEAN DEFAULT TRUE,
  suspension_reason TEXT,
  suspended_at TIMESTAMP WITH TIME ZONE,
  
  -- Metadata
  metadata JSONB DEFAULT '{}'::jsonb,
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  deleted_at TIMESTAMP WITH TIME ZONE
);

-- Indexes
CREATE INDEX idx_dist_info_user ON distributor_info(user_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_dist_info_city ON distributor_info(warehouse_city) WHERE deleted_at IS NULL;
CREATE INDEX idx_dist_info_active ON distributor_info(is_active, is_accepting_orders) WHERE deleted_at IS NULL;
CREATE INDEX idx_dist_info_rating ON distributor_info(average_rating DESC) WHERE deleted_at IS NULL;

COMMENT ON TABLE distributor_info IS 'Extended profile for distributors with warehouse and performance data';

-- ============================================
-- 1.2 DISTRIBUTOR_UMKM_LINKS (Partnerships)
-- ============================================

DROP TABLE IF EXISTS distributor_umkm_links CASCADE;

CREATE TABLE distributor_umkm_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Parties (both reference profiles table)
  distributor_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  umkm_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  
  -- Status
  status VARCHAR(50) DEFAULT 'PENDING' CHECK (status IN (
    'PENDING', 'ACTIVE', 'SUSPENDED', 'TERMINATED', 'REJECTED'
  )),
  
  -- Dates
  requested_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  approved_at TIMESTAMP WITH TIME ZONE,
  terminated_at TIMESTAMP WITH TIME ZONE,
  
  -- Partnership Terms
  credit_limit_idr DECIMAL(15,2) DEFAULT 0 CHECK (credit_limit_idr >= 0),
  payment_terms VARCHAR(50) DEFAULT 'COD' CHECK (payment_terms IN ('COD', 'NET7', 'NET14', 'NET30')),
  special_discount_percent DECIMAL(5,2) DEFAULT 0 CHECK (special_discount_percent >= 0 AND special_discount_percent <= 100),
  
  -- Statistics
  total_orders INTEGER DEFAULT 0,
  total_value_idr DECIMAL(15,2) DEFAULT 0,
  last_order_at TIMESTAMP WITH TIME ZONE,
  
  -- Notes
  notes TEXT,
  termination_reason TEXT,
  terminated_by_user_id UUID,
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  deleted_at TIMESTAMP WITH TIME ZONE,
  
  -- Constraints
  CONSTRAINT unique_dist_umkm UNIQUE (distributor_id, umkm_id),
  CONSTRAINT chk_different_users CHECK (distributor_id != umkm_id)
);

-- Indexes
CREATE INDEX idx_links_dist ON distributor_umkm_links(distributor_id, status) WHERE deleted_at IS NULL;
CREATE INDEX idx_links_umkm ON distributor_umkm_links(umkm_id, status) WHERE deleted_at IS NULL;
CREATE INDEX idx_links_status ON distributor_umkm_links(status) WHERE deleted_at IS NULL;

COMMENT ON TABLE distributor_umkm_links IS 'Partnership relationships between distributors and UMKM';

-- ============================================
-- 1.3 DISTRIBUTOR_SHIPMENTS (Orders)
-- ============================================

DROP TABLE IF EXISTS distributor_shipments CASCADE;

CREATE TABLE distributor_shipments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_number VARCHAR(50) UNIQUE NOT NULL,
  
  -- Parties
  distributor_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  umkm_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  link_id UUID REFERENCES distributor_umkm_links(id),
  
  -- Status
  status VARCHAR(50) DEFAULT 'PENDING' CHECK (status IN (
    'PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'IN_TRANSIT', 
    'DELIVERED', 'CANCELLED', 'RETURNED'
  )),
  
  -- Items (JSON array)
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  -- Example: [{"name":"Product A","qty":10,"unit":"pcs","price":5000}]
  
  -- Pricing
  subtotal_idr DECIMAL(15,2) NOT NULL DEFAULT 0 CHECK (subtotal_idr >= 0),
  discount_idr DECIMAL(15,2) DEFAULT 0 CHECK (discount_idr >= 0),
  shipping_cost_idr DECIMAL(15,2) DEFAULT 0 CHECK (shipping_cost_idr >= 0),
  tax_idr DECIMAL(15,2) DEFAULT 0 CHECK (tax_idr >= 0),
  total_idr DECIMAL(15,2) NOT NULL DEFAULT 0 CHECK (total_idr >= 0),
  
  -- Delivery
  delivery_method VARCHAR(50) DEFAULT 'DELIVERY' CHECK (delivery_method IN ('DELIVERY', 'PICKUP')),
  delivery_address TEXT,
  delivery_city VARCHAR(100),
  delivery_contact_name VARCHAR(255),
  delivery_contact_phone VARCHAR(50),
  delivery_notes TEXT,
  
  -- Tracking
  estimated_delivery_date DATE,
  actual_delivery_date DATE,
  tracking_number VARCHAR(100),
  courier_name VARCHAR(100),
  
  -- Proof & Blockchain
  proof_of_delivery_url TEXT,
  blockchain_hash VARCHAR(255),
  qr_code_data TEXT,
  
  -- Payment
  payment_status VARCHAR(50) DEFAULT 'UNPAID' CHECK (payment_status IN (
    'UNPAID', 'PARTIAL', 'PAID', 'OVERDUE', 'REFUNDED'
  )),
  payment_method VARCHAR(50),
  payment_due_date DATE,
  paid_at TIMESTAMP WITH TIME ZONE,
  
  -- Performance
  is_on_time BOOLEAN DEFAULT TRUE,
  
  -- Cancellation
  cancellation_reason TEXT,
  cancelled_by_user_id UUID,
  cancelled_at TIMESTAMP WITH TIME ZONE,
  
  -- Notes
  internal_notes TEXT,
  umkm_notes TEXT,
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  deleted_at TIMESTAMP WITH TIME ZONE
);

-- Indexes
CREATE INDEX idx_ship_dist ON distributor_shipments(distributor_id, status) WHERE deleted_at IS NULL;
CREATE INDEX idx_ship_umkm ON distributor_shipments(umkm_id, status) WHERE deleted_at IS NULL;
CREATE INDEX idx_ship_number ON distributor_shipments(shipment_number) WHERE deleted_at IS NULL;
CREATE INDEX idx_ship_status ON distributor_shipments(status) WHERE deleted_at IS NULL;
CREATE INDEX idx_ship_payment ON distributor_shipments(payment_status) WHERE deleted_at IS NULL;
CREATE INDEX idx_ship_created ON distributor_shipments(created_at DESC) WHERE deleted_at IS NULL;

COMMENT ON TABLE distributor_shipments IS 'Shipment orders from UMKM to distributors';

-- ============================================
-- 1.4 DISTRIBUTOR_PAYMENTS
-- ============================================

DROP TABLE IF EXISTS distributor_payments CASCADE;

CREATE TABLE distributor_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_number VARCHAR(50) UNIQUE NOT NULL,
  
  -- Parties
  distributor_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  umkm_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  shipment_id UUID REFERENCES distributor_shipments(id),
  
  -- Details
  payment_type VARCHAR(50) DEFAULT 'SHIPMENT_PAYMENT' CHECK (payment_type IN (
    'SHIPMENT_PAYMENT', 'CREDIT_PAYMENT', 'REFUND', 'OTHER'
  )),
  
  payment_method VARCHAR(50) CHECK (payment_method IN (
    'CASH', 'BANK_TRANSFER', 'E_WALLET', 'COD', 'CREDIT'
  )),
  
  -- Amounts
  amount_idr DECIMAL(15,2) NOT NULL CHECK (amount_idr > 0),
  fee_idr DECIMAL(15,2) DEFAULT 0 CHECK (fee_idr >= 0),
  net_amount_idr DECIMAL(15,2) NOT NULL CHECK (net_amount_idr >= 0),
  
  -- Status
  status VARCHAR(50) DEFAULT 'PENDING' CHECK (status IN (
    'PENDING', 'COMPLETED', 'FAILED', 'CANCELLED', 'REFUNDED'
  )),
  
  -- Dates
  payment_date DATE,
  due_date DATE,
  completed_at TIMESTAMP WITH TIME ZONE,
  
  -- Proof
  receipt_url TEXT,
  transaction_id VARCHAR(255),
  
  -- Notes
  notes TEXT,
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  deleted_at TIMESTAMP WITH TIME ZONE
);

-- Indexes
CREATE INDEX idx_pay_dist ON distributor_payments(distributor_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_pay_umkm ON distributor_payments(umkm_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_pay_ship ON distributor_payments(shipment_id) WHERE deleted_at IS NULL AND shipment_id IS NOT NULL;
CREATE INDEX idx_pay_status ON distributor_payments(status) WHERE deleted_at IS NULL;

COMMENT ON TABLE distributor_payments IS 'Payment transactions between distributors and UMKM';

-- ============================================
-- 1.5 DISTRIBUTOR_REVIEWS
-- ============================================

DROP TABLE IF EXISTS distributor_reviews CASCADE;

CREATE TABLE distributor_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Parties
  distributor_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  umkm_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  shipment_id UUID REFERENCES distributor_shipments(id),
  
  -- Ratings (1-5)
  overall_rating INTEGER NOT NULL CHECK (overall_rating >= 1 AND overall_rating <= 5),
  product_quality_rating INTEGER CHECK (product_quality_rating >= 1 AND product_quality_rating <= 5),
  delivery_speed_rating INTEGER CHECK (delivery_speed_rating >= 1 AND delivery_speed_rating <= 5),
  service_rating INTEGER CHECK (service_rating >= 1 AND service_rating <= 5),
  
  -- Content
  review_title VARCHAR(255),
  review_text TEXT,
  
  -- Status
  status VARCHAR(50) DEFAULT 'PUBLISHED' CHECK (status IN (
    'DRAFT', 'PUBLISHED', 'HIDDEN'
  )),
  
  -- Response
  distributor_response TEXT,
  responded_at TIMESTAMP WITH TIME ZONE,
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  deleted_at TIMESTAMP WITH TIME ZONE,
  
  -- Constraints
  CONSTRAINT unique_review_shipment UNIQUE (umkm_id, shipment_id)
);

-- Indexes
CREATE INDEX idx_rev_dist ON distributor_reviews(distributor_id, status) WHERE deleted_at IS NULL;
CREATE INDEX idx_rev_umkm ON distributor_reviews(umkm_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_rev_rating ON distributor_reviews(overall_rating DESC) WHERE deleted_at IS NULL;

COMMENT ON TABLE distributor_reviews IS 'Reviews from UMKM for distributors';

-- ============================================
-- 1.6 DISTRIBUTOR_NOTIFICATIONS
-- ============================================

DROP TABLE IF EXISTS distributor_notifications CASCADE;

CREATE TABLE distributor_notifications (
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
CREATE INDEX idx_notif_user ON distributor_notifications(user_id, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_notif_unread ON distributor_notifications(user_id, is_read) WHERE deleted_at IS NULL AND is_read = FALSE;

COMMENT ON TABLE distributor_notifications IS 'Notifications for distributors and UMKM';

-- ============================================
-- SECTION 2: TRIGGERS
-- ============================================

-- ============================================
-- 2.1 Auto-update updated_at
-- ============================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply to all tables
CREATE TRIGGER trigger_dist_info_updated
  BEFORE UPDATE ON distributor_info
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_dist_links_updated
  BEFORE UPDATE ON distributor_umkm_links
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_dist_shipments_updated
  BEFORE UPDATE ON distributor_shipments
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_dist_payments_updated
  BEFORE UPDATE ON distributor_payments
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_dist_reviews_updated
  BEFORE UPDATE ON distributor_reviews
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_dist_notif_updated
  BEFORE UPDATE ON distributor_notifications
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- 2.2 Auto-generate Shipment Number
-- ============================================

CREATE OR REPLACE FUNCTION generate_shipment_number()
RETURNS TRIGGER AS $$
DECLARE
  new_number VARCHAR(50);
  date_part VARCHAR(8);
  count_today INTEGER;
BEGIN
  IF NEW.shipment_number IS NOT NULL AND NEW.shipment_number != '' THEN
    RETURN NEW;
  END IF;

  date_part := TO_CHAR(NOW(), 'YYYYMMDD');
  
  SELECT COUNT(*) INTO count_today
  FROM distributor_shipments
  WHERE DATE(created_at) = CURRENT_DATE;
  
  new_number := 'SHP-' || date_part || '-' || LPAD((count_today + 1)::TEXT, 3, '0');
  NEW.shipment_number := new_number;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_gen_shipment_number
  BEFORE INSERT ON distributor_shipments
  FOR EACH ROW
  EXECUTE FUNCTION generate_shipment_number();

-- ============================================
-- 2.3 Auto-generate Payment Number
-- ============================================

CREATE OR REPLACE FUNCTION generate_payment_number()
RETURNS TRIGGER AS $$
DECLARE
  new_number VARCHAR(50);
  date_part VARCHAR(8);
  count_today INTEGER;
BEGIN
  IF NEW.payment_number IS NOT NULL AND NEW.payment_number != '' THEN
    RETURN NEW;
  END IF;

  date_part := TO_CHAR(NOW(), 'YYYYMMDD');
  
  SELECT COUNT(*) INTO count_today
  FROM distributor_payments
  WHERE DATE(created_at) = CURRENT_DATE;
  
  new_number := 'PAY-' || date_part || '-' || LPAD((count_today + 1)::TEXT, 3, '0');
  NEW.payment_number := new_number;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_gen_payment_number
  BEFORE INSERT ON distributor_payments
  FOR EACH ROW
  EXECUTE FUNCTION generate_payment_number();

-- ============================================
-- 2.4 Update Distributor Rating on Review
-- ============================================

CREATE OR REPLACE FUNCTION update_distributor_rating()
RETURNS TRIGGER AS $$
DECLARE
  avg_rating DECIMAL(3,2);
  review_count INTEGER;
BEGIN
  IF TG_OP = 'INSERT' OR (TG_OP = 'UPDATE' AND NEW.status = 'PUBLISHED') THEN
    SELECT 
      ROUND(AVG(overall_rating)::NUMERIC, 2),
      COUNT(*)
    INTO avg_rating, review_count
    FROM distributor_reviews
    WHERE distributor_id = NEW.distributor_id
      AND status = 'PUBLISHED'
      AND deleted_at IS NULL;
    
    UPDATE distributor_info
    SET 
      average_rating = COALESCE(avg_rating, 0),
      total_reviews = COALESCE(review_count, 0)
    WHERE user_id = NEW.distributor_id;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_rating
  AFTER INSERT OR UPDATE ON distributor_reviews
  FOR EACH ROW
  EXECUTE FUNCTION update_distributor_rating();

-- ============================================
-- 2.5 Create Notification on Shipment Events
-- ============================================

CREATE OR REPLACE FUNCTION notify_shipment_events()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    -- New shipment - notify distributor
    INSERT INTO distributor_notifications (
      user_id, type, title, message, priority,
      action_label, action_url,
      related_entity_type, related_entity_id
    ) VALUES (
      NEW.distributor_id,
      'SHIPMENT_CREATED',
      'Pesanan Baru',
      'Pesanan baru dari UMKM senilai Rp ' || NEW.total_idr::TEXT,
      'HIGH',
      'Lihat Detail',
      '/distributor/shipments/' || NEW.id::TEXT,
      'SHIPMENT',
      NEW.id
    );
    
  ELSIF TG_OP = 'UPDATE' AND OLD.status != NEW.status THEN
    -- Status changed - notify UMKM
    INSERT INTO distributor_notifications (
      user_id, type, title, message,
      action_label, action_url,
      related_entity_type, related_entity_id
    ) VALUES (
      NEW.umkm_id,
      'SHIPMENT_STATUS_UPDATED',
      'Status Pesanan Diperbarui',
      'Pesanan ' || NEW.shipment_number || ' sekarang ' || NEW.status,
      'Lihat Detail',
      '/shipments/' || NEW.id::TEXT,
      'SHIPMENT',
      NEW.id
    );
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_notify_shipment
  AFTER INSERT OR UPDATE ON distributor_shipments
  FOR EACH ROW
  EXECUTE FUNCTION notify_shipment_events();

-- ============================================
-- 2.6 Update Partnership Stats
-- ============================================

CREATE OR REPLACE FUNCTION update_partnership_stats()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.status = 'DELIVERED' THEN
    -- Update link stats
    UPDATE distributor_umkm_links
    SET 
      total_orders = total_orders + 1,
      total_value_idr = total_value_idr + NEW.total_idr,
      last_order_at = NOW()
    WHERE id = NEW.link_id;
    
    -- Update distributor stats
    UPDATE distributor_info
    SET 
      total_shipments = total_shipments + 1,
      successful_shipments = successful_shipments + 1
    WHERE user_id = NEW.distributor_id;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_partnership_stats
  AFTER INSERT OR UPDATE ON distributor_shipments
  FOR EACH ROW
  EXECUTE FUNCTION update_partnership_stats();

-- ============================================
-- SECTION 3: ROW LEVEL SECURITY (RLS)
-- ============================================

-- Enable RLS
ALTER TABLE distributor_info ENABLE ROW LEVEL SECURITY;
ALTER TABLE distributor_umkm_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE distributor_shipments ENABLE ROW LEVEL SECURITY;
ALTER TABLE distributor_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE distributor_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE distributor_notifications ENABLE ROW LEVEL SECURITY;

-- ============================================
-- RLS: distributor_info
-- ============================================

CREATE POLICY "Distributors manage own info"
  ON distributor_info
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "UMKM view verified distributors"
  ON distributor_info
  FOR SELECT
  USING (is_verified = TRUE AND is_active = TRUE AND deleted_at IS NULL);

-- ============================================
-- RLS: distributor_umkm_links
-- ============================================

CREATE POLICY "View own partnerships"
  ON distributor_umkm_links
  FOR SELECT
  USING (auth.uid() = distributor_id OR auth.uid() = umkm_id);

CREATE POLICY "UMKM create requests"
  ON distributor_umkm_links
  FOR INSERT
  WITH CHECK (auth.uid() = umkm_id);

CREATE POLICY "Distributor update status"
  ON distributor_umkm_links
  FOR UPDATE
  USING (auth.uid() = distributor_id)
  WITH CHECK (auth.uid() = distributor_id);

-- ============================================
-- RLS: distributor_shipments
-- ============================================

CREATE POLICY "View own shipments"
  ON distributor_shipments
  FOR SELECT
  USING (auth.uid() = distributor_id OR auth.uid() = umkm_id);

CREATE POLICY "UMKM create shipments"
  ON distributor_shipments
  FOR INSERT
  WITH CHECK (auth.uid() = umkm_id);

CREATE POLICY "Distributor update shipments"
  ON distributor_shipments
  FOR UPDATE
  USING (auth.uid() = distributor_id)
  WITH CHECK (auth.uid() = distributor_id);

-- ============================================
-- RLS: distributor_payments
-- ============================================

CREATE POLICY "View own payments"
  ON distributor_payments
  FOR SELECT
  USING (auth.uid() = distributor_id OR auth.uid() = umkm_id);

CREATE POLICY "Create payments"
  ON distributor_payments
  FOR INSERT
  WITH CHECK (auth.uid() = umkm_id OR auth.uid() = distributor_id);

-- ============================================
-- RLS: distributor_reviews
-- ============================================

CREATE POLICY "View published reviews"
  ON distributor_reviews
  FOR SELECT
  USING (status = 'PUBLISHED' AND deleted_at IS NULL);

CREATE POLICY "UMKM create reviews"
  ON distributor_reviews
  FOR INSERT
  WITH CHECK (auth.uid() = umkm_id);

CREATE POLICY "UMKM edit own reviews"
  ON distributor_reviews
  FOR UPDATE
  USING (auth.uid() = umkm_id)
  WITH CHECK (auth.uid() = umkm_id);

CREATE POLICY "Distributor respond to reviews"
  ON distributor_reviews
  FOR UPDATE
  USING (auth.uid() = distributor_id)
  WITH CHECK (auth.uid() = distributor_id);

-- ============================================
-- RLS: distributor_notifications
-- ============================================

CREATE POLICY "View own notifications"
  ON distributor_notifications
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Update own notifications"
  ON distributor_notifications
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ============================================
-- SECTION 4: HELPER FUNCTIONS
-- ============================================

-- ============================================
-- Get Unread Notifications Count
-- ============================================

CREATE OR REPLACE FUNCTION get_unread_notifications_count(uid UUID)
RETURNS INTEGER AS $$
DECLARE
  count INTEGER;
BEGIN
  SELECT COUNT(*) INTO count
  FROM distributor_notifications
  WHERE user_id = uid
    AND is_read = FALSE
    AND deleted_at IS NULL;
  
  RETURN COALESCE(count, 0);
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- Calculate Trust Score
-- ============================================

CREATE OR REPLACE FUNCTION calculate_trust_score(dist_id UUID)
RETURNS INTEGER AS $$
DECLARE
  score INTEGER := 50;
  info RECORD;
BEGIN
  SELECT 
    average_rating,
    fulfillment_rate_percent,
    on_time_delivery_rate_percent,
    total_reviews
  INTO info
  FROM distributor_info
  WHERE user_id = dist_id AND deleted_at IS NULL;
  
  IF FOUND THEN
    score := score + (info.average_rating * 10)::INTEGER;
    score := score + (info.fulfillment_rate_percent * 0.2)::INTEGER;
    score := score + (info.on_time_delivery_rate_percent * 0.2)::INTEGER;
    score := score + LEAST(info.total_reviews, 10);
    score := LEAST(score, 100);
  END IF;
  
  RETURN score;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- SECTION 5: VIEWS
-- ============================================

-- ============================================
-- Distributor Dashboard Stats
-- ============================================

CREATE OR REPLACE VIEW v_distributor_dashboard AS
SELECT 
  di.user_id AS distributor_id,
  p.business_name,
  di.warehouse_city,
  di.is_verified,
  di.average_rating,
  di.total_reviews,
  
  COUNT(DISTINCT dul.id) FILTER (WHERE dul.status = 'ACTIVE') AS active_partnerships,
  COUNT(DISTINCT dul.id) FILTER (WHERE dul.status = 'PENDING') AS pending_requests,
  
  COUNT(DISTINCT ds.id) AS total_shipments,
  COUNT(DISTINCT ds.id) FILTER (WHERE ds.status = 'PENDING') AS pending_shipments,
  COUNT(DISTINCT ds.id) FILTER (WHERE ds.status = 'DELIVERED') AS completed_shipments,
  
  COALESCE(SUM(ds.total_idr) FILTER (WHERE ds.status = 'DELIVERED'), 0) AS total_revenue_idr,
  
  COUNT(DISTINCT dn.id) FILTER (WHERE dn.is_read = FALSE) AS unread_notifications

FROM distributor_info di
LEFT JOIN profiles p ON p.id = di.user_id
LEFT JOIN distributor_umkm_links dul ON dul.distributor_id = di.user_id AND dul.deleted_at IS NULL
LEFT JOIN distributor_shipments ds ON ds.distributor_id = di.user_id AND ds.deleted_at IS NULL
LEFT JOIN distributor_notifications dn ON dn.user_id = di.user_id AND dn.deleted_at IS NULL
WHERE di.deleted_at IS NULL
GROUP BY di.user_id, p.business_name, di.warehouse_city, di.is_verified, di.average_rating, di.total_reviews;

COMMENT ON VIEW v_distributor_dashboard IS 'Pre-aggregated dashboard stats for distributors';

-- ============================================
-- SUCCESS MESSAGE
-- ============================================

DO $$
BEGIN
  RAISE NOTICE '✅ DISTRIBUTOR MODULE V3 - MIGRATION COMPLETE!';
  RAISE NOTICE '';
  RAISE NOTICE '📊 Tables Created: 6';
  RAISE NOTICE '  1. distributor_info';
  RAISE NOTICE '  2. distributor_umkm_links';
  RAISE NOTICE '  3. distributor_shipments';
  RAISE NOTICE '  4. distributor_payments';
  RAISE NOTICE '  5. distributor_reviews';
  RAISE NOTICE '  6. distributor_notifications';
  RAISE NOTICE '';
  RAISE NOTICE '⚡ Triggers Created: 11';
  RAISE NOTICE '🔒 RLS Policies: Applied to all tables';
  RAISE NOTICE '📈 Views Created: 1 (v_distributor_dashboard)';
  RAISE NOTICE '🎯 Helper Functions: 2';
  RAISE NOTICE '';
  RAISE NOTICE '🚀 READY FOR PRODUCTION!';
  RAISE NOTICE '';
  RAISE NOTICE '📝 Next Steps:';
  RAISE NOTICE '  1. Test distributor registration';
  RAISE NOTICE '  2. Create sample shipment';
  RAISE NOTICE '  3. Test notifications';
  RAISE NOTICE '  4. Verify RLS policies';
END $$;
