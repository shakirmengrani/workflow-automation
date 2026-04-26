-- ============================================
-- Supabase-like Database Setup
-- Complete PostgreSQL schema for authentication and storage
-- ============================================

-- ============================================
-- 1. CREATE SCHEMAS
-- ============================================

CREATE SCHEMA IF NOT EXISTS auth;
CREATE SCHEMA IF NOT EXISTS storage;

-- ============================================
-- 2. EXTENSIONS
-- ============================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================
-- 3. AUTH SCHEMA TABLES
-- ============================================

-- Users table
CREATE TABLE auth.users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    instance_id UUID,
    email TEXT UNIQUE,
    encrypted_password TEXT,
    email_confirmed_at TIMESTAMPTZ,
    invited_at TIMESTAMPTZ,
    confirmation_token TEXT,
    confirmation_sent_at TIMESTAMPTZ,
    recovery_token TEXT,
    recovery_sent_at TIMESTAMPTZ,
    email_change_token_new TEXT,
    email_change TEXT,
    email_change_sent_at TIMESTAMPTZ,
    last_sign_in_at TIMESTAMPTZ,
    raw_app_meta_data JSONB DEFAULT '{}'::JSONB,
    raw_user_meta_data JSONB DEFAULT '{}'::JSONB,
    is_super_admin BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    phone TEXT UNIQUE,
    phone_confirmed_at TIMESTAMPTZ,
    phone_change TEXT,
    phone_change_token TEXT,
    phone_change_sent_at TIMESTAMPTZ,
    confirmed_at TIMESTAMPTZ GENERATED ALWAYS AS (LEAST(email_confirmed_at, phone_confirmed_at)) STORED,
    email_change_token_current TEXT,
    email_change_confirm_status SMALLINT DEFAULT 0,
    banned_until TIMESTAMPTZ,
    reauthentication_token TEXT,
    reauthentication_sent_at TIMESTAMPTZ,
    is_sso_user BOOLEAN DEFAULT FALSE,
    deleted_at TIMESTAMPTZ,
    is_anonymous BOOLEAN DEFAULT FALSE
);

-- Identities table (for OAuth providers)
CREATE TABLE auth.identities (
    id TEXT NOT NULL,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    identity_data JSONB NOT NULL,
    provider TEXT NOT NULL,
    last_sign_in_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    email TEXT GENERATED ALWAYS AS (lower((identity_data->>'email')::text)) STORED,
    PRIMARY KEY (provider, id)
);

-- Sessions table
CREATE TABLE auth.sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    factor_id UUID,
    aal TEXT,
    not_after TIMESTAMPTZ,
    refreshed_at TIMESTAMPTZ,
    user_agent TEXT,
    ip INET,
    tag TEXT
);

-- Refresh tokens table
CREATE TABLE auth.refresh_tokens (
    instance_id UUID,
    id BIGSERIAL PRIMARY KEY,
    token TEXT UNIQUE NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    revoked BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    parent TEXT,
    session_id UUID REFERENCES auth.sessions(id) ON DELETE CASCADE
);

-- Audit log table
CREATE TABLE auth.audit_log_entries (
    instance_id UUID,
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    payload JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    ip_address TEXT
);

-- Schema migrations table
CREATE TABLE auth.schema_migrations (
    version TEXT PRIMARY KEY
);

-- MFA (Multi-Factor Authentication) tables
CREATE TABLE auth.mfa_factors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    friendly_name TEXT,
    factor_type TEXT NOT NULL CHECK (factor_type IN ('totp', 'webauthn')),
    status TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    secret TEXT,
    phone TEXT,
    last_challenged_at TIMESTAMPTZ
);

CREATE TABLE auth.mfa_challenges (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    factor_id UUID NOT NULL REFERENCES auth.mfa_factors(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    verified_at TIMESTAMPTZ,
    ip_address INET,
    otp_code TEXT,
    web_authn_session_data JSONB
);

CREATE TABLE auth.mfa_amr_claims (
    session_id UUID NOT NULL REFERENCES auth.sessions(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    authentication_method TEXT NOT NULL,
    id UUID PRIMARY KEY DEFAULT gen_random_uuid()
);

-- SAML providers table
CREATE TABLE auth.saml_providers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sso_provider_id UUID NOT NULL,
    entity_id TEXT UNIQUE NOT NULL,
    metadata_xml TEXT NOT NULL,
    metadata_url TEXT,
    attribute_mapping JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE auth.saml_relay_states (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sso_provider_id UUID NOT NULL,
    request_id TEXT NOT NULL,
    for_email TEXT,
    redirect_to TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE auth.sso_providers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    resource_id TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE auth.sso_domains (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sso_provider_id UUID NOT NULL REFERENCES auth.sso_providers(id) ON DELETE CASCADE,
    domain TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- One-time tokens table (for email/phone verification, password reset)
CREATE TABLE auth.one_time_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    token_type TEXT NOT NULL,
    token_hash TEXT NOT NULL,
    relates_to TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    CONSTRAINT one_time_tokens_token_hash_token_type_key UNIQUE (token_hash, token_type)
);

-- Flow state table (for OAuth flows)
CREATE TABLE auth.flow_state (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID,
    auth_code TEXT NOT NULL,
    code_challenge_method TEXT NOT NULL,
    code_challenge TEXT NOT NULL,
    provider_type TEXT NOT NULL,
    provider_access_token TEXT,
    provider_refresh_token TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    authentication_method TEXT NOT NULL,
    auth_code_issued_at TIMESTAMPTZ
);

-- ============================================
-- 4. STORAGE SCHEMA TABLES
-- ============================================

-- Buckets table
CREATE TABLE storage.buckets (
    id TEXT PRIMARY KEY,
    name TEXT UNIQUE NOT NULL,
    owner UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    public BOOLEAN DEFAULT FALSE,
    avif_autodetection BOOLEAN DEFAULT FALSE,
    file_size_limit BIGINT,
    allowed_mime_types TEXT[],
    owner_id TEXT
);

-- Objects table
CREATE TABLE storage.objects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bucket_id TEXT REFERENCES storage.buckets(id) ON DELETE CASCADE,
    name TEXT,
    owner UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    last_accessed_at TIMESTAMPTZ DEFAULT NOW(),
    metadata JSONB,
    path_tokens TEXT[] GENERATED ALWAYS AS (string_to_array(name, '/')) STORED,
    version TEXT,
    owner_id TEXT,
    user_metadata JSONB,
    CONSTRAINT objects_bucketId_objname_unique UNIQUE(bucket_id, name)
);

-- Migrations table
CREATE TABLE storage.migrations (
    id INTEGER PRIMARY KEY,
    name TEXT UNIQUE NOT NULL,
    hash TEXT NOT NULL,
    executed_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- 5. INDEXES FOR PERFORMANCE
-- ============================================

-- Auth indexes
CREATE INDEX users_instance_id_idx ON auth.users(instance_id);
CREATE INDEX users_email_idx ON auth.users(email);
CREATE INDEX users_is_anonymous_idx ON auth.users(is_anonymous);

CREATE INDEX identities_user_id_idx ON auth.identities(user_id);
CREATE INDEX identities_email_idx ON auth.identities(email);

CREATE INDEX sessions_user_id_idx ON auth.sessions(user_id);
CREATE INDEX sessions_not_after_idx ON auth.sessions(not_after DESC);

CREATE INDEX refresh_tokens_instance_id_idx ON auth.refresh_tokens(instance_id);
CREATE INDEX refresh_tokens_instance_id_user_id_idx ON auth.refresh_tokens(instance_id, user_id);
CREATE INDEX refresh_tokens_parent_idx ON auth.refresh_tokens(parent);
CREATE INDEX refresh_tokens_session_id_revoked_idx ON auth.refresh_tokens(session_id, revoked);
CREATE INDEX refresh_tokens_updated_at_idx ON auth.refresh_tokens(updated_at DESC);

CREATE INDEX mfa_factors_user_id_idx ON auth.mfa_factors(user_id);
CREATE INDEX mfa_challenge_created_at_idx ON auth.mfa_challenges(created_at DESC);

CREATE INDEX flow_state_created_at_idx ON auth.flow_state(created_at DESC);

-- Storage indexes
CREATE INDEX objects_bucket_id_name_idx ON storage.objects(bucket_id, name);
CREATE INDEX objects_name_prefix_pattern_idx ON storage.objects(name text_pattern_ops);
CREATE INDEX buckets_owner_idx ON storage.buckets(owner);

-- ============================================
-- 6. DATABASE ROLES
-- ============================================

-- Create roles for different access levels
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'anon') THEN
        CREATE ROLE anon NOLOGIN NOINHERIT;
    END IF;
    
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'authenticated') THEN
        CREATE ROLE authenticated NOLOGIN NOINHERIT;
    END IF;
    
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'service_role') THEN
        CREATE ROLE service_role NOLOGIN NOINHERIT BYPASSRLS;
    END IF;
    
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'supabase_auth_admin') THEN
        CREATE ROLE supabase_auth_admin NOLOGIN NOINHERIT;
    END IF;
    
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'supabase_storage_admin') THEN
        CREATE ROLE supabase_storage_admin NOLOGIN NOINHERIT;
    END IF;
END
$$;

-- ============================================
-- 7. GRANT PERMISSIONS
-- ============================================

-- Auth schema permissions
GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
GRANT ALL ON SCHEMA auth TO supabase_auth_admin;
GRANT ALL ON ALL TABLES IN SCHEMA auth TO supabase_auth_admin, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA auth TO supabase_auth_admin, service_role;

-- Storage schema permissions
GRANT USAGE ON SCHEMA storage TO anon, authenticated, service_role;
GRANT ALL ON SCHEMA storage TO supabase_storage_admin;
GRANT ALL ON ALL TABLES IN SCHEMA storage TO supabase_storage_admin, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA storage TO supabase_storage_admin, service_role;

-- Public schema permissions
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON SCHEMA public TO postgres;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO anon, authenticated, service_role;

-- ============================================
-- 8. HELPER FUNCTIONS
-- ============================================

-- Function to get current user ID from JWT
CREATE OR REPLACE FUNCTION auth.uid()
RETURNS UUID
LANGUAGE sql STABLE
AS $$
    SELECT COALESCE(
        NULLIF(current_setting('request.jwt.claim.sub', true), ''),
        (NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
    )::uuid
$$;

-- Function to get user role from JWT
CREATE OR REPLACE FUNCTION auth.role()
RETURNS TEXT
LANGUAGE sql STABLE
AS $$
    SELECT COALESCE(
        NULLIF(current_setting('request.jwt.claim.role', true), ''),
        (NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role')
    )::text
$$;

-- Function to get user email from JWT
CREATE OR REPLACE FUNCTION auth.email()
RETURNS TEXT
LANGUAGE sql STABLE
AS $$
    SELECT COALESCE(
        NULLIF(current_setting('request.jwt.claim.email', true), ''),
        (NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'email')
    )::text
$$;

-- ============================================
-- 9. ENABLE ROW LEVEL SECURITY
-- ============================================

-- Enable RLS on storage tables
ALTER TABLE storage.buckets ENABLE ROW LEVEL SECURITY;
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

-- Enable RLS on auth tables that might be exposed
ALTER TABLE auth.users ENABLE ROW LEVEL SECURITY;

-- ============================================
-- 10. DEFAULT RLS POLICIES
-- ============================================

-- Bucket policies
CREATE POLICY "Allow public read access on public buckets"
ON storage.buckets FOR SELECT
TO public
USING (public = true);

CREATE POLICY "Allow authenticated users to read all buckets"
ON storage.buckets FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Allow service role full access to buckets"
ON storage.buckets FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

-- Object policies
CREATE POLICY "Allow public read access to public bucket objects"
ON storage.objects FOR SELECT
TO public
USING (bucket_id IN (
    SELECT id FROM storage.buckets WHERE public = true
));

CREATE POLICY "Allow authenticated users to upload objects"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (true);

CREATE POLICY "Allow users to update their own objects"
ON storage.objects FOR UPDATE
TO authenticated
USING (owner = auth.uid())
WITH CHECK (owner = auth.uid());

CREATE POLICY "Allow users to delete their own objects"
ON storage.objects FOR DELETE
TO authenticated
USING (owner = auth.uid());

CREATE POLICY "Allow service role full access to objects"
ON storage.objects FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

-- User policies (only allow users to see their own data)
CREATE POLICY "Users can view their own data"
ON auth.users FOR SELECT
TO authenticated
USING (auth.uid() = id);

CREATE POLICY "Users can update their own data"
ON auth.users FOR UPDATE
TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

-- Service role has full access
CREATE POLICY "Service role has full access to users"
ON auth.users FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

-- ============================================
-- 11. TRIGGERS FOR UPDATED_AT
-- ============================================

-- Function to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION auth.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Add triggers to relevant tables
CREATE TRIGGER on_auth_user_updated
    BEFORE UPDATE ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION auth.handle_updated_at();

CREATE TRIGGER on_auth_session_updated
    BEFORE UPDATE ON auth.sessions
    FOR EACH ROW
    EXECUTE FUNCTION auth.handle_updated_at();

CREATE TRIGGER on_storage_bucket_updated
    BEFORE UPDATE ON storage.buckets
    FOR EACH ROW
    EXECUTE FUNCTION auth.handle_updated_at();

CREATE TRIGGER on_storage_object_updated
    BEFORE UPDATE ON storage.objects
    FOR EACH ROW
    EXECUTE FUNCTION auth.handle_updated_at();

-- ============================================
-- 12. CREATE DEFAULT STORAGE BUCKETS (OPTIONAL)
-- ============================================

-- Example: Create an avatars bucket (public)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'avatars',
    'avatars',
    true,
    5242880, -- 5MB
    ARRAY['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp']
) ON CONFLICT (id) DO NOTHING;

-- Example: Create a private documents bucket
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES (
    'documents',
    'documents',
    false,
    52428800 -- 50MB
) ON CONFLICT (id) DO NOTHING;

-- ============================================
-- SETUP COMPLETE
-- ============================================

-- Verify setup
SELECT 'Auth schema tables:', count(*) FROM information_schema.tables WHERE table_schema = 'auth';
SELECT 'Storage schema tables:', count(*) FROM information_schema.tables WHERE table_schema = 'storage';
SELECT 'Database roles created:', count(*) FROM pg_roles WHERE rolname IN ('anon', 'authenticated', 'service_role');
SELECT 'Setup completed successfully!' as status;