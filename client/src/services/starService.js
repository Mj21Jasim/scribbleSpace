import api from "./api";

// Get all Stars
export const getStars = async () => {
    const response = await api.get("/stars");
    return response.data;
};

// Create a new Star
export const createStar = async (starData) => {
    const response = await api.post("/stars", starData);
    return response.data;
};

// Update an existing Star
export const updateStar = async (id, starData) => {
    const response = await api.put(`/stars/${id}`, starData);
    return response.data;
};

// Delete a Star
export const deleteStar = async (id) => {
    const response = await api.delete(`/stars/${id}`);
    return response.data;
};
