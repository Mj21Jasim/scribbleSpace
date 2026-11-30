import api from "./api";

// GET ALL NEBULAE
export const getNebulae = async () => {
    const response = await api.get("/nebulae");
    return response.data;
};

// CREATE NEBULA
export const createNebula = async (nebulaData) => {
    const response = await api.post("/nebulae", nebulaData);
    return response.data;
};

// UPDATE NEBULA
export const updateNebula = async (id, nebulaData) => {
    const response = await api.put(`/nebulae/${id}`, nebulaData);
    return response.data;
};

// DELETE NEBULA
export const deleteNebula = async (id) => {
    const response = await api.delete(`/nebulae/${id}`);
    return response.data;
};
