import axios from "axios";
const endpoint = import.meta.env.VITE_API_URL;
if (!endpoint || !/^https:\/\/[^/]+\/api$/.test(endpoint))
  throw new Error("Set VITE_API_URL to the deployed HTTPS API including /api");
export const api = axios.create({ baseURL: endpoint, timeout: 180000 });
api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem("desk-session");
  if (token) config.headers.Authorization = "Bearer " + token;
  return config;
});
api.interceptors.response.use(
  (r) => r,
  (e) => {
    if (e.response?.status === 401 && e.config.url !== "/session") {
      sessionStorage.removeItem("desk-session");
      window.dispatchEvent(new Event("signed-out"));
    }
    return Promise.reject(e);
  },
);
api.interceptors.response.use(
  (r) => r.data,
  (e) => Promise.reject(new Error(e.response?.data?.error || e.message)),
);
export const states = ["Open", "In Progress", "Resolved", "Closed"],
  priorities = ["Low", "Medium", "High", "Urgent"],
  categories = [
    "Account management",
    "Password reset",
    "Payment issues",
    "Refunds",
    "Order tracking",
    "Shipping",
    "Product troubleshooting",
    "Returns",
    "Warranty",
    "Subscription management",
    "Other",
  ];
export const notify = (message) =>
  window.dispatchEvent(new CustomEvent("notice", { detail: message }));
