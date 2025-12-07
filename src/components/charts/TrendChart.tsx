import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Area, AreaChart } from 'recharts';

interface TrendChartProps {
  dates: string[];
  historicalSales: (number | null)[];
  predictedSales: (number | null)[];
  movingAverage: (number | null)[];
  activeTab?: 'historical' | 'forecast';
}

export function TrendChart({ dates, historicalSales, predictedSales, movingAverage, activeTab = 'historical' }: TrendChartProps) {
  // Prepare data for Recharts
  const chartData = dates.map((date, index) => ({
    date: new Date(date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }),
    historical: historicalSales[index],
    predicted: predictedSales[index],
    ma: movingAverage[index],
  }));

  // Filter data based on active tab
  const filteredData = activeTab === 'historical'
    ? chartData.filter(d => d.historical !== null)
    : chartData;

  return (
    <ResponsiveContainer width="100%" height={400}>
      <AreaChart data={filteredData}>
        <defs>
          <linearGradient id="colorHistorical" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.3} />
            <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="colorPredicted" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#10B981" stopOpacity={0.3} />
            <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
        <XAxis 
          dataKey="date" 
          tick={{ fontSize: 12, fill: '#6B7280' }}
          tickLine={false}
        />
        <YAxis 
          tick={{ fontSize: 12, fill: '#6B7280' }}
          tickFormatter={(value) => `${(value / 1000).toFixed(0)}k`}
          tickLine={false}
        />
        <Tooltip 
          contentStyle={{ 
            backgroundColor: '#FFF', 
            border: '1px solid #E5E7EB',
            borderRadius: '8px',
            fontSize: '12px'
          }}
          formatter={(value: any) => {
            if (value === null) return 'N/A';
            return `Rp ${value.toLocaleString('id-ID')}`;
          }}
        />
        <Legend 
          wrapperStyle={{ fontSize: '13px', paddingTop: '20px' }}
          iconType="circle"
        />
        
        {/* Historical Area - Show on both tabs */}
        {activeTab === 'historical' && (
          <Area
            type="monotone"
            dataKey="historical"
            stroke="#3B82F6"
            strokeWidth={2}
            fill="url(#colorHistorical)"
            name="Penjualan Aktual"
            connectNulls={false}
          />
        )}
        
        {/* Predicted Area - Show on forecast tab */}
        {activeTab === 'forecast' && (
          <>
            <Area
              type="monotone"
              dataKey="historical"
              stroke="#3B82F6"
              strokeWidth={2}
              fill="url(#colorHistorical)"
              name="Penjualan Aktual"
              connectNulls={false}
            />
            <Area
              type="monotone"
              dataKey="predicted"
              stroke="#10B981"
              strokeWidth={2}
              strokeDasharray="5 5"
              fill="url(#colorPredicted)"
              name="Prediksi 30 Hari"
              connectNulls={false}
            />
          </>
        )}
        
        {/* Moving Average Line - Show on both tabs */}
        <Line
          type="monotone"
          dataKey="ma"
          stroke="#F59E0B"
          strokeWidth={2}
          dot={false}
          name="Moving Average"
          connectNulls={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}