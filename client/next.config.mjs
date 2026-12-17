const sheetRoutes = ["leads", "chats", "clients", "money", "tools", "client/documents", "client/payments"];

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
