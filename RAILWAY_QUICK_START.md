# RAILWAY DEPLOYMENT QUICK START

## 3 Langkah Utama:

### 1️⃣ Local Setup (di komputer Anda)
Buat file `.env.local` (JANGAN commit):
```
VITE_SUPABASE_URL=https://bntmnuhnednvsttmolwq.supabase.co
VITE_SUPABASE_ANON_KEY=your-key-here
VITE_GROQ_API_KEY=your-key-here
```

### 2️⃣ Push ke GitHub
```bash
git add .
git commit -m "Setup Railway deployment"
git push origin main
```

**PENTING:** `.env.local` tidak akan ter-push (sudah di `.gitignore`)

### 3️⃣ Deploy ke Railway
1. Buka https://railway.app
2. Login dengan GitHub
3. "New Project" → "Deploy from GitHub"
4. Select repository Anda
5. Railway akan detect Vite otomatis
6. Di tab "Variables", set:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_GROQ_API_KEY`
7. Click "Deploy"

## Selesai! 🎉

Aplikasi akan di-deploy otomatis setiap kali Anda push ke GitHub.

**API Keys aman di Railway, tidak di GitHub.**

---

Lihat `RAILWAY_DEPLOYMENT.md` untuk guide lengkap.
