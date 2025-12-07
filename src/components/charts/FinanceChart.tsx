import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { Transaction } from '../../utils/financeEngine';

interface FinanceChartProps {
  transactions: Transaction[];
}

export function FinanceChart({ transactions }: FinanceChartProps) {
  // Group by date
  const dataByDate = transactions.reduce((acc, t) => {
    const date = t.tanggal;
    if (!acc[date]) {
      acc[date] = { date, pemasukan: 0, pengeluaran: 0, saldo: 0 };
    }
    if (t.tipe === 'pemasukan') {
      acc[date].pemasukan += t.nominal;
    } else {
      acc[date].pengeluaran += t.nominal;
    }
    return acc;
  }, {} as Record<string, { date: string; pemasukan: number; pengeluaran: number; saldo: number }>);

  // Convert to array and calculate cumulative saldo
  let cumulativeSaldo = 0;
  const chartData = Object.values(dataByDate)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((item) => {
      cumulativeSaldo += item.pemasukan - item.pengeluaran;
      return {
        ...item,
        saldo: cumulativeSaldo,
        tanggal: new Date(item.date).toLocaleDateString('id-ID', { day: '2-digit', month: 'short' }),
      };
    });

  return (
    <div className="space-y-6">
      {/* Cashflow Line Chart */}
      <div>
        <p className="text-gray-600 text-sm mb-3">Tren Cashflow</p>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="tanggal" stroke="#666" style={{ fontSize: '12px' }} />
            <YAxis stroke="#666" style={{ fontSize: '12px' }} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#fff',
                border: '1px solid #e5e7eb',
                borderRadius: '8px',
              }}
              formatter={(value: number) => `Rp ${value.toLocaleString('id-ID')}`}
            />
            <Legend />
            <Line
              type="monotone"
              dataKey="saldo"
              stroke="#3b82f6"
              strokeWidth={3}
              name="Saldo Kumulatif"
              dot={{ fill: '#3b82f6', r: 4 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Income vs Expense Bar Chart */}
      <div>
        <p className="text-gray-600 text-sm mb-3">Pemasukan vs Pengeluaran</p>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="tanggal" stroke="#666" style={{ fontSize: '12px' }} />
            <YAxis stroke="#666" style={{ fontSize: '12px' }} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#fff',
                border: '1px solid #e5e7eb',
                borderRadius: '8px',
              }}
              formatter={(value: number) => `Rp ${value.toLocaleString('id-ID')}`}
            />
            <Legend />
            <Bar dataKey="pemasukan" fill="#10b981" name="Pemasukan" radius={[8, 8, 0, 0]} />
            <Bar dataKey="pengeluaran" fill="#ef4444" name="Pengeluaran" radius={[8, 8, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
