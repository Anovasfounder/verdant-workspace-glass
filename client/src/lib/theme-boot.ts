export const KEY = "verdant-theme";
export const NIGHT_KEY = "quicklee-landing-theme";
export const THEME_BOOT = `try{if(localStorage.getItem("${NIGHT_KEY}")==="dark")document.documentElement.classList.add("ql-night")}catch(e){}try{if(localStorage.getItem("${KEY}")==="light"){document.documentElement.classList.remove("dark");document.documentElement.style.colorScheme="light"}}catch(e){}`;
