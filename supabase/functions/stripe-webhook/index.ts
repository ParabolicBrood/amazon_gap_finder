import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.0"

serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 })
  }

  try {
    const signature = req.headers.get('stripe-signature')
    const body = await req.text()
    
    // For production, verify signature with Stripe SDK. Here we parse the event JSON.
    const event = JSON.parse(body)

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    if (event.type === 'invoice.payment_succeeded') {
      const subscription = event.data.object
      const customerId = subscription.customer
      const customerEmail = subscription.customer_email

      // Find user profile by customer ID or email
      let userId = null
      const { data: profile } = await supabase
        .from('profiles')
        .select('id')
        .eq('stripe_customer_id', customerId)
        .single()

      if (profile) {
        userId = profile.id
      } else if (customerEmail) {
        const { data: userByEmail } = await supabase
          .from('profiles')
          .select('id')
          .eq('email', customerEmail)
          .single()
        if (userByEmail) userId = userByEmail.id
      }

      if (userId) {
        // Upgrade to Pro: set subscription status and unlimited daily limits
        await supabase
          .from('profiles')
          .update({ subscription_status: 'pro', stripe_customer_id: customerId })
          .eq('id', userId)

        await supabase
          .from('scan_credits')
          .update({ daily_limit: 9999 })
          .eq('user_id', userId)
      }
    } else if (event.type === 'customer.subscription.deleted') {
      const subscription = event.data.object
      const customerId = subscription.customer

      const { data: profile } = await supabase
        .from('profiles')
        .select('id')
        .eq('stripe_customer_id', customerId)
        .single()

      if (profile) {
        // Revert to free tier
        await supabase
          .from('profiles')
          .update({ subscription_status: 'free' })
          .eq('id', profile.id)

        await supabase
          .from('scan_credits')
          .update({ daily_limit: 15 })
          .eq('user_id', profile.id)
      }
    }

    return new Response(JSON.stringify({ received: true }), {
      headers: { 'Content-Type': 'application/json' },
      status: 200,
    })
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      headers: { 'Content-Type': 'application/json' },
      status: 400,
    })
  }
})
