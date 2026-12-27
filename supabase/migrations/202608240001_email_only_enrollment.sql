-- Enrollment requires a verified email and accepted policies only.
-- Keep phone columns and existing values for backward compatibility, but do not
-- require a phone value for newly enrolled users.
alter table public.convosphere_users
  alter column phone drop not null;
