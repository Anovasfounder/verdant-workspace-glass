export const KEY = "verdant-theme";
export const THEME_BOOT = `try{if(localStorage.getItem("${KEY}")==="light"){document.documentElement.classList.remove("dark");document.documentElement.style.colorScheme="light"}}catch(e){}`;
