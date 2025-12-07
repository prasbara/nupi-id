"""
Groq AI Service - All AI features
- Finance analysis
- Trend forecasting
- Social media caption generation  
- Chatbot assistant
- Inventory optimization
"""

from groq import Groq
from typing import Dict, Any, List, Optional
import json
from loguru import logger
from ..config import settings


class GroqService:
    """Groq AI service untuk semua AI features"""
    
    def __init__(self):
        if not settings.GROQ_API_KEY:
            logger.warning("GROQ_API_KEY not set - AI features akan disabled")
            self.client = None
        else:
            self.client = Groq(api_key=settings.GROQ_API_KEY)
        
        self.model = settings.GROQ_MODEL
        self.fallback_model = settings.GROQ_FALLBACK_MODEL
        self.max_tokens = settings.GROQ_MAX_TOKENS
        self.temperature = settings.GROQ_TEMPERATURE
    
    def is_available(self) -> bool:
        """Check if Groq API is available"""
        return self.client is not None
    
    async def chat_completion(
        self,
        messages: List[Dict[str, str]],
        max_tokens: Optional[int] = None,
        temperature: Optional[float] = None
    ) -> str:
        """Generic chat completion"""
        if not self.is_available():
            return "AI service tidak tersedia. Pastikan GROQ_API_KEY sudah diset."
        
        try:
            response = self.client.chat.completions.create(
                model=self.model,
                messages=messages,
                max_tokens=max_tokens or self.max_tokens,
                temperature=temperature or self.temperature
            )
            return response.choices[0].message.content
        
        except Exception as e:
            logger.error(f"Groq API error: {str(e)}")
            
            # Try fallback model
            try:
                logger.info(f"Trying fallback model: {self.fallback_model}")
                response = self.client.chat.completions.create(
                    model=self.fallback_model,
                    messages=messages,
                    max_tokens=max_tokens or self.max_tokens,
                    temperature=temperature or self.temperature
                )
                return response.choices[0].message.content
            except Exception as fallback_error:
                logger.error(f"Fallback model error: {str(fallback_error)}")
                return "Maaf, terjadi kesalahan pada layanan AI. Silakan coba lagi nanti."
    
    async def analyze_finance(
        self,
        transactions: List[Dict[str, Any]],
        business_type: str = "umum"
    ) -> Dict[str, Any]:
        """Analyze keuangan dengan Groq AI"""
        
        # Calculate basic metrics
        total_income = sum(t['amount'] for t in transactions if t.get('type') == 'pemasukan')
        total_expense = sum(t['amount'] for t in transactions if t.get('type') == 'pengeluaran')
        profit = total_income - total_expense
        
        # Category breakdown
        categories = {}
        for t in transactions:
            cat = t.get('category', 'Lainnya')
            if cat not in categories:
                categories[cat] = 0
            categories[cat] += t['amount'] if t['type'] == 'pengeluaran' else 0
        
        # Build prompt
        prompt = f"""Anda adalah financial advisor untuk UMKM bidang {business_type}.

**Data Keuangan:**
- Total Pemasukan: Rp {total_income:,}
- Total Pengeluaran: Rp {total_expense:,}
- Laba/Rugi: Rp {profit:,}
- Jumlah Transaksi: {len(transactions)}

**Breakdown Kategori Pengeluaran:**
{chr(10).join([f"- {cat}: Rp {amount:,}" for cat, amount in list(categories.items())[:5]])}

Berikan analisis dalam format JSON:
{{
  "ringkasan": "ringkasan kondisi keuangan dalam 1-2 kalimat",
  "insights": ["insight 1", "insight 2", "insight 3"],
  "rekomendasi": ["rekomendasi actionable 1", "rekomendasi 2", "rekomendasi 3"],
  "peringatan": ["peringatan jika ada masalah serius"],
  "kategori_tertinggi": "nama kategori dengan pengeluaran tertinggi",
  "health_score": 85
}}

Gunakan bahasa Indonesia sederhana dan actionable untuk pemilik UMKM."""
        
        messages = [
            {
                "role": "system",
                "content": "Anda adalah AI financial advisor ahli UMKM Indonesia. Berikan analisis praktis dan actionable."
            },
            {"role": "user", "content": prompt}
        ]
        
        response = await self.chat_completion(messages, max_tokens=800)
        
        # Parse JSON
        try:
            # Extract JSON from response
            if "```json" in response:
                response = response.split("```json")[1].split("```")[0].strip()
            elif "```" in response:
                response = response.split("```")[1].split("```")[0].strip()
            
            result = json.loads(response)
            return result
        except Exception as e:
            logger.error(f"Failed to parse AI response: {e}")
            return {
                "ringkasan": "Analisis berhasil dilakukan",
                "insights": [f"Total pemasukan: Rp {total_income:,}", f"Laba: Rp {profit:,}"],
                "rekomendasi": ["Pantau pengeluaran secara berkala"],
                "peringatan": [],
                "health_score": 75
            }
    
    async def predict_sales_trend(
        self,
        historical_data: List[Dict[str, Any]],
        business_type: str,
        days: int = 30
    ) -> Dict[str, Any]:
        """Prediksi trend penjualan"""
        
        # Calculate metrics
        recent_sales = [d['amount'] for d in historical_data[-7:]]
        avg_sales = sum(recent_sales) / len(recent_sales) if recent_sales else 0
        
        prompt = f"""Prediksi trend penjualan untuk UMKM {business_type}.

**Data 7 Hari Terakhir:**
{chr(10).join([f"- Hari {i+1}: Rp {amount:,}" for i, amount in enumerate(recent_sales)])}

**Rata-rata:** Rp {avg_sales:,}/hari

Prediksi {days} hari ke depan dalam JSON:
{{
  "trend": "naik/stabil/turun",
  "prediksi_harian": {int(avg_sales)},
  "confidence": 85,
  "faktor_pendukung": ["faktor 1", "faktor 2"],
  "rekomendasi_strategi": ["strategi actionable 1", "strategi 2"]
}}

Pertimbangkan musim, hari libur, dan trend {business_type}."""
        
        messages = [
            {"role": "system", "content": "Anda AI business analyst UMKM Indonesia."},
            {"role": "user", "content": prompt}
        ]
        
        response = await self.chat_completion(messages, max_tokens=600)
        
        try:
            if "```json" in response:
                response = response.split("```json")[1].split("```")[0].strip()
            result = json.loads(response)
            return result
        except:
            return {
                "trend": "stabil",
                "prediksi_harian": int(avg_sales),
                "confidence": 70,
                "rekomendasi_strategi": ["Pantau penjualan harian"]
            }
    
    async def generate_social_caption(
        self,
        product_name: str,
        product_category: str,
        target_audience: str = "umum",
        tone: str = "friendly"
    ) -> Dict[str, Any]:
        """Generate social media caption"""
        
        prompt = f"""Generate 3 variasi caption Instagram untuk produk UMKM:

**Produk:** {product_name}
**Kategori:** {product_category}
**Target:** {target_audience}
**Tone:** {tone}

Format JSON:
{{
  "captions": [
    {{
      "text": "caption menarik dengan emoji",
      "hashtags": ["hashtag1", "hashtag2", "hashtag3"],
      "cta": "call to action"
    }}
  ]
}}

Requirements:
- Max 150 karakter per caption
- Include emoji relevan
- Hashtag trending + niche
- CTA menarik
- Bahasa Indonesia casual"""
        
        messages = [
            {"role": "system", "content": "Anda social media expert untuk UMKM Indonesia."},
            {"role": "user", "content": prompt}
        ]
        
        response = await self.chat_completion(messages, max_tokens=800, temperature=0.9)
        
        try:
            if "```json" in response:
                response = response.split("```json")[1].split("```")[0].strip()
            result = json.loads(response)
            return result
        except:
            return {
                "captions": [{
                    "text": f"✨ {product_name} hadir untuk Anda! 🎉",
                    "hashtags": ["umkm", "produklokal", product_category.lower()],
                    "cta": "Order sekarang!"
                }]
            }
    
    async def chatbot_assistant(
        self,
        user_message: str,
        context: Dict[str, Any],
        business_type: str,
        conversation_history: Optional[List[Dict[str, str]]] = None
    ) -> str:
        """AI chatbot assistant"""
        
        # Build context from data
        context_text = f"Anda adalah AI assistant untuk UMKM {business_type}.\n\n"
        
        if 'transactions' in context:
            trans = context['transactions']
            total_income = sum(t.get('amount', 0) for t in trans if t.get('type') == 'pemasukan')
            total_expense = sum(t.get('amount', 0) for t in trans if t.get('type') == 'pengeluaran')
            context_text += f"""**Data Keuangan:**
- Pemasukan: Rp {total_income:,}
- Pengeluaran: Rp {total_expense:,}
- Laba: Rp {(total_income - total_expense):,}

"""
        
        if 'inventory' in context:
            items = context['inventory']
            low_stock = [i for i in items if i.get('current_stock', 0) <= i.get('minimum_stock', 10)]
            context_text += f"""**Data Inventory:**
- Total Item: {len(items)}
- Stok Rendah: {len(low_stock)}

"""
        
        context_text += """**Tugas:**
- Jawab pertanyaan tentang bisnis
- Berikan insight dari data
- Saran actionable
- Bahasa Indonesia sederhana"""
        
        messages = [{"role": "system", "content": context_text}]
        
        if conversation_history:
            messages.extend(conversation_history[-5:])
        
        messages.append({"role": "user", "content": user_message})
        
        response = await self.chat_completion(messages, max_tokens=500)
        return response
    
    async def analyze_inventory(
        self,
        items: List[Dict[str, Any]],
        business_type: str
    ) -> Dict[str, Any]:
        """Inventory optimization analysis"""
        
        low_stock_items = [i for i in items if i.get('current_stock', 0) <= i.get('minimum_stock', 10)]
        
        prompt = f"""Analisis inventory UMKM {business_type}:

**Data:**
- Total Item: {len(items)}
- Item Stok Rendah: {len(low_stock_items)}

**Item Prioritas:**
{chr(10).join([f"- {i['name']}: {i['current_stock']} {i.get('unit', 'pcs')}" for i in low_stock_items[:5]])}

Format JSON:
{{
  "ringkasan": "kondisi inventory",
  "prioritas_restock": [
    {{"item": "nama", "qty": 100, "urgency": "high"}}
  ],
  "optimasi": ["tips 1", "tips 2"],
  "inventory_score": 75
}}"""
        
        messages = [
            {"role": "system", "content": "Anda inventory management expert UMKM."},
            {"role": "user", "content": prompt}
        ]
        
        response = await self.chat_completion(messages, max_tokens=700)
        
        try:
            if "```json" in response:
                response = response.split("```json")[1].split("```")[0].strip()
            result = json.loads(response)
            return result
        except:
            return {
                "ringkasan": "Inventory perlu optimasi",
                "prioritas_restock": [{"item": i['name'], "urgency": "high"} for i in low_stock_items[:3]],
                "inventory_score": 70
            }


# Singleton instance
groq_service = GroqService()
