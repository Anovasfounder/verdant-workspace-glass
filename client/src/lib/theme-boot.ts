export const KEY = "verdant-theme";
export const NIGHT_KEY = "quicklee-landing-theme";
export const SYSTEM_THEME_PATH = /^\/(login|signup)\/?$/;
export const DARK_QUERY = "(prefers-color-scheme: dark)";
export const MOTION_BOOT_KEY = "quicklee-reduce-motion";
export const THEME_BOOT = `try{if(sessionStorage.getItem("ql-boot"))document.documentElement.dataset.boot="quick";sessionStorage.setItem("ql-boot","1")}catch(e){}try{if(localStorage.getItem("${MOTION_BOOT_KEY}")==="on"||matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.dataset.motion="reduce"}catch(e){}try{if(localStorage.getItem("${NIGHT_KEY}")==="dark")document.documentElement.classList.add("ql-night")}catch(e){}try{if(${SYSTEM_THEME_PATH}.test(location.pathname)?!matchMedia("${DARK_QUERY}").matches:localStorage.getItem("${KEY}")==="light"){document.documentElement.classList.remove("dark");document.documentElement.style.colorScheme="light"}}catch(e){}`;
