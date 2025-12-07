-- Nupi.id Database Schema untuk Supabase
-- Production-ready schema dengan Row Level Security (RLS)

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- 1. PROFILES TABLE (extends auth.users)
-- ============================================
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID REFERENCES auth.users(id) PRIMARY KEY,
    name TEXT NOT NULL,
    business_name TEXT NOT NULL,
    business_type TEXT NOT NULL,
    phone TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- RLS Policies for profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own profile"
    ON public.profiles FOR SELECT
    USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
    ON public.profiles FOR UPDATE
    USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
    ON public.profiles FOR INSERT
    WITH CHECK (auth.uid() = id);

-- ============================================
-- 2. FINANCE TRANSACTIONS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.finance_transactions (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    tanggal DATE NOT NULL,
    kategori TEXT NOT NULL,
    tipe TEXT NOT NULL CHECK (tipe IN ('pemasukan', 'pengeluaran')),
    nominal DECIMAL(15, 2) NOT NULL,
    keterangan TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_finance_user_id ON public.finance_transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_finance_tanggal ON public.finance_transactions(tanggal);
CREATE INDEX IF NOT EXISTS idx_finance_tipe ON public.finance_transactions(tipe);

-- RLS Policies for finance_transactions
ALTER TABLE public.finance_transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own transactions"
    ON public.finance_transactions FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own transactions"
    ON public.finance_transactions FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own transactions"
    ON public.finance_transactions FOR UPDATE
    USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own transactions"
    ON public.finance_transactions FOR DELETE
    USING (auth.uid() = user_id);

-- ============================================
-- 3. INVENTORY ITEMS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.inventory_items (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    nama_barang TEXT NOT NULL,
    kategori TEXT NOT NULL,
    stok_saat_ini INTEGER NOT NULL DEFAULT 0,
    stok_minimum INTEGER NOT NULL DEFAULT 0,
    harga_satuan DECIMAL(15, 2) NOT NULL,
    satuan TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_inventory_user_id ON public.inventory_items(user_id);
CREATE INDEX IF NOT EXISTS idx_inventory_kategori ON public.inventory_items(kategori);

-- RLS Policies for inventory_items
ALTER TABLE public.inventory_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own inventory"
    ON public.inventory_items FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own inventory"
    ON public.inventory_items FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own inventory"
    ON public.inventory_items FOR UPDATE
    USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own inventory"
    ON public.inventory_items FOR DELETE
    USING (auth.uid() = user_id);

-- ============================================
-- 4. INVENTORY MOVEMENTS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.inventory_movements (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    item_id UUID REFERENCES public.inventory_items(id) ON DELETE CASCADE NOT NULL,
    tanggal DATE NOT NULL,
    tipe TEXT NOT NULL CHECK (tipe IN ('masuk', 'keluar')),
    jumlah INTEGER NOT NULL,
    keterangan TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_movements_user_id ON public.inventory_movements(user_id);
CREATE INDEX IF NOT EXISTS idx_movements_item_id ON public.inventory_movements(item_id);
CREATE INDEX IF NOT EXISTS idx_movements_tanggal ON public.inventory_movements(tanggal);

-- RLS Policies for inventory_movements
ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own movements"
    ON public.inventory_movements FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own movements"
    ON public.inventory_movements FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own movements"
    ON public.inventory_movements FOR UPDATE
    USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own movements"
    ON public.inventory_movements FOR DELETE
    USING (auth.uid() = user_id);

-- ============================================
-- 5. AI CHAT HISTORY TABLE (for Assistant)
-- ============================================
CREATE TABLE IF NOT EXISTS public.chat_history (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
    content TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_chat_user_id ON public.chat_history(user_id);
CREATE INDEX IF NOT EXISTS idx_chat_created_at ON public.chat_history(created_at);

-- RLS Policies for chat_history
ALTER TABLE public.chat_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own chat history"
    ON public.chat_history FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own chat messages"
    ON public.chat_history FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own chat history"
    ON public.chat_history FOR DELETE
    USING (auth.uid() = user_id);

-- ============================================
-- 6. SOCIAL MEDIA CONTENT TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.social_media_content (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    platform TEXT NOT NULL,
    content_type TEXT NOT NULL,
    caption TEXT,
    metadata JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_social_user_id ON public.social_media_content(user_id);
CREATE INDEX IF NOT EXISTS idx_social_platform ON public.social_media_content(platform);

-- RLS Policies for social_media_content
ALTER TABLE public.social_media_content ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own social content"
    ON public.social_media_content FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own social content"
    ON public.social_media_content FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own social content"
    ON public.social_media_content FOR DELETE
    USING (auth.uid() = user_id);

-- ============================================
-- FUNCTIONS & TRIGGERS
-- ============================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers for updated_at
CREATE TRIGGER update_profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_finance_updated_at
    BEFORE UPDATE ON public.finance_transactions
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_inventory_updated_at
    BEFORE UPDATE ON public.inventory_items
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Function to create profile on user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, name, business_name, business_type)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'name', 'User'),
        COALESCE(NEW.raw_user_meta_data->>'business_name', 'My Business'),
        COALESCE(NEW.raw_user_meta_data->>'business_type', 'Lainnya')
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to auto-create profile
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_user();

-- ============================================
-- VIEWS FOR ANALYTICS
-- ============================================

-- Finance Summary View
CREATE OR REPLACE VIEW public.finance_summary AS
SELECT 
    user_id,
    DATE_TRUNC('month', tanggal) as month,
    SUM(CASE WHEN tipe = 'pemasukan' THEN nominal ELSE 0 END) as total_pemasukan,
    SUM(CASE WHEN tipe = 'pengeluaran' THEN nominal ELSE 0 END) as total_pengeluaran,
    SUM(CASE WHEN tipe = 'pemasukan' THEN nominal ELSE -nominal END) as saldo
FROM public.finance_transactions
GROUP BY user_id, DATE_TRUNC('month', tanggal);

-- Inventory Low Stock View
CREATE OR REPLACE VIEW public.inventory_low_stock AS
SELECT 
    id,
    user_id,
    nama_barang,
    kategori,
    stok_saat_ini,
    stok_minimum,
    harga_satuan,
    satuan,
    (stok_saat_ini * harga_satuan) as nilai_stok
FROM public.inventory_items
WHERE stok_saat_ini <= stok_minimum;
