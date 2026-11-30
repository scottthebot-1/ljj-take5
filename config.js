// LJJ Take 5 & Look Sharp - app settings
// IT fill in CLIENT_ID after registering the app in Microsoft Entra ID.
// While CLIENT_ID is blank the app runs in DEMO mode with sample data.
window.LJJ_CONFIG = {
  CLIENT_ID: "",                                   // Entra app registration (SPA) client ID
  TENANT_ID: "e82edb7b-ebfd-4fe5-a784-ff35ba4f5ce9",
  SP_HOST: "https://ljjltd.sharepoint.com",
  SITE_PATH: "/sites/LJJTake5",
  LISTS: { cards: "Cards", projects: "Projects", roles: "App Roles", pdfs: "Card PDFs" },
  FIRST_ADMIN: "swilson@ljjltd.co.uk",
  BRAND: { purple: "#6E3CAA", purpleDark: "#4E2A7E" }
};
