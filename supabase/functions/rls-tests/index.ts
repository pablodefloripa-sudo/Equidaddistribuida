// Placeholder function so this directory is a valid Edge Function bundle.
// The real work lives in ./index_test.ts and is executed via `deno test`.
Deno.serve(() =>
  new Response(
    JSON.stringify({ ok: true, note: "This function only exists to host RLS tests." }),
    { headers: { "content-type": "application/json" } },
  )
);
