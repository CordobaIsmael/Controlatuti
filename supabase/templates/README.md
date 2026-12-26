# Plantilla de correo — Activación de cuenta (ControlaTuti)

Archivo listo para pegar en **Supabase Auth → Emails → Confirm signup**:
- Plantilla HTML: [`confirm-signup.html`](./confirm-signup.html)

## Asunto sugerido (Subject)

```text
Confirmá tu correo y activá tu cuenta en ControlaTuti
```

## Variables de Supabase utilizadas

| Variable | Qué muestra |
| --- | --- |
| `{{ .Data.display_name }}` | Nombre que el usuario ingresó al crear la cuenta (si lo dejó vacío, saluda con `"Hola,"`). |
| `{{ .Email }}` | Correo electrónico registrado. |
| `{{ .ConfirmationURL }}` | Enlace oficial de verificación de Supabase Auth (redirige a `/auth/callback`). |
| `{{ .SiteURL }}` | URL base configurada en Supabase (`https://controlatuti.vercel.app`). |

## Cómo activarla en Supabase (`gunynlehgavwedtojpxm`)

1. Abrí **Authentication → Emails → Confirm signup** en el panel de Supabase:
   `https://supabase.com/dashboard/project/gunynlehgavwedtojpxm/auth/templates`
2. Pegá el **Asunto** de arriba en *Subject heading*.
3. Copiá todo el contenido de [`confirm-signup.html`](./confirm-signup.html) y pegalo en *Message body*.
4. Guardá los cambios.

> **Importante para proyectos en plan Free (creados a partir de junio 2026):**
> Supabase exige configurar un **Custom SMTP** para poder editar las plantillas de correo en el plan gratuito (además elimina el límite de 2 correos/hora del servidor integrado).
> La opción más rápida y gratuita es **Resend** (3.000 correos/mes gratis):
> 1. Creá una API key en [resend.com](https://resend.com).
> 2. En Supabase, andá a **Project Settings → Authentication → SMTP Settings** y activá *Enable Custom SMTP*:
>    - **Host:** `smtp.resend.com`
>    - **Port:** `465`
>    - **Username:** `resend`
>    - **Password:** tu `re_...` API Key
>    - **Sender name:** `ControlaTuti`
>    - **Sender email:** tu correo de dominio verificado en Resend (por ejemplo `hola@tudominio.com`)
> 3. Volvé a **Authentication → Emails → Confirm signup** y ya te deja guardar la plantilla personalizada.
