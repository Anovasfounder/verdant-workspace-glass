const sheetRoutes = ["projects", "leads", "chats", "marketing", "clients", "documents", "money", "tools", "team", "settings", "profile", "client/projects", "client/documents", "client/payments", "client/messages", "client/meetings"];

export default {
  async redirects() {
    const moved = [
      { source: "/landing", destination: "/", permanent: true },
      { source: "/waitlist", destination: "/signup", permanent: true },
    ];
    return [...moved, ...sheetRoutes.map((route) => {
      const [first, second] = route.split("/");
      return {
        source: `/${route}`,
        destination: `${second ? "/client" : "/"}?sheet=${second ?? first}`,
        permanent: false,
      };
    })];
  },
};
