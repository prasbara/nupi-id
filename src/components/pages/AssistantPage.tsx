import { useState, useEffect, useRef } from 'react';
import { Send, Bot, User, Sparkles, DollarSign, Package, FileText } from 'lucide-react';
import { queryAssistantAI } from '../../utils/groqClient';
import { FinanceEngine, Transaction } from '../../utils/financeEngine';
import { InventoryEngine, InventoryItem, StockMovement } from '../../utils/inventoryEngine';
import { safeGetJSON, STORAGE_KEYS, sanitize } from '../../utils/safeStorage';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

export function AssistantPage() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      role: 'assistant',
      content:
        'Halo! Saya **Nupi.id AI Assistant** 👋\n\nSaya bisa membantu Anda dengan:\n\n💰 **Keuangan** - Analisis cashflow, laba rugi, dan rekomendasi\n📦 **Inventory** - Prediksi stok habis dan rekomendasi restock\n📋 **Legalitas** - Info izin dan persyaratan UMKM\n💬 **Pertanyaan Umum** - Tips bisnis, motivasi, dan saran\n\nAda yang bisa saya bantu?',
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isTyping) return;

    // Sanitize user input
    const sanitizedInput = sanitize.string(input, 1000);

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: sanitizedInput,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsTyping(true);

    // Get context data with safe storage
    const savedTransactions = safeGetJSON<Transaction[]>(STORAGE_KEYS.TRANSACTIONS, []);
    const savedItems = safeGetJSON<InventoryItem[]>(STORAGE_KEYS.INVENTORY_ITEMS, []);
    const savedMovements = safeGetJSON<StockMovement[]>(STORAGE_KEYS.INVENTORY_MOVEMENTS, []);

    const context: any = {};
    if (savedTransactions && savedTransactions.length > 0) {
      context.transactions = savedTransactions;
    }
    if (savedItems && savedItems.length > 0) {
      context.items = savedItems;
    }
    if (savedMovements && savedMovements.length > 0) {
      context.movements = savedMovements;
    }

    try {
      // Call Groq AI
      const response = await queryAssistantAI(sanitizedInput, context);

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: response,
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (error) {
      // Fallback to local analysis
      const fallbackResponse = getFallbackResponse(sanitizedInput, context);
      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: fallbackResponse,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, assistantMessage]);
    } finally {
      setIsTyping(false);
    }
  };

  const getFallbackResponse = (query: string, context: any): string => {
    const lower = query.toLowerCase();

    // Finance query
    if (
      lower.includes('keuangan') ||
      lower.includes('uang') ||
      lower.includes('pemasukan') ||
      lower.includes('pengeluaran') ||
      lower.includes('cashflow') ||
      lower.includes('laba') ||
      lower.includes('rugi')
    ) {
      if (context.transactions && context.transactions.length > 0) {
        const analysis = FinanceEngine.analyze(context.transactions);
        
        // Build detailed response with tables
        let response = `💰 **ANALISIS KEUANGAN LENGKAP**\n\n`;
        response += `📊 **Ringkasan:**\n${analysis.summary}\n\n`;
        
        // Add financial metrics table
        response += `📈 **Metrik Keuangan:**\n`;
        response += `┌─────────────────────┬──────────────────┐\n`;
        response += `│ Metrik              │ Nilai            │\n`;
        response += `├─────────────────────┼──────────────────┤\n`;
        response += `│ Total Pemasukan     │ Rp ${analysis.totalPemasukan.toLocaleString('id-ID').padEnd(12)} │\n`;
        response += `│ Total Pengeluaran   │ Rp ${analysis.totalPengeluaran.toLocaleString('id-ID').padEnd(12)} │\n`;
        response += `│ Laba/Rugi Bersih    │ Rp ${analysis.saldo.toLocaleString('id-ID').padEnd(12)} │\n`;
        response += `│ Margin Keuntungan   │ ${((analysis.saldo / analysis.totalPemasukan) * 100).toFixed(1)}%           │\n`;
        response += `└─────────────────────┴──────────────────┘\n\n`;
        
        // Top spending categories
        const kategoriBelanja = analysis.details.kategoriPengeluaran
          .sort((a: any, b: any) => b.total - a.total)
          .slice(0, 5);
        
        if (kategoriBelanja.length > 0) {
          response += `💸 **Top 5 Pengeluaran:**\n`;
          kategoriBelanja.forEach((k: any, idx: number) => {
            const percentage = ((k.total / analysis.totalPengeluaran) * 100).toFixed(1);
            response += `${idx + 1}. ${k.kategori}: Rp ${k.total.toLocaleString('id-ID')} (${percentage}%)\n`;
          });
          response += `\n`;
        }
        
        response += `💡 **Insights:**\n${analysis.insights.map((i: string) => `• ${i}`).join('\n')}\n\n`;
        response += `✅ **Rekomendasi:**\n${analysis.rekomendasi.map((r: string) => `• ${r}`).join('\n')}`;
        
        return response;
      }
      return '❌ Belum ada data transaksi. Silakan tambahkan transaksi terlebih dahulu di tab **Keuangan** atau upload file Excel/CSV.';
    }

    // Inventory query
    if (lower.includes('stok') || lower.includes('barang') || lower.includes('inventory') || lower.includes('produk')) {
      if (context.items && context.items.length > 0) {
        const analysis = InventoryEngine.predictStock(context.items, context.movements || []);
        
        let response = `📦 **ANALISIS INVENTORY LENGKAP**\n\n`;
        
        // Count statistics
        const totalItems = context.items.length;
        const lowStockItems = context.items.filter((item: InventoryItem) => 
          item.stokSekarang <= item.stokMinimum
        ).length;
        const criticalStockItems = context.items.filter((item: InventoryItem) => 
          item.stokSekarang <= Math.ceil(item.stokMinimum / 2)
        ).length;
        const outOfStockItems = context.items.filter((item: InventoryItem) => 
          item.stokSekarang === 0
        ).length;
        
        response += `📊 **Statistik Inventory:**\n`;
        response += `┌────────────────────────┬────────┐\n`;
        response += `│ Metrik                 │ Jumlah │\n`;
        response += `├────────────────────────┼────────┤\n`;
        response += `│ Total Barang           │ ${totalItems.toString().padEnd(6)} │\n`;
        response += `│ Stok Rendah            │ ${lowStockItems.toString().padEnd(6)} │\n`;
        response += `│ Stok Kritis            │ ${criticalStockItems.toString().padEnd(6)} │\n`;
        response += `│ Habis (Out of Stock)   │ ${outOfStockItems.toString().padEnd(6)} │\n`;
        response += `└────────────────────────┴────────┘\n\n`;
        
        // List items with stock status
        response += `📋 **Daftar Barang:**\n`;
        context.items.forEach((item: InventoryItem) => {
          const status = item.stokSekarang === 0 ? '🔴 HABIS' : 
                        item.stokSekarang <= Math.ceil(item.stokMinimum / 2) ? '🟠 KRITIS' :
                        item.stokSekarang <= item.stokMinimum ? '🟡 RENDAH' : '🟢 AMAN';
          response += `${status} ${item.nama}: ${item.stokSekarang} ${item.satuan} (Min: ${item.stokMinimum})\n`;
        });
        
        response += `\n${analysis.summary}\n\n`;
        
        // Predictions
        if (analysis.predictions && analysis.predictions.length > 0) {
          response += `⚠️ **Prediksi Stok Habis (7 hari ke depan):**\n`;
          analysis.predictions.forEach((pred: any) => {
            response += `• ${pred.nama}: Habis dalam ${pred.hariSampaiHabis} hari (${pred.tanggalHabis})\n`;
          });
          response += `\n`;
        }
        
        response += `✅ **Rekomendasi:**\n${analysis.rekomendasi.map((r: string) => `• ${r}`).join('\n')}`;
        
        return response;
      }
      return '❌ Belum ada data inventory. Silakan tambahkan barang terlebih dahulu di tab **Inventory**.';
    }

    // Combined/Overview query
    if (
      lower.includes('ringkasan') ||
      lower.includes('overview') ||
      lower.includes('semua') ||
      lower.includes('keseluruhan') ||
      lower.includes('bisnis saya') ||
      lower.includes('bagaimana')
    ) {
      let response = `🚀 **OVERVIEW BISNIS ANDA**\n\n`;
      
      // Finance section
      if (context.transactions && context.transactions.length > 0) {
        const finAnalysis = FinanceEngine.analyze(context.transactions);
        response += `💰 **Keuangan:**\n`;
        response += `• Total Transaksi: ${context.transactions.length}\n`;
        response += `• Total Pemasukan: Rp ${finAnalysis.totalPemasukan.toLocaleString('id-ID')}\n`;
        response += `• Total Pengeluaran: Rp ${finAnalysis.totalPengeluaran.toLocaleString('id-ID')}\n`;
        response += `• Laba/Rugi: Rp ${finAnalysis.saldo.toLocaleString('id-ID')} (${finAnalysis.saldo >= 0 ? '✅ Untung' : '❌ Rugi'})\n\n`;
      } else {
        response += `💰 **Keuangan:** ⚠️ Belum ada data\n\n`;
      }
      
      // Inventory section
      if (context.items && context.items.length > 0) {
        const lowStock = context.items.filter((item: InventoryItem) => 
          item.stokSekarang <= item.stokMinimum
        ).length;
        response += `📦 **Inventory:**\n`;
        response += `• Total Barang: ${context.items.length}\n`;
        response += `• Stok Rendah: ${lowStock}\n`;
        response += `• Status: ${lowStock > 0 ? '⚠️ Perlu restock' : '✅ Aman'}\n\n`;
      } else {
        response += `📦 **Inventory:** ⚠️ Belum ada data\n\n`;
      }
      
      // Quick recommendations
      response += `✅ **Rekomendasi Cepat:**\n`;
      if (context.transactions && context.transactions.length > 0) {
        const finAnalysis = FinanceEngine.analyze(context.transactions);
        if (finAnalysis.saldo < 0) {
          response += `• 💰 Fokus tingkatkan pemasukan atau kurangi pengeluaran\n`;
        }
      }
      if (context.items && context.items.length > 0) {
        const lowStock = context.items.filter((item: InventoryItem) => 
          item.stokSekarang <= item.stokMinimum
        );
        if (lowStock.length > 0) {
          response += `• 📦 Segera restock ${lowStock.length} barang yang stoknya rendah\n`;
        }
      }
      if (!context.transactions || context.transactions.length === 0) {
        response += `• 💰 Mulai catat transaksi di tab Keuangan\n`;
      }
      if (!context.items || context.items.length === 0) {
        response += `• 📦 Mulai kelola inventory di tab Inventory\n`;
      }
      
      return response;
    }

    // Legal query
    if (
      lower.includes('izin') ||
      lower.includes('legal') ||
      lower.includes('legalitas') ||
      lower.includes('nib') ||
      lower.includes('pirt') ||
      lower.includes('halal') ||
      lower.includes('bpom')
    ) {
      return `📋 **INFORMASI LEGALITAS UMKM**\n\n` +
             `Silakan kunjungi tab **Legalitas** untuk:\n\n` +
             `✅ **Cek izin yang dibutuhkan** berdasarkan jenis usaha Anda\n` +
             `✅ **Lihat persyaratan lengkap** untuk setiap izin\n` +
             `✅ **Download template dokumen** yang diperlukan\n` +
             `✅ **Panduan step-by-step** proses pengurusan izin\n\n` +
             `**Jenis izin UMKM:**\n` +
             `• NIB (Nomor Induk Berusaha) - Wajib untuk semua usaha\n` +
             `• PIRT - Untuk usaha makanan/minuman skala rumahan\n` +
             `• Halal - Untuk produk dengan sertifikasi halal\n` +
             `• BPOM - Untuk produk makanan/minuman/kosmetik skala menengah`;
    }

    // Default
    return `🤖 Saya bisa membantu Anda dengan:\n\n` +
           `💰 **Keuangan** - "Bagaimana keuangan saya?" atau "Analisis cashflow"\n` +
           `📦 **Inventory** - "Cek stok barang" atau "Prediksi stok habis"\n` +
           `📋 **Legalitas** - "Izin apa yang dibutuhkan?" atau "Info PIRT"\n` +
           `🚀 **Overview** - "Ringkasan bisnis saya" atau "Overview keseluruhan"\n\n` +
           `Coba tanyakan salah satu pertanyaan di atas!`;
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const quickSuggestions = [
    { icon: DollarSign, text: 'Bagaimana keuangan saya?', color: 'emerald' },
    { icon: Package, text: 'Prediksi stok barang', color: 'violet' },
    { icon: Sparkles, text: 'Ringkasan bisnis saya', color: 'indigo' },
    { icon: FileText, text: 'Izin apa yang dibutuhkan?', color: 'blue' },
  ];

  const getIconColor = (color: string) => {
    const colors: Record<string, string> = {
      emerald: 'text-emerald-600',
      violet: 'text-violet-600',
      blue: 'text-blue-600',
      indigo: 'text-indigo-600',
    };
    return colors[color] || 'text-gray-600';
  };

  return (
    <div className="flex flex-col h-full space-y-6 pb-6">
      {/* Header - Clean & Minimal */}
      <div className="px-6 lg:px-8">
        <h1 className="text-gray-900 mb-2">Assistant AI</h1>
        <p className="text-gray-600">Dapatkan insight dan rekomendasi bisnis dari AI assistant</p>
      </div>

      {/* Chat Container */}
      <div className="flex-1 bg-white rounded-2xl border border-gray-200 flex flex-col overflow-hidden mx-6 lg:mx-8 shadow-sm min-h-[500px]">
        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 space-y-4 sm:space-y-6">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-3 sm:gap-4 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.role === 'assistant' && (
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-indigo-600 flex items-center justify-center flex-shrink-0">
                  <Bot className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
                </div>
              )}

              <div
                className={`max-w-[85%] sm:max-w-[80%] lg:max-w-[75%] ${
                  msg.role === 'user'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-gray-50 text-gray-900 border border-gray-200'
                } rounded-2xl px-4 py-3 sm:px-5 sm:py-4 shadow-sm`}
              >
                <div className="prose prose-sm max-w-none">
                  {msg.content.split('\n').map((line, idx) => {
                    // Bold text
                    if (line.startsWith('**') && line.endsWith('**')) {
                      return (
                        <p key={idx} className={msg.role === 'user' ? 'text-white' : 'text-gray-900'}>
                          <strong>{line.replace(/\*\*/g, '')}</strong>
                        </p>
                      );
                    }
                    // Regular text
                    return (
                      <p key={idx} className={`${msg.role === 'user' ? 'text-white' : 'text-gray-700'} ${line === '' ? 'h-2' : ''}`}>
                        {line}
                      </p>
                    );
                  })}
                </div>
                <p
                  className={`text-xs mt-2 ${
                    msg.role === 'user' ? 'text-blue-100' : 'text-gray-400'
                  }`}
                >
                  {msg.timestamp.toLocaleTimeString('id-ID', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>

              {msg.role === 'user' && (
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-gray-200 flex items-center justify-center flex-shrink-0">
                  <User className="w-5 h-5 sm:w-6 sm:h-6 text-gray-600" />
                </div>
              )}
            </div>
          ))}

          {/* Typing Indicator */}
          {isTyping && (
            <div className="flex gap-3 sm:gap-4 justify-start">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-indigo-600 flex items-center justify-center flex-shrink-0">
                <Bot className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
              </div>
              <div className="bg-gray-50 border border-gray-200 rounded-2xl px-4 py-3 sm:px-5 sm:py-4">
                <div className="flex gap-1">
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" />
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce delay-100" />
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce delay-200" />
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Quick Suggestions - Professional Icon-Left Cards */}
        {messages.length <= 2 && (
          <div className="px-4 sm:px-6 lg:px-8 py-4 border-t border-gray-200 bg-gray-50">
            <p className="text-gray-500 text-sm mb-3" style={{ fontWeight: 500 }}>Suggested questions</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {quickSuggestions.map((suggestion, idx) => {
                const Icon = suggestion.icon;
                return (
                  <button
                    key={idx}
                    onClick={() => setInput(suggestion.text)}
                    className="bg-white border border-gray-200 px-4 py-3 rounded-xl hover:shadow-md hover:scale-[1.02] transition-all duration-200 text-left flex items-center gap-3 group"
                  >
                    <div className={`${getIconColor(suggestion.color)} p-2 rounded-lg bg-gray-50 group-hover:bg-gray-100 transition-colors flex-shrink-0`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-sm text-gray-700 line-clamp-2" style={{ fontWeight: 500 }}>{suggestion.text}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Input Area - Enhanced */}
        <div className="p-4 sm:p-6 lg:p-8 border-t border-gray-200 bg-white">
          <div className="flex gap-2 sm:gap-3">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Ketik pertanyaan Anda..."
              disabled={isTyping}
              className="flex-1 px-4 py-3 bg-white border border-gray-200 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 disabled:bg-gray-50 disabled:cursor-not-allowed transition-all duration-200"
              style={{ fontWeight: 400 }}
            />
            <button
              onClick={handleSend}
              disabled={!input.trim() || isTyping}
              className="px-4 sm:px-6 py-3 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 active:scale-95 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-indigo-600 flex items-center gap-2 shadow-sm"
              style={{ fontWeight: 500 }}
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Kirim</span>
            </button>
          </div>
          <p className="text-gray-400 text-xs mt-3">
            Tekan Enter untuk kirim pesan
          </p>
        </div>
      </div>

      {/* Feature Cards - Professional Monochrome with Accent Border */}
      <div className="px-6 lg:px-8 grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl p-5 border-l-4 border-emerald-500 shadow-sm hover:shadow-md hover:scale-[1.02] transition-all duration-200">
          <div className="flex items-start gap-4">
            <div className="p-2 bg-emerald-50 rounded-lg flex-shrink-0">
              <DollarSign className="w-5 h-5 text-emerald-600" />
            </div>
            <div className="flex-1">
              <p className="text-gray-900 text-sm mb-1" style={{ fontWeight: 600 }}>Analisis Keuangan</p>
              <p className="text-gray-500 text-xs leading-relaxed">Cashflow, laba rugi, dan rekomendasi finansial</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl p-5 border-l-4 border-violet-500 shadow-sm hover:shadow-md hover:scale-[1.02] transition-all duration-200">
          <div className="flex items-start gap-4">
            <div className="p-2 bg-violet-50 rounded-lg flex-shrink-0">
              <Package className="w-5 h-5 text-violet-600" />
            </div>
            <div className="flex-1">
              <p className="text-gray-900 text-sm mb-1" style={{ fontWeight: 600 }}>Manajemen Stok</p>
              <p className="text-gray-500 text-xs leading-relaxed">Prediksi habis dan rekomendasi restock</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl p-5 border-l-4 border-blue-500 shadow-sm hover:shadow-md hover:scale-[1.02] transition-all duration-200">
          <div className="flex items-start gap-4">
            <div className="p-2 bg-blue-50 rounded-lg flex-shrink-0">
              <FileText className="w-5 h-5 text-blue-600" />
            </div>
            <div className="flex-1">
              <p className="text-gray-900 text-sm mb-1" style={{ fontWeight: 600 }}>Konsultasi Legalitas</p>
              <p className="text-gray-500 text-xs leading-relaxed">Informasi izin dan persyaratan UMKM</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AssistantPage;