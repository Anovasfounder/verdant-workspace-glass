export const KEY = "verdant-theme";
export const THEME_BOOT = `try{var t=localStorage.getItem("${KEY}");if(t==="dark"){document.documentElement.classList.add("dark");document.documentElement.style.colorScheme="dark"}}catch(e){}`;
