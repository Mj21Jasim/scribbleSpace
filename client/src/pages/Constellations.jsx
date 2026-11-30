import { useEffect, useState } from "react";

import {
    Plus,
    Star,
    Trash2,
    X,
    Network,
    Sparkles,
    LoaderCircle
} from "lucide-react";

import { getStars } from "../services/starService";

import {
    getConstellations,
    createConstellation,
    updateConstellation,
    deleteConstellation
} from "../services/constellationService";

import "./Constellations.css";

function Constellations() {

    const [constellations, setConstellations] = useState([]);
    const [stars, setStars] = useState([]);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [showForm, setShowForm] = useState(false);

    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [color, setColor] = useState("#a78bfa");

    const [selectedStars, setSelectedStars] = useState([]);

    const [error, setError] = useState("");

    // LOAD DATA
    const loadData = async () => {
        try {
            setLoading(true);
            setError("");

            const [constellationData, starData] = await Promise.all([
                getConstellations(),
                getStars()
            ]);

            setConstellations(constellationData);
            setStars(starData);

        } catch (err) {
            console.error("Failed to load data:", err);

            setError(
                "Unable to load your Constellations. Please check your server."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    // RESET FORM
    const resetForm = () => {
        setName("");
        setDescription("");
        setColor("#a78bfa");
        setSelectedStars([]);
        setShowForm(false);
    };

    // TOGGLE STAR SELECTION
    const toggleStar = (starId) => {
        setSelectedStars((previousStars) =>
            previousStars.includes(starId)
                ? previousStars.filter((id) => id !== starId)
                : [...previousStars, starId]
        );
    };

    // CREATE CONSTELLATION
    const handleCreateConstellation = async (e) => {
        e.preventDefault();

        if (!name.trim()) {
            alert("Please enter a Constellation name.");
            return;
        }

        try {
            setSaving(true);

            const result = await createConstellation({
                name: name.trim(),
                description,
                color,
                stars: selectedStars
            });

            setConstellations((previous) => [
                result.constellation,
                ...previous
            ]);

            resetForm();

        } catch (err) {
            console.error("Failed to create Constellation:", err);

            alert("Unable to create Constellation. Please try again.");
        } finally {
            setSaving(false);
        }
    };

    // REMOVE STAR FROM CONSTELLATION
    const handleRemoveStar = async (constellation, starId) => {
        const updatedStars = constellation.stars
            .filter((star) => star._id !== starId)
            .map((star) => star._id);

        try {
            const result = await updateConstellation(
                constellation._id,
                {
                    stars: updatedStars
                }
            );

            setConstellations((previous) =>
                previous.map((item) =>
                    item._id === constellation._id
                        ? result.constellation
                        : item
                )
            );

        } catch (err) {
            console.error("Failed to remove Star:", err);

            alert("Unable to remove this Star.");
        }
    };

    // ADD STAR TO CONSTELLATION
    const handleAddStar = async (constellation, starId) => {

        if (!starId) return;

        const existingStars = constellation.stars.map(
            (star) => star._id
        );

        if (existingStars.includes(starId)) return;

        try {
            const result = await updateConstellation(
                constellation._id,
                {
                    stars: [...existingStars, starId]
                }
            );

            setConstellations((previous) =>
                previous.map((item) =>
                    item._id === constellation._id
                        ? result.constellation
                        : item
                )
            );

        } catch (err) {
            console.error("Failed to add Star:", err);

            alert("Unable to connect this Star.");
        }
    };

    // DELETE CONSTELLATION
    const handleDeleteConstellation = async (id) => {

        const confirmDelete = window.confirm(
            "Are you sure you want to delete this Constellation?"
        );

        if (!confirmDelete) return;

        try {
            await deleteConstellation(id);

            setConstellations((previous) =>
                previous.filter((item) => item._id !== id)
            );

        } catch (err) {
            console.error("Failed to delete Constellation:", err);

            alert("Unable to delete this Constellation.");
        }
    };

    // AVAILABLE STARS
    const getAvailableStars = (constellation) => {
        const connectedIds = constellation.stars.map(
            (star) => star._id
        );

        return stars.filter(
            (star) => !connectedIds.includes(star._id)
        );
    };

    return (

        <div className="constellations-page">

            {/* HEADER */}

            <div className="constellations-header">

                <div>
                    <div className="constellations-eyebrow">
                        <Sparkles size={15} />
                        YOUR CONNECTED IDEAS
                    </div>

                    <h1>Your Constellations</h1>

                    <p>
                        Connect meaningful ideas and discover
                        relationships across your universe.
                    </p>
                </div>

                <button
                    className="create-constellation-btn"
                    onClick={() => setShowForm(!showForm)}
                >
                    {showForm ? (
                        <X size={18} />
                    ) : (
                        <Plus size={18} />
                    )}

                    {showForm ? "Close" : "Create Constellation"}
                </button>

            </div>

            {/* CREATE FORM */}

            {showForm && (

                <form
                    className="constellation-form"
                    onSubmit={handleCreateConstellation}
                >

                    <h2>Create a new Constellation</h2>

                    <input
                        type="text"
                        placeholder="Constellation name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        required
                    />

                    <textarea
                        placeholder="Describe how these ideas are connected..."
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                    />

                    <div className="constellation-form-color">

                        <label>Choose a color</label>

                        <input
                            type="color"
                            value={color}
                            onChange={(e) => setColor(e.target.value)}
                        />

                    </div>

                    <h3>Connect Stars</h3>

                    {stars.length > 0 ? (

                        <div className="star-selection-list">

                            {stars.map((star) => (

                                <label
                                    key={star._id}
                                    className={`star-selection-item ${
                                        selectedStars.includes(star._id)
                                            ? "selected"
                                            : ""
                                    }`}
                                >

                                    <input
                                        type="checkbox"
                                        checked={selectedStars.includes(star._id)}
                                        onChange={() => toggleStar(star._id)}
                                    />

                                    <Star size={16} />

                                    <span>
                                        {star.title || "Untitled Star"}
                                    </span>

                                </label>

                            ))}

                        </div>

                    ) : (

                        <p className="constellation-empty-message">
                            No Stars available. Create some Stars in your Workspace first.
                        </p>

                    )}

                    <button
                        type="submit"
                        className="save-constellation-btn"
                        disabled={saving}
                    >
                        {saving ? "Creating..." : "Create Constellation"}
                    </button>

                </form>

            )}

            {/* ERROR */}

            {error && (
                <div className="constellation-error">
                    {error}
                </div>
            )}

            {/* LOADING */}

            {loading ? (

                <div className="constellation-loading">
                    <LoaderCircle size={25} />
                    <p>Discovering your Constellations...</p>
                </div>

            ) : (

                <>

                    {/* EMPTY STATE */}

                    {constellations.length === 0 && !error ? (

                        <div className="constellation-empty">

                            <div className="constellation-empty-icon">
                                <Network size={38} />
                            </div>

                            <h2>Your universe has room for connections.</h2>

                            <p>
                                Create your first Constellation and
                                connect Stars that share a meaningful idea.
                            </p>

                            <button
                                onClick={() => setShowForm(true)}
                                className="create-constellation-btn"
                            >
                                <Plus size={17} />
                                Create your first Constellation
                            </button>

                        </div>

                    ) : (

                        /* CONSTELLATION CARDS */

                        <div className="constellation-grid">

                            {constellations.map((constellation) => (

                                <div
                                    className="constellation-card"
                                    key={constellation._id}
                                >

                                    <div
                                        className="constellation-card-glow"
                                        style={{
                                            backgroundColor: constellation.color
                                        }}
                                    />

                                    <div className="constellation-card-header">

                                        <div
                                            className="constellation-icon"
                                            style={{
                                                color: constellation.color,
                                                backgroundColor: `${constellation.color}18`
                                            }}
                                        >
                                            <Sparkles size={23} />
                                        </div>

                                        <button
                                            className="delete-constellation-btn"
                                            onClick={() =>
                                                handleDeleteConstellation(
                                                    constellation._id
                                                )
                                            }
                                            title="Delete Constellation"
                                        >
                                            <Trash2 size={17} />
                                        </button>

                                    </div>

                                    <h2>{constellation.name}</h2>

                                    <p className="constellation-description">
                                        {constellation.description ||
                                            "A collection of connected ideas."}
                                    </p>

                                    <div className="connected-stars-heading">

                                        <span>
                                            <Star size={15} />
                                            Connected Stars
                                        </span>

                                        <span>
                                            {constellation.stars.length}
                                        </span>

                                    </div>

                                    <div className="connected-stars-list">

                                        {constellation.stars.map((star) => (

                                            <div
                                                className="connected-star-item"
                                                key={star._id}
                                            >

                                                <Star
                                                    size={15}
                                                    style={{
                                                        color: constellation.color
                                                    }}
                                                />

                                                <span>
                                                    {star.title || "Untitled Star"}
                                                </span>

                                                <button
                                                    onClick={() =>
                                                        handleRemoveStar(
                                                            constellation,
                                                            star._id
                                                        )
                                                    }
                                                    title="Remove Star"
                                                >
                                                    <X size={14} />
                                                </button>

                                            </div>

                                        ))}

                                        {constellation.stars.length === 0 && (

                                            <p className="no-connected-stars">
                                                No Stars connected yet.
                                            </p>

                                        )}

                                    </div>

                                    {/* ADD EXISTING STAR */}

                                    <div className="add-star-section">

                                        <select
                                            value=""
                                            onChange={(e) =>
                                                handleAddStar(
                                                    constellation,
                                                    e.target.value
                                                )
                                            }
                                        >

                                            <option value="">
                                                + Connect a Star
                                            </option>

                                            {getAvailableStars(constellation).map(
                                                (star) => (

                                                    <option
                                                        key={star._id}
                                                        value={star._id}
                                                    >
                                                        {star.title || "Untitled Star"}
                                                    </option>

                                                )
                                            )}

                                        </select>

                                    </div>

                                    <div className="constellation-card-footer">

                                        <span
                                            className="constellation-color-dot"
                                            style={{
                                                backgroundColor: constellation.color
                                            }}
                                        />

                                        <span>
                                            Created{" "}
                                            {new Date(
                                                constellation.createdAt
                                            ).toLocaleDateString()}
                                        </span>

                                    </div>

                                </div>

                            ))}

                        </div>

                    )}

                </>

            )}

        </div>
    );
}

export default Constellations;
