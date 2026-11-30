import axios from "axios";

const api = axios.create({
    baseURL: "https://scribblespace-api.onrender.com/api",
    headers: {
        "Content-Type": "application/json"
    }
});

// Automatically attach JWT token to requests
api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem("scribbleSpaceToken");

        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }

        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

// Automatically handle expired or invalid sessions
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            localStorage.removeItem("scribbleSpaceToken");
            localStorage.removeItem("scribbleSpaceUser");
            localStorage.removeItem("scribbleSpaceUserId");

            if (window.location.pathname !== "/login") {
                window.location.href = "/login";
            }
        }

        return Promise.reject(error);
    }
);

export default api;
