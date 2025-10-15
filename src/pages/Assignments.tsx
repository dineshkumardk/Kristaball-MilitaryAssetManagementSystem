import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { format } from "date-fns";

const Assignments = () => {
  const [assignments, setAssignments] = useState<any[]>([]);
  const [expenditures, setExpenditures] = useState<any[]>([]);
  const [bases, setBases] = useState<any[]>([]);
  const [equipmentTypes, setEquipmentTypes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAssignForm, setShowAssignForm] = useState(false);
  const [showExpendForm, setShowExpendForm] = useState(false);

  const [assignFormData, setAssignFormData] = useState({
    base_id: "",
    equipment_type_id: "",
    quantity: "",
    assigned_to: "",
    assignment_date: format(new Date(), "yyyy-MM-dd"),
    notes: "",
  });

  const [expendFormData, setExpendFormData] = useState({
    base_id: "",
    equipment_type_id: "",
    quantity: "",
    expenditure_date: format(new Date(), "yyyy-MM-dd"),
    notes: "",
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [assignmentsRes, expendituresRes, basesRes, equipmentRes] = await Promise.all([
        supabase
          .from("assignments")
          .select("*, bases(name), equipment_types(name, unit)")
          .order("assignment_date", { ascending: false }),
        supabase
          .from("expenditures")
          .select("*, bases(name), equipment_types(name, unit)")
          .order("expenditure_date", { ascending: false }),
        supabase.from("bases").select("*").order("name"),
        supabase.from("equipment_types").select("*").order("name"),
      ]);

      if (assignmentsRes.data) setAssignments(assignmentsRes.data);
      if (expendituresRes.data) setExpenditures(expendituresRes.data);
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

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { error } = await supabase.from("assignments").insert({
        base_id: assignFormData.base_id,
        equipment_type_id: assignFormData.equipment_type_id,
        quantity: parseInt(assignFormData.quantity),
        assigned_to: assignFormData.assigned_to,
        assignment_date: assignFormData.assignment_date,
        notes: assignFormData.notes || null,
        created_by: user.id,
      });

      if (error) throw error;

      toast({
        title: "Assignment recorded",
        description: "Asset assignment has been logged successfully.",
      });

      setAssignFormData({
        base_id: "",
        equipment_type_id: "",
        quantity: "",
        assigned_to: "",
        assignment_date: format(new Date(), "yyyy-MM-dd"),
        notes: "",
      });
      setShowAssignForm(false);
      fetchData();
    } catch (error: any) {
      toast({
        title: "Error recording assignment",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleExpendSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { error } = await supabase.from("expenditures").insert({
        base_id: expendFormData.base_id,
        equipment_type_id: expendFormData.equipment_type_id,
        quantity: parseInt(expendFormData.quantity),
        expenditure_date: expendFormData.expenditure_date,
        notes: expendFormData.notes || null,
        created_by: user.id,
      });

      if (error) throw error;

      toast({
        title: "Expenditure recorded",
        description: "Asset expenditure has been logged successfully.",
      });

      setExpendFormData({
        base_id: "",
        equipment_type_id: "",
        quantity: "",
        expenditure_date: format(new Date(), "yyyy-MM-dd"),
        notes: "",
      });
      setShowExpendForm(false);
      fetchData();
    } catch (error: any) {
      toast({
        title: "Error recording expenditure",
        description: error.message,
        variant: "destructive",
      });
    }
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
      <div>
        <h1 className="text-3xl font-bold text-foreground">Assignments & Expenditures</h1>
        <p className="text-muted-foreground">Track asset deployments and usage</p>
      </div>

      <Tabs defaultValue="assignments" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="assignments">Assignments</TabsTrigger>
          <TabsTrigger value="expenditures">Expenditures</TabsTrigger>
        </TabsList>

        <TabsContent value="assignments" className="space-y-6">
          <div className="flex justify-end">
            <Button onClick={() => setShowAssignForm(!showAssignForm)} className="gap-2">
              <Plus className="w-4 h-4" />
              New Assignment
            </Button>
          </div>

          {showAssignForm && (
            <Card className="border-accent/20">
              <CardHeader>
                <CardTitle className="text-accent">Record New Assignment</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleAssignSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Base</Label>
                      <Select value={assignFormData.base_id} onValueChange={(v) => setAssignFormData({ ...assignFormData, base_id: v })}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select base" />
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
                      <Select value={assignFormData.equipment_type_id} onValueChange={(v) => setAssignFormData({ ...assignFormData, equipment_type_id: v })}>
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
                        value={assignFormData.quantity}
                        onChange={(e) => setAssignFormData({ ...assignFormData, quantity: e.target.value })}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Assigned To</Label>
                      <Input
                        value={assignFormData.assigned_to}
                        onChange={(e) => setAssignFormData({ ...assignFormData, assigned_to: e.target.value })}
                        placeholder="Personnel name or unit"
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Assignment Date</Label>
                      <Input
                        type="date"
                        value={assignFormData.assignment_date}
                        onChange={(e) => setAssignFormData({ ...assignFormData, assignment_date: e.target.value })}
                        required
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Notes</Label>
                    <Input
                      value={assignFormData.notes}
                      onChange={(e) => setAssignFormData({ ...assignFormData, notes: e.target.value })}
                      placeholder="Optional notes"
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button type="submit">Submit</Button>
                    <Button type="button" variant="outline" onClick={() => setShowAssignForm(false)}>
                      Cancel
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          <Card className="border-primary/20">
            <CardHeader>
              <CardTitle className="text-accent">Assignment History</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Base</TableHead>
                    <TableHead>Equipment</TableHead>
                    <TableHead>Quantity</TableHead>
                    <TableHead>Assigned To</TableHead>
                    <TableHead>Notes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {assignments.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-muted-foreground">
                        No assignments recorded yet
                      </TableCell>
                    </TableRow>
                  ) : (
                    assignments.map((assignment) => (
                      <TableRow key={assignment.id}>
                        <TableCell>{format(new Date(assignment.assignment_date), "MMM dd, yyyy")}</TableCell>
                        <TableCell>{assignment.bases?.name}</TableCell>
                        <TableCell>{assignment.equipment_types?.name}</TableCell>
                        <TableCell className="font-bold text-accent">
                          {assignment.quantity} {assignment.equipment_types?.unit}
                        </TableCell>
                        <TableCell className="font-medium">{assignment.assigned_to}</TableCell>
                        <TableCell className="text-muted-foreground">{assignment.notes || "-"}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="expenditures" className="space-y-6">
          <div className="flex justify-end">
            <Button onClick={() => setShowExpendForm(!showExpendForm)} className="gap-2">
              <Plus className="w-4 h-4" />
              Record Expenditure
            </Button>
          </div>

          {showExpendForm && (
            <Card className="border-accent/20">
              <CardHeader>
                <CardTitle className="text-accent">Record New Expenditure</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleExpendSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Base</Label>
                      <Select value={expendFormData.base_id} onValueChange={(v) => setExpendFormData({ ...expendFormData, base_id: v })}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select base" />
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
                      <Select value={expendFormData.equipment_type_id} onValueChange={(v) => setExpendFormData({ ...expendFormData, equipment_type_id: v })}>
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
                        value={expendFormData.quantity}
                        onChange={(e) => setExpendFormData({ ...expendFormData, quantity: e.target.value })}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Expenditure Date</Label>
                      <Input
                        type="date"
                        value={expendFormData.expenditure_date}
                        onChange={(e) => setExpendFormData({ ...expendFormData, expenditure_date: e.target.value })}
                        required
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Notes</Label>
                    <Input
                      value={expendFormData.notes}
                      onChange={(e) => setExpendFormData({ ...expendFormData, notes: e.target.value })}
                      placeholder="Optional notes"
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button type="submit">Submit</Button>
                    <Button type="button" variant="outline" onClick={() => setShowExpendForm(false)}>
                      Cancel
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          <Card className="border-primary/20">
            <CardHeader>
              <CardTitle className="text-accent">Expenditure History</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Base</TableHead>
                    <TableHead>Equipment</TableHead>
                    <TableHead>Quantity</TableHead>
                    <TableHead>Notes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {expenditures.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center text-muted-foreground">
                        No expenditures recorded yet
                      </TableCell>
                    </TableRow>
                  ) : (
                    expenditures.map((expenditure) => (
                      <TableRow key={expenditure.id}>
                        <TableCell>{format(new Date(expenditure.expenditure_date), "MMM dd, yyyy")}</TableCell>
                        <TableCell>{expenditure.bases?.name}</TableCell>
                        <TableCell>{expenditure.equipment_types?.name}</TableCell>
                        <TableCell className="font-bold text-destructive">
                          {expenditure.quantity} {expenditure.equipment_types?.unit}
                        </TableCell>
                        <TableCell className="text-muted-foreground">{expenditure.notes || "-"}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Assignments;
