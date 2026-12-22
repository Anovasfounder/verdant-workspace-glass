// The Trusted Types "default" policy has to exist before the first Next.js file runs: Next's
// runtime loads script files by setting script.src, and with require-trusted-types-for 'script'
// the browser refuses that unless a default policy says yes. Installing it from app code
// (TrustedTypesBoot) was too late: React hoists Next's <script async> tags above everything in
// <head>, and a file loaded before our module ran left the page blank (seen on /admin).
//
// So the policy is created by TRUSTED_TYPES_BOOT, an inline script the root layout writes into
// <head>; the browser runs it while parsing, before any Next.js file. HTML goes to the DOMPurify
// sanitizer that src/lib/trusted-types.ts registers on window when the app code loads; HTML that
// arrives before then is refused. Script text and script URLs are checked right here.
// The same rules are in trusted-types.ts (a fallback when this script didn't run), tested in
// src/test/security-policy.test.ts.

/** Origins allowed to supply script files besides this site: Razorpay's checkout.js, and the JSONP
 *  calls it makes to its API. */
export const SCRIPT_ORIGINS = ["https://checkout.razorpay.com", "https://api.razorpay.com"];

// React DOM makes every client-rendered <script> element (e.g. the landing page's structured data)
// by setting this exact string as a scratch div's innerHTML and taking the child out. A script made
// through innerHTML never runs, and its text still has to pass createScript.
export const REACT_SCRIPT_SHELL = "<script></script>";

/** Where trusted-types.ts puts the DOMPurify-based sanitizer for the inline policy to call. */
export const SANITIZER_HOOK = "__quickleeSanitizeHtml";

// JSON for embedding in an inline <script>: "<" escaped so the "</script>" inside the shell
// string can't end the script element early.
const inline = (value: unknown) => JSON.stringify(value).replace(/</g, "\\u003c");

export const TRUSTED_TYPES_BOOT = `(function(){
var tt=window.trustedTypes;
if(!tt||tt.defaultPolicy)return;
var origins=${inline(SCRIPT_ORIGINS)},shell=${inline(REACT_SCRIPT_SHELL)},hook=${inline(SANITIZER_HOOK)};
try{tt.createPolicy("default",{
createHTML:function(s){if(s===shell)return s;var f=window[hook];if(typeof f==="function")return f(s);console.warn("[trusted-types] HTML refused: the sanitizer has not loaded yet");return null;},
createScript:function(s){try{JSON.parse(s);return s;}catch(e){console.warn("[trusted-types] blocked inline script text");return null;}},
createScriptURL:function(s){try{var u=new URL(s,location.href);if(u.origin===location.origin||origins.indexOf(u.origin)>=0)return s;}catch(e){}console.warn("[trusted-types] blocked script URL",String(s).slice(0,120));return null;}
});}catch(e){console.warn("[trusted-types] default policy not installed",e);}
})();`;
