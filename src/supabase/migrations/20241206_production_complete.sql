-- =====================================================
-- NUPI.ID PRODUCTION MIGRATION
-- Complete database schema for production deployment
-- =====================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- =====================================================
-- 1. PROFILES TABLE (extends auth.users)
-- =====================================================
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
    name TEXT NOT NULL,
    business_name TEXT NOT NULL,
    business_type TEXT NOT NULL,
    phone TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- RLS Policies for profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile"
    ON public.profiles FOR SELECT
    USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
    ON public.profiles FOR UPDATE
    USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile"
    ON public.profiles FOR INSERT
    WITH CHECK (auth.uid() = id);

-- =====================================================
-- 2. FINANCE TRANSACTIONS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS public.finance_transactions (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    tanggal DATE NOT NULL,
    kategori TEXT NOT NULL,
    tipe TEXT NOT NULL CHECK (tipe IN ('pemasukan', 'pengeluaran')),
    nominal DECIMAL(15, 2) NOT NULL,
    keterangan TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_finance_user_id ON public.finance_transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_finance_tanggal ON public.finance_transactions(tanggal);
CREATE INDEX IF NOT EXISTS idx_finance_tipe ON public.finance_transactions(tipe);
CREATE INDEX IF NOT EXISTS idx_finance_created ON public.finance_transactions(created_at);

-- RLS Policies
ALTER TABLE public.finance_transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own transactions" ON public.finance_transactions;
CREATE POLICY "Users can view own transactions"
    ON public.finance_transactions FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own transactions" ON public.finance_transactions;
CREATE POLICY "Users can insert own transactions"
    ON public.finance_transactions FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own transactions" ON public.finance_transactions;
CREATE POLICY "Users can update own transactions"
    ON public.finance_transactions FOR UPDATE
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own transactions" ON public.finance_transactions;
CREATE POLICY "Users can delete own transactions"
    ON public.finance_transactions FOR DELETE
    USING (auth.uid() = user_id);

-- =====================================================
-- 3. INVENTORY ITEMS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS public.inventory_items (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    nama_barang TEXT NOT NULL,
    kategori TEXT NOT NULL,
    stok_saat_ini INTEGER NOT NULL DEFAULT 0,
    stok_minimum INTEGER NOT NULL DEFAULT 0,
    harga_satuan DECIMAL(15, 2) NOT NULL,
    satuan TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_inventory_user_id ON public.inventory_items(user_id);
CREATE INDEX IF NOT EXISTS idx_inventory_kategori ON public.inventory_items(kategori);
CREATE INDEX IF NOT EXISTS idx_inventory_stok ON public.inventory_items(stok_saat_ini);

-- RLS Policies
ALTER TABLE public.inventory_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own inventory" ON public.inventory_items;
CREATE POLICY "Users can view own inventory"
    ON public.inventory_items FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own inventory" ON public.inventory_items;
CREATE POLICY "Users can insert own inventory"
    ON public.inventory_items FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own inventory" ON public.inventory_items;
CREATE POLICY "Users can update own inventory"
    ON public.inventory_items FOR UPDATE
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own inventory" ON public.inventory_items;
CREATE POLICY "Users can delete own inventory"
    ON public.inventory_items FOR DELETE
    USING (auth.uid() = user_id);

-- =====================================================
-- 4. INVENTORY MOVEMENTS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS public.inventory_movements (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    item_id UUID REFERENCES public.inventory_items(id) ON DELETE CASCADE NOT NULL,
    tanggal DATE NOT NULL,
    tipe TEXT NOT NULL CHECK (tipe IN ('masuk', 'keluar')),
    qty INTEGER NOT NULL,
    keterangan TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_movements_user_id ON public.inventory_movements(user_id);
CREATE INDEX IF NOT EXISTS idx_movements_item_id ON public.inventory_movements(item_id);
CREATE INDEX IF NOT EXISTS idx_movements_tanggal ON public.inventory_movements(tanggal);

-- RLS Policies
ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own movements" ON public.inventory_movements;
CREATE POLICY "Users can view own movements"
    ON public.inventory_movements FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own movements" ON public.inventory_movements;
CREATE POLICY "Users can insert own movements"
    ON public.inventory_movements FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own movements" ON public.inventory_movements;
CREATE POLICY "Users can delete own movements"
    ON public.inventory_movements FOR DELETE
    USING (auth.uid() = user_id);

-- =====================================================
-- 5. EMAIL VERIFICATION TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS public.email_verifications (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    token TEXT NOT NULL UNIQUE,
    verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    verified_at TIMESTAMPTZ
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_email_verifications_user_id ON public.email_verifications(user_id);
CREATE INDEX IF NOT EXISTS idx_email_verifications_token ON public.email_verifications(token);

-- RLS Policies
ALTER TABLE public.email_verifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own verifications" ON public.email_verifications;
CREATE POLICY "Users can view own verifications"
    ON public.email_verifications FOR SELECT
    USING (auth.uid() = user_id);

-- =====================================================
-- 6. STOCK ALERTS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS public.stock_alerts (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    item_id UUID REFERENCES public.inventory_items(id) ON DELETE CASCADE NOT NULL,
    alert_type TEXT NOT NULL CHECK (alert_type IN ('low_stock', 'out_of_stock')),
    sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    acknowledged BOOLEAN DEFAULT FALSE
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_stock_alerts_user_id ON public.stock_alerts(user_id);
CREATE INDEX IF NOT EXISTS idx_stock_alerts_item_id ON public.stock_alerts(item_id);

-- RLS Policies
ALTER TABLE public.stock_alerts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own alerts" ON public.stock_alerts;
CREATE POLICY "Users can view own alerts"
    ON public.stock_alerts FOR SELECT
    USING (auth.uid() = user_id);

-- =====================================================
-- SUCCESS MESSAGE
-- =====================================================
DO $$
BEGIN
  RAISE NOTICE '✅ Production schema migration completed!';
  RAISE NOTICE '📊 Tables created:';
  RAISE NOTICE '   - profiles';
  RAISE NOTICE '   - finance_transactions';
  RAISE NOTICE '   - inventory_items';
  RAISE NOTICE '   - inventory_movements';
  RAISE NOTICE '   - email_verifications';
  RAISE NOTICE '   - stock_alerts';
  RAISE NOTICE '🔒 RLS policies enabled for all tables';
END $$;
