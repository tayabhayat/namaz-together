// Supabase Edge Function: delete-account
// Verifies the caller's JWT, enforces owned-circle disposition via request_account_deletion RPC,
// removes any private avatar object, and deletes the auth.users identity using server-only service role.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.8'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'method_not_allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const publishableOrAnonKey =
    Deno.env.get('SUPABASE_ANON_KEY') ?? Deno.env.get('SUPABASE_PUBLISHABLE_KEY')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

  if (!supabaseUrl || !publishableOrAnonKey || !serviceRoleKey) {
    return new Response(JSON.stringify({ error: 'server_misconfigured' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  const authHeader = req.headers.get('Authorization')
  if (!authHeader) {
    return new Response(JSON.stringify({ error: 'not_authenticated' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  const body = (await req.json().catch(() => ({}))) as {
    confirmText?: string
    deleteOwnedCircles?: boolean
  }

  if (body.confirmText !== 'DELETE') {
    return new Response(JSON.stringify({ error: 'confirmation_required' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  // Verify caller JWT via user-scoped client
  const userClient = createClient(supabaseUrl, publishableOrAnonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { autoRefreshToken: false, persistSession: false },
  })

  const {
    data: { user },
    error: userErr,
  } = await userClient.auth.getUser()

  if (userErr || !user) {
    return new Response(JSON.stringify({ error: 'not_authenticated' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  // Run transactional DB cleanup & owned-circle guard as the caller
  const { data: cleanupData, error: cleanupErr } = await userClient.rpc(
    'request_account_deletion',
    { p_delete_owned_circles: Boolean(body.deleteOwnedCircles) },
  )

  if (cleanupErr) {
    const status = cleanupErr.message.includes('owned_circles_require_disposition') ? 409 : 400
    return new Response(JSON.stringify({ error: cleanupErr.message }), {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  // Server-only admin client removes private storage avatar and auth identity
  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  const avatarPath = (cleanupData as { avatar_path?: string | null } | null)?.avatar_path
  if (avatarPath) {
    await adminClient.storage.from('avatars').remove([avatarPath])
  }

  const { error: deleteUserErr } = await adminClient.auth.admin.deleteUser(user.id)
  if (deleteUserErr) {
    return new Response(JSON.stringify({ error: 'auth_deletion_failed' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }

  return new Response(JSON.stringify({ deleted: true }), {
    status: 200,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
})

