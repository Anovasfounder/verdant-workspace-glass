// Trusted Types for the whole page, set up before any Next.js file runs.
//
// TRUSTED_TYPES_BOOT is an inline script the root layout writes into <head>. It:
// 1. creates the "default" policy (script URLs from this site and Razorpay only, script text only
//    as JSON, HTML through the DOMPurify sanitizer src/lib/trusted-types.ts registers on window when
//    the app code loads; HTML before then is refused), then
// 2. switches enforcement on: it adds <meta http-equiv="Content-Security-Policy"
//    content="require-trusted-types-for 'script'">. From then on the browser refuses plain strings
//    at innerHTML, script.src, eval and friends unless the policy above lets them through.
//
// Why enforcement isn't in the CSP header (src/lib/csp.ts): with the header, any script.src set
// before this policy existed was refused and the page stayed blank. That happened on /admin: React
// puts Next's <script async> tags above this one, and a browser extension can create a "default"
// policy of its own first. Enforcing only after our policy exists removes both failures. If the
// default policy is already taken, enforcement stays off and the page still works (the nonce CSP
// still blocks injected scripts).
//
// The same rules are in trusted-types.ts (fallback when this script didn't run), tested in
// src/test/security-policy.test.ts.

/** Origins allowed to supply script files besides this site: Razorpay's checkout.js, and the JSONP
 *  calls it makes to its API. */
export const SCRIPT_ORIGINS = ["https://checkout.razorpay.com", "https://api.razorpay.com"];

// React DOM makes every client-rendered <script> element (e.g. the landing page's structured data)
// by setting this exact string as a scratch div's innerHTML and taking the child out. A script made
// through innerHTML never runs, and its text still has to pass createScript.
export const REACT_SCRIPT_SHELL = "<script></script>";

/** The CSP that turns enforcement on, added as a <meta> once our default policy exists. */
export const ENFORCE_TRUSTED_TYPES = "require-trusted-types-for 'script'";

/** Where trusted-types.ts puts the DOMPurify-based sanitizer for the inline policy to call. */
export const SANITIZER_HOOK = "__quickleeSanitizeHtml";

// JSON for embedding in an inline <script>: "<" escaped so the "</script>" inside the shell
// string can't end the script element early.
const inline = (value: unknown) => JSON.stringify(value).replace(/</g, "\\u003c");

export const TRUSTED_TYPES_BOOT = `(function(){
var tt=window.trustedTypes;
if(!tt)return;
if(tt.defaultPolicy){console.warn("[trusted-types] another script (a browser extension?) created the default policy first; enforcement stays off");return;}
var origins=${inline(SCRIPT_ORIGINS)},shell=${inline(REACT_SCRIPT_SHELL)},hook=${inline(SANITIZER_HOOK)};
try{tt.createPolicy("default",{
createHTML:function(s){if(s===shell)return s;var f=window[hook];if(typeof f==="function")return f(s);console.warn("[trusted-types] HTML refused: the sanitizer has not loaded yet");return null;},
createScript:function(s){try{JSON.parse(s);return s;}catch(e){console.warn("[trusted-types] blocked inline script text");return null;}},
createScriptURL:function(s){try{var u=new URL(s,location.href);if(u.origin===location.origin||origins.indexOf(u.origin)>=0)return s;}catch(e){}console.warn("[trusted-types] blocked script URL",String(s).slice(0,120));return null;}
});}catch(e){console.warn("[trusted-types] default policy not installed",e);return;}
var m=document.createElement("meta");m.httpEquiv="Content-Security-Policy";m.content=${inline(ENFORCE_TRUSTED_TYPES)};document.head.appendChild(m);
})();`;
