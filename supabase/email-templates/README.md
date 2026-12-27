# ConvoSphere Supabase Email Templates

Copy each HTML file into Supabase Dashboard > Authentication > Emails > Templates.

Use these subjects:

- Confirm sign up: `Confirm your ConvoSphere account`
- Invite user: `You have been invited to ConvoSphere`
- Magic link or OTP: `Sign in to ConvoSphere`
- Change email address: `Confirm your new ConvoSphere email`
- Reset password: `Reset your ConvoSphere password`
- Password changed: `Your ConvoSphere password was changed`
- Email address changed: `Your ConvoSphere email was changed`
- Phone number changed: `Your ConvoSphere phone number was changed`

The templates reference `{{ .SiteURL }}/logo.svg` for the ConvoSphere logo. In Supabase, set the Site URL to `https://convosphere2026.netlify.app` so the email resolves the logo as `https://convosphere2026.netlify.app/logo.svg`.
