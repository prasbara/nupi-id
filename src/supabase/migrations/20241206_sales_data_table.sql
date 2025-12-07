-- =====================================================
-- SALES DATA TABLE FOR TREND ANALYSIS
-- Migration untuk TrendPage.tsx
-- =====================================================

-- 1. SALES DATA TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS public.sales_data (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  tanggal DATE NOT NULL,
  produk TEXT NOT NULL,
  jumlah INTEGER NOT NULL,
  harga DECIMAL(15, 2) NOT NULL,
  total DECIMAL(15, 2) NOT NULL,
  sumber TEXT NOT NULL DEFAULT 'manual' CHECK (sumber IN ('manual', 'finance', 'inventory')),
  kategori TEXT,
  keterangan TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_sales_data_user_id ON public.sales_data(user_id);
CREATE INDEX IF NOT EXISTS idx_sales_data_tanggal ON public.sales_data(tanggal);
CREATE INDEX IF NOT EXISTS idx_sales_data_sumber ON public.sales_data(sumber);
CREATE INDEX IF NOT EXISTS idx_sales_data_produk ON public.sales_data(produk);
CREATE INDEX IF NOT EXISTS idx_sales_data_created ON public.sales_data(created_at);

-- =====================================================
-- 2. RLS POLICIES
-- =====================================================
ALTER TABLE public.sales_data ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own sales data" ON public.sales_data;
CREATE POLICY "Users can view own sales data"
  ON public.sales_data FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own sales data" ON public.sales_data;
CREATE POLICY "Users can insert own sales data"
  ON public.sales_data FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own sales data" ON public.sales_data;
CREATE POLICY "Users can update own sales data"
  ON public.sales_data FOR UPDATE
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own sales data" ON public.sales_data;
CREATE POLICY "Users can delete own sales data"
  ON public.sales_data FOR DELETE
  USING (auth.uid() = user_id);

-- =====================================================
-- 3. VIEWS FOR ANALYTICS
-- =====================================================

-- Monthly trend view
DROP VIEW IF EXISTS public.sales_trends_monthly;
CREATE OR REPLACE VIEW public.sales_trends_monthly AS
SELECT 
  user_id,
  DATE_TRUNC('month', tanggal)::date as bulan,
  COUNT(*) as total_transaksi,
  COUNT(DISTINCT produk) as total_produk,
  SUM(jumlah) as total_qty,
  SUM(total) as total_nilai,
  AVG(total) as rata_rata,
  MAX(total) as nilai_tertinggi,
  MIN(total) as nilai_terendah,
  sumber
FROM public.sales_data
GROUP BY user_id, DATE_TRUNC('month', tanggal), sumber
ORDER BY bulan DESC;

-- Weekly trend view
DROP VIEW IF EXISTS public.sales_trends_weekly;
CREATE OR REPLACE VIEW public.sales_trends_weekly AS
SELECT 
  user_id,
  DATE_TRUNC('week', tanggal)::date as minggu,
  COUNT(*) as total_transaksi,
  SUM(jumlah) as total_qty,
  SUM(total) as total_nilai,
  AVG(total) as rata_rata,
  sumber
FROM public.sales_data
GROUP BY user_id, DATE_TRUNC('week', tanggal), sumber
ORDER BY minggu DESC;

-- Daily trend view
DROP VIEW IF EXISTS public.sales_trends_daily;
CREATE OR REPLACE VIEW public.sales_trends_daily AS
SELECT 
  user_id,
  tanggal,
  COUNT(*) as total_transaksi,
  SUM(jumlah) as total_qty,
  SUM(total) as total_nilai,
  AVG(total) as rata_rata,
  sumber
FROM public.sales_data
GROUP BY user_id, tanggal, sumber
ORDER BY tanggal DESC;

-- Product performance view
DROP VIEW IF EXISTS public.sales_by_product;
CREATE OR REPLACE VIEW public.sales_by_product AS
SELECT 
  user_id,
  produk,
  COUNT(*) as total_transaksi,
  SUM(jumlah) as total_qty,
  SUM(total) as total_nilai,
  AVG(harga) as harga_rata_rata,
  MAX(tanggal) as transaksi_terakhir,
  kategori
FROM public.sales_data
GROUP BY user_id, produk, kategori
ORDER BY total_nilai DESC;

-- Category performance view
DROP VIEW IF EXISTS public.sales_by_category;
CREATE OR REPLACE VIEW public.sales_by_category AS
SELECT 
  user_id,
  COALESCE(kategori, 'Tanpa Kategori') as kategori,
  COUNT(*) as total_transaksi,
  COUNT(DISTINCT produk) as total_produk,
  SUM(jumlah) as total_qty,
  SUM(total) as total_nilai,
  AVG(total) as rata_rata
FROM public.sales_data
GROUP BY user_id, kategori
ORDER BY total_nilai DESC;

-- =====================================================
-- 4. FUNCTIONS
-- =====================================================

-- Function: Get sales summary
CREATE OR REPLACE FUNCTION get_sales_summary(p_user_id UUID, p_start_date DATE, p_end_date DATE)
RETURNS TABLE(
  total_transaksi BIGINT,
  total_produk BIGINT,
  total_qty BIGINT,
  total_nilai NUMERIC,
  rata_rata NUMERIC,
  sumber TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    COUNT(*)::BIGINT,
    COUNT(DISTINCT produk)::BIGINT,
    SUM(jumlah)::BIGINT,
    SUM(total)::NUMERIC,
    AVG(total)::NUMERIC,
    s.sumber
  FROM public.sales_data s
  WHERE s.user_id = p_user_id
    AND s.tanggal BETWEEN p_start_date AND p_end_date
  GROUP BY s.sumber;
END;
$$ LANGUAGE plpgsql STABLE;

-- Function: Get top products
CREATE OR REPLACE FUNCTION get_top_products(p_user_id UUID, p_limit INTEGER DEFAULT 10)
RETURNS TABLE(
  produk TEXT,
  total_qty BIGINT,
  total_nilai NUMERIC,
  transaksi_count BIGINT
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    s.produk,
    SUM(s.jumlah)::BIGINT as total_qty,
    SUM(s.total)::NUMERIC as total_nilai,
    COUNT(*)::BIGINT as transaksi_count
  FROM public.sales_data s
  WHERE s.user_id = p_user_id
  GROUP BY s.produk
  ORDER BY total_nilai DESC
  LIMIT p_limit;
END;
$$ LANGUAGE plpgsql STABLE;

-- Function: Calculate growth rate
CREATE OR REPLACE FUNCTION calculate_sales_growth(p_user_id UUID)
RETURNS TABLE(
  bulan DATE,
  total_nilai NUMERIC,
  growth_rate NUMERIC
) AS $$
BEGIN
  RETURN QUERY
  WITH monthly_sales AS (
    SELECT 
      DATE_TRUNC('month', tanggal)::date as bulan,
      SUM(total) as total_nilai
    FROM public.sales_data
    WHERE user_id = p_user_id
    GROUP BY DATE_TRUNC('month', tanggal)
    ORDER BY bulan
  )
  SELECT 
    m.bulan,
    m.total_nilai,
    CASE 
      WHEN LAG(m.total_nilai) OVER (ORDER BY m.bulan) IS NULL THEN 0
      ELSE ((m.total_nilai - LAG(m.total_nilai) OVER (ORDER BY m.bulan)) / 
            LAG(m.total_nilai) OVER (ORDER BY m.bulan) * 100)
    END as growth_rate
  FROM monthly_sales m;
END;
$$ LANGUAGE plpgsql STABLE;

-- =====================================================
-- 5. TRIGGERS
-- =====================================================

-- Trigger: Update updated_at timestamp
CREATE OR REPLACE FUNCTION update_sales_data_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_sales_data_timestamp ON public.sales_data;
CREATE TRIGGER trigger_update_sales_data_timestamp
  BEFORE UPDATE ON public.sales_data
  FOR EACH ROW
  EXECUTE FUNCTION update_sales_data_timestamp();

-- Trigger: Auto-calculate total
CREATE OR REPLACE FUNCTION calculate_sales_total()
RETURNS TRIGGER AS $$
BEGIN
  NEW.total = NEW.jumlah * NEW.harga;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_calculate_sales_total ON public.sales_data;
CREATE TRIGGER trigger_calculate_sales_total
  BEFORE INSERT OR UPDATE ON public.sales_data
  FOR EACH ROW
  EXECUTE FUNCTION calculate_sales_total();

-- =====================================================
-- SUCCESS MESSAGE
-- =====================================================
DO $$
BEGIN
  RAISE NOTICE '✅ Sales data table created successfully!';
  RAISE NOTICE '📊 Table: sales_data';
  RAISE NOTICE '📈 Views: 5 analytical views created';
  RAISE NOTICE '🔧 Functions: 3 helper functions created';
  RAISE NOTICE '⚡ Triggers: 2 triggers enabled';
  RAISE NOTICE '🔒 RLS: Enabled with user-scoped policies';
  RAISE NOTICE '🚀 Ready for TrendPage migration!';
END $$;
