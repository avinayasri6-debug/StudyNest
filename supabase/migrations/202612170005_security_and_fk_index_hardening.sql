-- 202612170005_security_and_fk_index_hardening.sql
-- Resolves Supabase security advisor (0028/0029) on handle_new_auth_user() RPC exposure
-- and performance advisor (0001) covering indexes for composite foreign keys.

-- Restrict SECURITY DEFINER trigger function from direct PostgREST /rpc execution
REVOKE ALL ON FUNCTION public.handle_new_auth_user() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.handle_new_auth_user() FROM anon;
REVOKE ALL ON FUNCTION public.handle_new_auth_user() FROM authenticated;

-- Add covering indexes for composite foreign keys
CREATE INDEX IF NOT EXISTS idx_ai_messages_conv_student
  ON public.ai_messages (conversation_id, student_id);

CREATE INDEX IF NOT EXISTS idx_subject_topics_unit_subject
  ON public.subject_topics (unit_id, subject_id);
