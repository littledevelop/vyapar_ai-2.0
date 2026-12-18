import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type Category = "Sales" | "Purchase" | "Kharch";

type Props = {
  hydrated: boolean;
  monthlyData: Array<{ month: string; profit: number }>;
  pieData: Array<{ name: string; key: Category; value: number }>;
  monthlyTitle: string;
  pieTitle: string;
  formatCurrency: (value: number) => string;
};

const PIE_COLORS: Record<Category, string> = {
  Sales: "#10B981",
  Purchase: "#1E3A8A",
  Kharch: "#F59E0B",
};

export default function DashboardCharts({
  hydrated,
  monthlyData,
  pieData,
  monthlyTitle,
  pieTitle,
  formatCurrency,
}: Props) {
  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-3">
      <div className="rounded-3xl bg-white p-5 shadow-lg lg:col-span-2">
        <h3 className="mb-4 font-semibold">{monthlyTitle}</h3>
        <div className="h-72">
          {hydrated && (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip
                  formatter={(value) => formatCurrency(Number(value ?? 0))}
                />
                <Bar
                  dataKey="profit"
                  fill="#1E3A8A"
                  radius={[8, 8, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      <div className="rounded-3xl bg-white p-5 shadow-lg">
        <h3 className="mb-4 font-semibold">{pieTitle}</h3>
        <div className="h-72">
          {hydrated && pieData.length > 0 && (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  label
                >
                  {pieData.map((item) => (
                    <Cell key={item.key} fill={PIE_COLORS[item.key]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => formatCurrency(Number(value ?? 0))}
                />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}
