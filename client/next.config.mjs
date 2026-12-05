const sheetRoutes = ["leads", "chats", "clients", "money", "tools", "client/documents", "client/payments"];

export default {
  async rewrites() {
    return [{
      source: "/__l5e/:path*",
      destination: "https://verdant-workspace-glass.lovable.app/__l5e/:path*",
    }];
  },
  async redirects() {
    return sheetRoutes.map((route) => {
      const [first, second] = route.split("/");
      return {
        source: `/${route}`,
        destination: `${second ? "/client" : "/"}?sheet=${second ?? first}`,
        permanent: false,
      };
    });
  },
};
