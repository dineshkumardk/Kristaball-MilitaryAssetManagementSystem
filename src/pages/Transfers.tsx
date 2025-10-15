import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, Plus } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { format } from "date-fns";

const Transfers = () => {
  const [transfers, setTransfers] = useState<any[]>([]);
  const [bases, setBases] = useState<any[]>([]);
  const [equipmentTypes, setEquipmentTypes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    from_base_id: "",
    to_base_id: "",
    equipment_type_id: "",
    quantity: "",
    transfer_date: format(new Date(), "yyyy-MM-dd"),
    notes: "",
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [transfersRes, basesRes, equipmentRes] = await Promise.all([
        supabase
          .from("transfers")
          .select(`
            *,
            from_base:bases!transfers_from_base_id_fkey(name),
            to_base:bases!transfers_to_base_id_fkey(name),
            equipment_types(name, unit)
          `)
          .order("transfer_date", { ascending: false }),
        supabase.from("bases").select("*").order("name"),
        supabase.from("equipment_types").select("*").order("name"),
      ]);

      if (transfersRes.data) setTransfers(transfersRes.data);
      if (basesRes.data) setBases(basesRes.data);
      if (equipmentRes.data) setEquipmentTypes(equipmentRes.data);
    } catch (error: any) {
      toast({
        title: "Error loading data",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { error } = await supabase.from("transfers").insert({
        from_base_id: formData.from_base_id,
        to_base_id: formData.to_base_id,
        equipment_type_id: formData.equipment_type_id,
        quantity: parseInt(formData.quantity),
        transfer_date: formData.transfer_date,
        notes: formData.notes || null,
        created_by: user.id,
        status: "pending",
      });

      if (error) throw error;

      toast({
        title: "Transfer initiated",
        description: "Asset transfer has been logged successfully.",
      });

      setFormData({
        from_base_id: "",
        to_base_id: "",
        equipment_type_id: "",
        quantity: "",
        transfer_date: format(new Date(), "yyyy-MM-dd"),
        notes: "",
      });
      setShowForm(false);
      fetchData();
    } catch (error: any) {
      toast({
        title: "Error creating transfer",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
      pending: "secondary",
      in_transit: "default",
      completed: "default",
      cancelled: "destructive",
    };
    return <Badge variant={variants[status] || "outline"}>{status.toUpperCase()}</Badge>;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-12 h-12 border-4 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Transfers</h1>
          <p className="text-muted-foreground">Manage inter-base asset movements</p>
        </div>
        <Button onClick={() => setShowForm(!showForm)} className="gap-2">
          <Plus className="w-4 h-4" />
          New Transfer
        </Button>
      </div>

      {showForm && (
        <Card className="border-accent/20">
          <CardHeader>
            <CardTitle className="text-accent">Initiate New Transfer</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>From Base</Label>
                  <Select value={formData.from_base_id} onValueChange={(v) => setFormData({ ...formData, from_base_id: v })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select origin base" />
                    </SelectTrigger>
                    <SelectContent>
                      {bases.map((base) => (
                        <SelectItem key={base.id} value={base.id}>{base.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>To Base</Label>
                  <Select value={formData.to_base_id} onValueChange={(v) => setFormData({ ...formData, to_base_id: v })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select destination base" />
                    </SelectTrigger>
                    <SelectContent>
                      {bases.map((base) => (
                        <SelectItem key={base.id} value={base.id}>{base.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Equipment Type</Label>
                  <Select value={formData.equipment_type_id} onValueChange={(v) => setFormData({ ...formData, equipment_type_id: v })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select equipment" />
                    </SelectTrigger>
                    <SelectContent>
                      {equipmentTypes.map((eq) => (
                        <SelectItem key={eq.id} value={eq.id}>{eq.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Quantity</Label>
                  <Input
                    type="number"
                    min="1"
                    value={formData.quantity}
                    onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>Transfer Date</Label>
                  <Input
                    type="date"
                    value={formData.transfer_date}
                    onChange={(e) => setFormData({ ...formData, transfer_date: e.target.value })}
                    required
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Notes</Label>
                <Input
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Optional notes"
                />
              </div>
              <div className="flex gap-2">
                <Button type="submit">Submit</Button>
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card className="border-primary/20">
        <CardHeader>
          <CardTitle className="text-accent">Transfer History</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Route</TableHead>
                <TableHead>Equipment</TableHead>
                <TableHead>Quantity</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Notes</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {transfers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground">
                    No transfers recorded yet
                  </TableCell>
                </TableRow>
              ) : (
                transfers.map((transfer) => (
                  <TableRow key={transfer.id}>
                    <TableCell>{format(new Date(transfer.transfer_date), "MMM dd, yyyy")}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{transfer.from_base?.name}</span>
                        <ArrowRight className="w-4 h-4 text-accent" />
                        <span className="font-medium">{transfer.to_base?.name}</span>
                      </div>
                    </TableCell>
                    <TableCell>{transfer.equipment_types?.name}</TableCell>
                    <TableCell className="font-bold text-accent">
                      {transfer.quantity} {transfer.equipment_types?.unit}
                    </TableCell>
                    <TableCell>{getStatusBadge(transfer.status)}</TableCell>
                    <TableCell className="text-muted-foreground">{transfer.notes || "-"}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};

export default Transfers;
