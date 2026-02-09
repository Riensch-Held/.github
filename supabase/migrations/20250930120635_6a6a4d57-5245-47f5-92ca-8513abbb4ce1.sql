-- Allow employees to create their own events
CREATE POLICY "Employees can create their own events"
ON public.company_events
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = created_by);

-- Allow employees to update their own events
CREATE POLICY "Employees can update their own events"
ON public.company_events
FOR UPDATE
TO authenticated
USING (auth.uid() = created_by);

-- Allow employees to delete their own events
CREATE POLICY "Employees can delete their own events"
ON public.company_events
FOR DELETE
TO authenticated
USING (auth.uid() = created_by);