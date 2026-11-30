import api from "./api";

// Get all Spaceboards for the logged-in user
export const getSpaceboards = async () => {
    const response = await api.get("/spaceboards");
    return response.data;
};

// Create a new Spaceboard
export const createSpaceboard = async (spaceboardData) => {
    const response = await api.post(
        "/spaceboards",
        spaceboardData
    );

    return response.data;
};

// Update a Spaceboard
export const updateSpaceboard = async (id, spaceboardData) => {
    const response = await api.put(
        `/spaceboards/${id}`,
        spaceboardData
    );

    return response.data;
};

// Delete a Spaceboard
export const deleteSpaceboard = async (id) => {
    const response = await api.delete(
        `/spaceboards/${id}`
    );

    return response.data;
};