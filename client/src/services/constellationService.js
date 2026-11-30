import api from "./api";

// GET ALL CONSTELLATIONS
export const getConstellations = async () => {
    const response = await api.get("/constellations");
    return response.data;
};

// CREATE CONSTELLATION
export const createConstellation = async (data) => {
    const response = await api.post("/constellations", data);
    return response.data;
};

// UPDATE CONSTELLATION
export const updateConstellation = async (id, data) => {
    const response = await api.put(`/constellations/${id}`, data);
    return response.data;
};

// DELETE CONSTELLATION
export const deleteConstellation = async (id) => {
    const response = await api.delete(`/constellations/${id}`);
    return response.data;
};