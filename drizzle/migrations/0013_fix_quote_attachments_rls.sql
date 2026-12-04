-- Fix quote_attachments RLS policies on the live database so active
-- owner/admin/sales/staff users can read, upload, and soft-delete attachments
-- without relying on legacy app_private helper functions.
GRANT SELECT, INSERT, UPDATE ON public.quote_attachments TO authenticated;
GRANT ALL ON public.quote_attachments TO service_role;

ALTER TABLE public.quote_attachments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "quote attachments sensitive read" ON public.quote_attachments;
DROP POLICY IF EXISTS "quote attachments sales insert" ON public.quote_attachments;
DROP POLICY IF EXISTS "quote attachments owner admin delete" ON public.quote_attachments;
DROP POLICY IF EXISTS "quote attachments sales delete" ON public.quote_attachments;

CREATE POLICY "quote attachments sensitive read"
ON public.quote_attachments FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.profiles p
    JOIN public.user_roles ur ON ur.user_id = p.id
    WHERE p.id = auth.uid()
      AND p.status = 'active'
      AND (
        ur.role::text IN ('owner', 'admin')
        OR (deleted_at IS NULL AND ur.role::text IN ('sales', 'staff'))
      )
  )
);

CREATE POLICY "quote attachments sales insert"
ON public.quote_attachments FOR INSERT TO authenticated
WITH CHECK (
  deleted_at IS NULL
  AND (uploaded_by IS NULL OR uploaded_by = auth.uid())
  AND EXISTS (
    SELECT 1
    FROM public.profiles p
    JOIN public.user_roles ur ON ur.user_id = p.id
    WHERE p.id = auth.uid()
      AND p.status = 'active'
      AND ur.role::text IN ('owner', 'admin', 'sales', 'staff')
  )
  AND EXISTS (
    SELECT 1
    FROM public.quotations q
    WHERE q.id = quote_attachments.quotation_id
  )
);

CREATE POLICY "quote attachments sales delete"
ON public.quote_attachments FOR UPDATE TO authenticated
USING (
  deleted_at IS NULL
  AND EXISTS (
    SELECT 1
    FROM public.profiles p
    JOIN public.user_roles ur ON ur.user_id = p.id
    WHERE p.id = auth.uid()
      AND p.status = 'active'
      AND ur.role::text IN ('owner', 'admin', 'sales', 'staff')
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.profiles p
    JOIN public.user_roles ur ON ur.user_id = p.id
    WHERE p.id = auth.uid()
      AND p.status = 'active'
      AND ur.role::text IN ('owner', 'admin', 'sales', 'staff')
  )
);

NOTIFY pgrst, 'reload schema';
