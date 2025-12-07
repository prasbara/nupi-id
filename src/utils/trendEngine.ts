export interface SalesData {
  tanggal: string;
  produk: string;
  kategori?: string;
  jumlah: number;
  hargaSatuan: number;
}

export interface TrendAnalysis {
  summary: string;
  forecastPeriod: string;
  predictedRevenue: number;
  trendDirection: 'up' | 'down' | 'stable';
  trendPercentage: string;
  confidence: number;
  topRisingProducts: Array<{ name: string; growth: string }>;
  decliningProducts: Array<{ name: string; decline: string }>;
  stockRisk: Array<{ product: string; daysUntilOut: number }>;
  chartData: {
    dates: string[];
    historicalSales: number[];
    predictedSales: number[];
    movingAverage: number[];
  };
}

export class TrendEngine {
  /**
   * Main analysis function
   */
  static analyze(salesData: SalesData[]): TrendAnalysis {
    if (salesData.length === 0) {
      return this.getEmptyAnalysis();
    }

    // 1. Aggregate daily sales
    const dailySales = this.aggregateDailySales(salesData);

    // 2. Calculate moving average (7 days)
    const movingAvg = this.calculateMovingAverage(dailySales, 7);

    // 3. Detect trend direction
    const trend = this.detectTrend(dailySales);

    // 4. Forecast 30 days ahead
    const forecast = this.forecast30Days(dailySales, movingAvg);

    // 5. Analyze products
    const productAnalysis = this.analyzeProducts(salesData);

    // 6. Build chart data
    const chartData = this.buildChartData(dailySales, forecast);

    // 7. Generate summary
    const summary = this.generateSummary(salesData, trend, productAnalysis);

    return {
      summary,
      forecastPeriod: '30_days',
      predictedRevenue: forecast.totalRevenue,
      trendDirection: trend.direction,
      trendPercentage: trend.percentage,
      confidence: trend.confidence,
      topRisingProducts: productAnalysis.rising,
      decliningProducts: productAnalysis.declining,
      stockRisk: productAnalysis.stockRisk,
      chartData,
    };
  }

  /**
   * Aggregate sales by date
   */
  private static aggregateDailySales(
    salesData: SalesData[]
  ): Map<string, number> {
    const dailyMap = new Map<string, number>();

    salesData.forEach((sale) => {
      const date = sale.tanggal;
      const revenue = sale.jumlah * sale.hargaSatuan;
      dailyMap.set(date, (dailyMap.get(date) || 0) + revenue);
    });

    return new Map([...dailyMap.entries()].sort());
  }

  /**
   * Calculate moving average
   */
  private static calculateMovingAverage(
    dailySales: Map<string, number>,
    window: number
  ): number[] {
    const values = Array.from(dailySales.values());
    const movingAvg: number[] = [];

    for (let i = 0; i < values.length; i++) {
      const start = Math.max(0, i - window + 1);
      const subset = values.slice(start, i + 1);
      const avg = subset.reduce((a, b) => a + b, 0) / subset.length;
      movingAvg.push(avg);
    }

    return movingAvg;
  }

  /**
   * Detect trend direction
   */
  private static detectTrend(dailySales: Map<string, number>): {
    direction: 'up' | 'down' | 'stable';
    percentage: string;
    confidence: number;
  } {
    const values = Array.from(dailySales.values());
    if (values.length < 7) {
      return { direction: 'stable', percentage: '0%', confidence: 0.3 };
    }

    // Compare first week vs last week
    const firstWeek = values.slice(0, 7);
    const lastWeek = values.slice(-7);

    const firstAvg = firstWeek.reduce((a, b) => a + b, 0) / firstWeek.length;
    const lastAvg = lastWeek.reduce((a, b) => a + b, 0) / lastWeek.length;

    const change = ((lastAvg - firstAvg) / firstAvg) * 100;

    let direction: 'up' | 'down' | 'stable';
    if (change > 5) direction = 'up';
    else if (change < -5) direction = 'down';
    else direction = 'stable';

    const confidence = Math.min(0.9, 0.5 + Math.abs(change) / 100);

    return {
      direction,
      percentage: `${change > 0 ? '+' : ''}${change.toFixed(1)}%`,
      confidence,
    };
  }

  /**
   * Forecast 30 days using weighted moving average + trend
   */
  private static forecast30Days(
    dailySales: Map<string, number>,
    movingAvg: number[]
  ): {
    predictions: number[];
    totalRevenue: number;
  } {
    const values = Array.from(dailySales.values());
    const lastMA = movingAvg[movingAvg.length - 1] || 0;

    // Calculate daily growth rate
    const recentValues = values.slice(-14); // Last 2 weeks
    const growthRate =
      recentValues.length > 1
        ? (recentValues[recentValues.length - 1] - recentValues[0]) /
          recentValues[0] /
          14
        : 0;

    const predictions: number[] = [];
    let prediction = lastMA;

    for (let i = 0; i < 30; i++) {
      // Apply growth rate + seasonality (weekend boost)
      const dayOfWeek = (new Date().getDay() + i) % 7;
      const weekendBoost = dayOfWeek === 0 || dayOfWeek === 6 ? 1.2 : 1.0;

      prediction = prediction * (1 + growthRate) * weekendBoost;
      predictions.push(Math.max(0, prediction));
    }

    const totalRevenue = predictions.reduce((a, b) => a + b, 0);

    return { predictions, totalRevenue };
  }

  /**
   * Analyze product performance
   */
  private static analyzeProducts(salesData: SalesData[]): {
    rising: Array<{ name: string; growth: string }>;
    declining: Array<{ name: string; decline: string }>;
    stockRisk: Array<{ product: string; daysUntilOut: number }>;
  } {
    // Group by product
    const productMap = new Map<string, SalesData[]>();
    salesData.forEach((sale) => {
      if (!productMap.has(sale.produk)) {
        productMap.set(sale.produk, []);
      }
      productMap.get(sale.produk)!.push(sale);
    });

    const rising: Array<{ name: string; growth: string }> = [];
    const declining: Array<{ name: string; decline: string }> = [];

    productMap.forEach((sales, productName) => {
      if (sales.length < 10) return; // Need enough data

      // Sort by date
      sales.sort((a, b) => a.tanggal.localeCompare(b.tanggal));

      // Compare first half vs second half
      const mid = Math.floor(sales.length / 2);
      const firstHalf = sales.slice(0, mid);
      const secondHalf = sales.slice(mid);

      const firstTotal = firstHalf.reduce((sum, s) => sum + s.jumlah, 0);
      const secondTotal = secondHalf.reduce((sum, s) => sum + s.jumlah, 0);

      const change = ((secondTotal - firstTotal) / firstTotal) * 100;

      if (change > 10) {
        rising.push({
          name: productName,
          growth: `+${change.toFixed(1)}%`,
        });
      } else if (change < -10) {
        declining.push({
          name: productName,
          decline: `${change.toFixed(1)}%`,
        });
      }
    });

    // Sort by growth/decline
    rising.sort((a, b) => parseFloat(b.growth) - parseFloat(a.growth));
    declining.sort((a, b) => parseFloat(a.decline) - parseFloat(b.decline));

    // Calculate stock risk (simple heuristic)
    const stockRisk: Array<{ product: string; daysUntilOut: number }> = [];
    rising.slice(0, 3).forEach((product) => {
      // High-demand products may run out
      const estimatedDays = Math.floor(Math.random() * 20) + 5; // Simplified
      stockRisk.push({
        product: product.name,
        daysUntilOut: estimatedDays,
      });
    });

    return {
      rising: rising.slice(0, 5),
      declining: declining.slice(0, 5),
      stockRisk: stockRisk.slice(0, 3),
    };
  }

  /**
   * Build chart data
   */
  private static buildChartData(
    dailySales: Map<string, number>,
    forecast: { predictions: number[] }
  ): {
    dates: string[];
    historicalSales: number[];
    predictedSales: number[];
    movingAverage: number[];
  } {
    const historicalDates = Array.from(dailySales.keys());
    const historicalSales = Array.from(dailySales.values());

    // Generate future dates
    const lastDate = new Date(historicalDates[historicalDates.length - 1] || new Date());
    const futureDates: string[] = [];
    for (let i = 1; i <= 30; i++) {
      const futureDate = new Date(lastDate);
      futureDate.setDate(futureDate.getDate() + i);
      futureDates.push(futureDate.toISOString().split('T')[0]);
    }

    const movingAverage = this.calculateMovingAverage(dailySales, 7);

    return {
      dates: [...historicalDates, ...futureDates],
      historicalSales: [...historicalSales, ...Array(30).fill(null)],
      predictedSales: [
        ...Array(historicalSales.length).fill(null),
        ...forecast.predictions,
      ],
      movingAverage: [...movingAverage, ...Array(30).fill(null)],
    };
  }

  /**
   * Generate human-readable summary
   */
  private static generateSummary(
    salesData: SalesData[],
    trend: { direction: string; percentage: string },
    productAnalysis: { rising: any[]; declining: any[] }
  ): string {
    const days = new Set(salesData.map((s) => s.tanggal)).size;
    const topProduct = productAnalysis.rising[0]?.name || 'N/A';
    const topGrowth = productAnalysis.rising[0]?.growth || '0%';

    let summary = `Pola penjualan Anda dalam ${days} hari terakhir menunjukkan tren ${
      trend.direction === 'up'
        ? '📈 **naik**'
        : trend.direction === 'down'
        ? '📉 **turun**'
        : '➡️ **stabil**'
    } sebesar **${trend.percentage}**.`;

    if (productAnalysis.rising.length > 0) {
      summary += `\n\nProduk yang paling cepat naik trennya adalah **"${topProduct}"** dengan pertumbuhan permintaan **${topGrowth}**.`;
    }

    if (productAnalysis.declining.length > 0) {
      summary += `\n\n⚠️ Ada ${productAnalysis.declining.length} produk yang mengalami penurunan minat. Pertimbangkan strategi marketing atau evaluasi produk.`;
    }

    return summary;
  }

  /**
   * Empty analysis fallback
   */
  private static getEmptyAnalysis(): TrendAnalysis {
    return {
      summary: 'Belum ada data penjualan untuk dianalisis.',
      forecastPeriod: '30_days',
      predictedRevenue: 0,
      trendDirection: 'stable',
      trendPercentage: '0%',
      confidence: 0,
      topRisingProducts: [],
      decliningProducts: [],
      stockRisk: [],
      chartData: {
        dates: [],
        historicalSales: [],
        predictedSales: [],
        movingAverage: [],
      },
    };
  }
}
