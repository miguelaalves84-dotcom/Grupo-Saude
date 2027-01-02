/* Tabelas de login (Better Auth) — copiadas da definição da base de identidade de testes; usadas na base de produção. */
CREATE TABLE IF NOT EXISTS gs_identity_users(
  "id" text NOT NULL,
  "name" text NOT NULL,
  "email" text NOT NULL,
  "emailVerified" boolean NOT NULL,
  "image" text,
  "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "updatedAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "twoFactorEnabled" boolean,
  CONSTRAINT "gs_identity_users_email_key" UNIQUE (email),
  CONSTRAINT "gs_identity_users_pkey" PRIMARY KEY (id)
);
CREATE TABLE IF NOT EXISTS gs_identity_accounts(
  "id" text NOT NULL,
  "accountId" text NOT NULL,
  "providerId" text NOT NULL,
  "userId" text NOT NULL,
  "accessToken" text,
  "refreshToken" text,
  "idToken" text,
  "accessTokenExpiresAt" timestamp with time zone,
  "refreshTokenExpiresAt" timestamp with time zone,
  "scope" text,
  "password" text,
  "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "updatedAt" timestamp with time zone NOT NULL,
  CONSTRAINT "gs_identity_accounts_pkey" PRIMARY KEY (id)
);
CREATE TABLE IF NOT EXISTS gs_identity_sessions(
  "id" text NOT NULL,
  "expiresAt" timestamp with time zone NOT NULL,
  "token" text NOT NULL,
  "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "updatedAt" timestamp with time zone NOT NULL,
  "ipAddress" text,
  "userAgent" text,
  "userId" text NOT NULL,
  CONSTRAINT "gs_identity_sessions_token_key" UNIQUE (token),
  CONSTRAINT "gs_identity_sessions_pkey" PRIMARY KEY (id)
);
CREATE TABLE IF NOT EXISTS gs_identity_verifications(
  "id" text NOT NULL,
  "identifier" text NOT NULL,
  "value" text NOT NULL,
  "expiresAt" timestamp with time zone NOT NULL,
  "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "updatedAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
  CONSTRAINT "gs_identity_verifications_pkey" PRIMARY KEY (id)
);
CREATE TABLE IF NOT EXISTS gs_identity_factors(
  "id" text NOT NULL,
  "secret" text NOT NULL,
  "backupCodes" text NOT NULL,
  "userId" text NOT NULL,
  "verified" boolean,
  "failedVerificationCount" integer,
  "lockedUntil" timestamp with time zone,
  CONSTRAINT "gs_identity_factors_pkey" PRIMARY KEY (id)
);
CREATE TABLE IF NOT EXISTS gs_identity_rate_limits(
  "id" text NOT NULL,
  "key" text NOT NULL,
  "count" integer NOT NULL,
  "lastRequest" bigint NOT NULL,
  CONSTRAINT "gs_identity_rate_limits_key_key" UNIQUE (key),
  CONSTRAINT "gs_identity_rate_limits_pkey" PRIMARY KEY (id)
);
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='gs_identity_accounts_userId_fkey') THEN ALTER TABLE gs_identity_accounts ADD CONSTRAINT "gs_identity_accounts_userId_fkey" FOREIGN KEY ("userId") REFERENCES gs_identity_users(id) ON DELETE CASCADE; END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='gs_identity_sessions_userId_fkey') THEN ALTER TABLE gs_identity_sessions ADD CONSTRAINT "gs_identity_sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES gs_identity_users(id) ON DELETE CASCADE; END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='gs_identity_factors_userId_fkey') THEN ALTER TABLE gs_identity_factors ADD CONSTRAINT "gs_identity_factors_userId_fkey" FOREIGN KEY ("userId") REFERENCES gs_identity_users(id) ON DELETE CASCADE; END IF; END $$;
CREATE INDEX IF NOT EXISTS "gs_identity_accounts_userId_idx" ON public.gs_identity_accounts USING btree ("userId");
CREATE INDEX IF NOT EXISTS "gs_identity_sessions_userId_idx" ON public.gs_identity_sessions USING btree ("userId");
CREATE INDEX IF NOT EXISTS gs_identity_verifications_identifier_idx ON public.gs_identity_verifications USING btree (identifier);
CREATE INDEX IF NOT EXISTS gs_identity_factors_secret_idx ON public.gs_identity_factors USING btree (secret);
CREATE INDEX IF NOT EXISTS "gs_identity_factors_userId_idx" ON public.gs_identity_factors USING btree ("userId");
