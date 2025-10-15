-- Create app role enum
CREATE TYPE public.app_role AS ENUM ('admin', 'base_commander', 'logistics_officer');

-- Create profiles table
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Create user_roles table
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role app_role NOT NULL,
  base_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, role)
);

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Create bases table
CREATE TABLE public.bases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  location TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.bases ENABLE ROW LEVEL SECURITY;

-- Create equipment_types table
CREATE TABLE public.equipment_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL,
  unit TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.equipment_types ENABLE ROW LEVEL SECURITY;

-- Create purchases table
CREATE TABLE public.purchases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  base_id UUID NOT NULL REFERENCES public.bases(id) ON DELETE CASCADE,
  equipment_type_id UUID NOT NULL REFERENCES public.equipment_types(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  purchase_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  notes TEXT
);

ALTER TABLE public.purchases ENABLE ROW LEVEL SECURITY;

-- Create transfers table
CREATE TABLE public.transfers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  from_base_id UUID NOT NULL REFERENCES public.bases(id) ON DELETE CASCADE,
  to_base_id UUID NOT NULL REFERENCES public.bases(id) ON DELETE CASCADE,
  equipment_type_id UUID NOT NULL REFERENCES public.equipment_types(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  transfer_date DATE NOT NULL DEFAULT CURRENT_DATE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_transit', 'completed', 'cancelled')),
  created_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  notes TEXT,
  CHECK (from_base_id != to_base_id)
);

ALTER TABLE public.transfers ENABLE ROW LEVEL SECURITY;

-- Create assignments table
CREATE TABLE public.assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  base_id UUID NOT NULL REFERENCES public.bases(id) ON DELETE CASCADE,
  equipment_type_id UUID NOT NULL REFERENCES public.equipment_types(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  assigned_to TEXT NOT NULL,
  assignment_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  notes TEXT
);

ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;

-- Create expenditures table
CREATE TABLE public.expenditures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  base_id UUID NOT NULL REFERENCES public.bases(id) ON DELETE CASCADE,
  equipment_type_id UUID NOT NULL REFERENCES public.equipment_types(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  expenditure_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  notes TEXT
);

ALTER TABLE public.expenditures ENABLE ROW LEVEL SECURITY;

-- Security definer function to check roles
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

-- Security definer function to get user's base
CREATE OR REPLACE FUNCTION public.get_user_base(_user_id UUID)
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT base_id
  FROM public.user_roles
  WHERE user_id = _user_id
  LIMIT 1
$$;

-- Trigger function for updated_at
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply updated_at triggers
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_bases_updated_at BEFORE UPDATE ON public.bases
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Trigger to auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', 'User')
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- RLS Policies for profiles
CREATE POLICY "Users can view all profiles"
ON public.profiles FOR SELECT
USING (true);

CREATE POLICY "Users can update own profile"
ON public.profiles FOR UPDATE
USING (auth.uid() = id);

-- RLS Policies for user_roles
CREATE POLICY "Admins can manage all roles"
ON public.user_roles FOR ALL
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can view their own roles"
ON public.user_roles FOR SELECT
USING (auth.uid() = user_id);

-- RLS Policies for bases
CREATE POLICY "Admins can manage bases"
ON public.bases FOR ALL
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "All authenticated users can view bases"
ON public.bases FOR SELECT
USING (auth.role() = 'authenticated');

-- RLS Policies for equipment_types
CREATE POLICY "Admins can manage equipment types"
ON public.equipment_types FOR ALL
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "All authenticated users can view equipment types"
ON public.equipment_types FOR SELECT
USING (auth.role() = 'authenticated');

-- RLS Policies for purchases
CREATE POLICY "Admins can view all purchases"
ON public.purchases FOR SELECT
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Base commanders can view their base purchases"
ON public.purchases FOR SELECT
USING (
  public.has_role(auth.uid(), 'base_commander') AND
  base_id = public.get_user_base(auth.uid())
);

CREATE POLICY "Logistics officers can view all purchases"
ON public.purchases FOR SELECT
USING (public.has_role(auth.uid(), 'logistics_officer'));

CREATE POLICY "Admins and logistics can create purchases"
ON public.purchases FOR INSERT
WITH CHECK (
  public.has_role(auth.uid(), 'admin') OR
  public.has_role(auth.uid(), 'logistics_officer')
);

-- RLS Policies for transfers
CREATE POLICY "Admins can view all transfers"
ON public.transfers FOR SELECT
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Base commanders can view their base transfers"
ON public.transfers FOR SELECT
USING (
  public.has_role(auth.uid(), 'base_commander') AND
  (from_base_id = public.get_user_base(auth.uid()) OR
   to_base_id = public.get_user_base(auth.uid()))
);

CREATE POLICY "Logistics officers can view all transfers"
ON public.transfers FOR SELECT
USING (public.has_role(auth.uid(), 'logistics_officer'));

CREATE POLICY "Admins and logistics can create transfers"
ON public.transfers FOR INSERT
WITH CHECK (
  public.has_role(auth.uid(), 'admin') OR
  public.has_role(auth.uid(), 'logistics_officer')
);

CREATE POLICY "Admins and logistics can update transfers"
ON public.transfers FOR UPDATE
USING (
  public.has_role(auth.uid(), 'admin') OR
  public.has_role(auth.uid(), 'logistics_officer')
);

-- RLS Policies for assignments
CREATE POLICY "Admins can view all assignments"
ON public.assignments FOR SELECT
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Base commanders can view their base assignments"
ON public.assignments FOR SELECT
USING (
  public.has_role(auth.uid(), 'base_commander') AND
  base_id = public.get_user_base(auth.uid())
);

CREATE POLICY "All authenticated users can create assignments"
ON public.assignments FOR INSERT
WITH CHECK (auth.role() = 'authenticated');

-- RLS Policies for expenditures
CREATE POLICY "Admins can view all expenditures"
ON public.expenditures FOR SELECT
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Base commanders can view their base expenditures"
ON public.expenditures FOR SELECT
USING (
  public.has_role(auth.uid(), 'base_commander') AND
  base_id = public.get_user_base(auth.uid())
);

CREATE POLICY "All authenticated users can create expenditures"
ON public.expenditures FOR INSERT
WITH CHECK (auth.role() = 'authenticated');