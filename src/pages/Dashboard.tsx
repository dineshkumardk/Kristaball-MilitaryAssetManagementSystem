import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Package, TrendingUp, Users, AlertTriangle } from "lucide-react";
import { toast } from "@/hooks/use-toast";

const Dashboard = () => {
  const [metrics, setMetrics] = useState({
    totalPurchases: 0,
    totalTransfers: 0,
    totalAssignments: 0,
    totalExpendtures: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchMetrics = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        const [purchases, transfers, assignments, expenditures] = await Promise.all([
          supabase.from("purchases").select("quantity", { count: "exact" }),
          supabase.from("transfers").select("quantity", { count: "exact" }),
          supabase.from("assignments").select("quantity", { count: "exact" }),
          supabase.from("expenditures").select("quantity", { count: "exact" }),
        ]);

        const purchaseSum = purchases.data?.reduce((acc, p) => acc + (p.quantity || 0), 0) || 0;
        const transferSum = transfers.data?.reduce((acc, t) => acc + (t.quantity || 0), 0) || 0;
        const assignmentSum = assignments.data?.reduce((acc, a) => acc + (a.quantity || 0), 0) || 0;
        const expenditureSum = expenditures.data?.reduce((acc, e) => acc + (e.quantity || 0), 0) || 0;

        setMetrics({
          totalPurchases: purchaseSum,
          totalTransfers: transferSum,
          totalAssignments: assignmentSum,
          totalExpendtures: expenditureSum,
        });
      } catch (error: any) {
        toast({
          title: "Error loading dashboard",
          description: error.message,
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    };

    fetchMetrics();
  }, []);

  const stats = [
    {
      title: "Total Purchases",
      value: metrics.totalPurchases,
      icon: Package,
      color: "text-accent",
      bgColor: "bg-accent/10",
    },
    {
      title: "Net Transfers",
      value: metrics.totalTransfers,
      icon: TrendingUp,
      color: "text-primary",
      bgColor: "bg-primary/10",
    },
    {
      title: "Assigned Assets",
      value: metrics.totalAssignments,
      icon: Users,
      color: "text-secondary",
      bgColor: "bg-secondary/10",
    },
    {
      title: "Expended Assets",
      value: metrics.totalExpendtures,
      icon: AlertTriangle,
      color: "text-destructive",
      bgColor: "bg-destructive/10",
    },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-12 h-12 border-4 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground mb-2">Command Dashboard</h1>
        <p className="text-muted-foreground">Real-time asset management overview</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat) => (
          <Card key={stat.title} className="border-primary/20 hover:border-accent/50 transition-colors">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {stat.title}
              </CardTitle>
              <div className={`p-2 rounded-lg ${stat.bgColor}`}>
                <stat.icon className={`w-4 h-4 ${stat.color}`} />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-foreground">{stat.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="border-primary/20">
        <CardHeader>
          <CardTitle className="text-accent">Mission Status</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
              <span className="text-foreground font-medium">Opening Balance</span>
              <span className="text-accent font-bold">{metrics.totalPurchases}</span>
            </div>
            <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
              <span className="text-foreground font-medium">Closing Balance</span>
              <span className="text-accent font-bold">
                {metrics.totalPurchases - metrics.totalAssignments - metrics.totalExpendtures}
              </span>
            </div>
            <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
              <span className="text-foreground font-medium">Net Movement</span>
              <span className="text-primary font-bold">{metrics.totalTransfers}</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default Dashboard;
