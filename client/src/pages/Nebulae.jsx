import { useEffect, useState } from "react";

import {
    Plus,
    Folder,
    FolderOpen,
    Sparkles,
    Trash2,
    X,
    ChevronRight,
    FileText,
    Pencil
} from "lucide-react";

import api from "../services/api";

import "./Nebulae.css";

function Nebulae() {
    const [nebulae, setNebulae] = useState([]);
    const [stars, setStars] = useState([]);

    const [expandedFolders, setExpandedFolders] = useState({});

    const [showForm, setShowForm] = useState(false);
    const [parentNebula, setParentNebula] = useState(null);

    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [color, setColor] = useState("#a78bfa");

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [status, setStatus] = useState("");

    // LOAD FOLDERS AND STARS
    const loadData = async () => {
        try {
            setError("");

            const [nebulaResponse, starResponse] = await Promise.all([
                api.get("/nebulae"),
                api.get("/stars")
            ]);

            setNebulae(nebulaResponse.data);
            setStars(starResponse.data);

        } catch (err) {
            console.error("Failed to load folders:", err);
            setError("Unable to load your folders and Stars.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    // TOGGLE FOLDER
    const toggleFolder = (folderId) => {
        setExpandedFolders((previous) => ({
            ...previous,
            [folderId]: !previous[folderId]
        }));
    };

    // OPEN CREATE FOLDER FORM
    const openCreateForm = (parentId = null) => {
        setParentNebula(parentId);
        setName("");
        setDescription("");
        setColor("#a78bfa");
        setError("");
        setShowForm(true);
    };

    // CREATE FOLDER OR SUBFOLDER
    const handleCreateNebula = async (e) => {
        e.preventDefault();

        if (!name.trim()) {
            setError("Please enter a folder name.");
            return;
        }

        try {
            setError("");
            setStatus("Creating folder...");

            const response = await api.post("/nebulae", {
                name: name.trim(),
                description: description.trim(),
                color,
                parentNebula
            });

            const newFolder = response.data.nebula;

            setNebulae((previous) => [
                newFolder,
                ...previous
            ]);

            // Automatically expand its parent
            if (parentNebula) {
                setExpandedFolders((previous) => ({
                    ...previous,
                    [parentNebula]: true
                }));
            }

            // Expand the new folder
            setExpandedFolders((previous) => ({
                ...previous,
                [newFolder._id]: true
            }));

            setShowForm(false);
            setStatus("Folder created successfully!");

        } catch (err) {
            console.error("Failed to create folder:", err);
            setError(
                err.response?.data?.message ||
                "Unable to create this folder."
            );
            setStatus("");
        }
    };

    // MOVE STAR TO ANOTHER FOLDER
    const handleMoveStar = async (starId, folderId) => {
        try {
            setError("");
            setStatus("Moving Star...");

            await api.put(`/stars/${starId}`, {
                nebula: folderId || null
            });

            await loadData();

            setStatus("Star moved successfully!");

        } catch (err) {
            console.error("Failed to move Star:", err);
            setError("Unable to move this Star.");
            setStatus("");
        }
    };

    // RENAME FOLDER
    const handleRenameFolder = async (folder) => {
        const newName = window.prompt(
            "Enter the new folder name:",
            folder.name
        );

        if (newName === null) return;

        if (!newName.trim()) {
            setError("Folder name cannot be empty.");
            return;
        }

        try {
            setError("");
            setStatus("Renaming folder...");

            const response = await api.put(
                `/nebulae/${folder._id}`,
                {
                    name: newName.trim()
                }
            );

            const updatedFolder = response.data.nebula;

            setNebulae((previous) =>
                previous.map((item) =>
                    item._id === folder._id
                        ? updatedFolder
                        : item
                )
            );

            setStatus("Folder renamed successfully!");

        } catch (err) {
            console.error("Failed to rename folder:", err);

            setError(
                err.response?.data?.message ||
                "Unable to rename this folder."
            );

            setStatus("");
        }
    };

    // MOVE FOLDER
    const handleMoveFolder = async (folder, newParentId) => {
        try {
            setError("");
            setStatus("Moving folder...");

            const response = await api.put(
                `/nebulae/${folder._id}`,
                {
                    parentNebula: newParentId || null
                }
            );

            const updatedFolder = response.data.nebula;

            setNebulae((previous) =>
                previous.map((item) =>
                    item._id === folder._id
                        ? updatedFolder
                        : item
                )
            );

            // Expand the destination folder
            if (newParentId) {
                setExpandedFolders((previous) => ({
                    ...previous,
                    [newParentId]: true
                }));
            }

            setStatus("Folder moved successfully!");

        } catch (err) {
            console.error("Failed to move folder:", err);

            setError(
                err.response?.data?.message ||
                "Unable to move this folder."
            );

            setStatus("");
        }
    };

    // DELETE FOLDER
    const handleDeleteNebula = async (folder) => {
        const confirmed = window.confirm(
            `Delete the folder "${folder.name}"?\n\nThe folder must be empty before it can be deleted.`
        );

        if (!confirmed) return;

        try {
            setError("");

            await api.delete(`/nebulae/${folder._id}`);

            setNebulae((previous) =>
                previous.filter((item) => item._id !== folder._id)
            );

            setStatus("Folder deleted successfully!");

        } catch (err) {
            console.error("Failed to delete folder:", err);

            setError(
                err.response?.data?.message ||
                "Unable to delete this folder."
            );
        }
    };

    // GET STARS INSIDE A FOLDER
    const getFolderStars = (folderId) => {
        return stars.filter((star) => {
            const assignedFolder =
                star.nebula?._id || star.nebula;

            return assignedFolder?.toString() === folderId.toString();
        });
    };

    // GET CHILD FOLDERS
    const getChildFolders = (parentId) => {
        return nebulae.filter((folder) => {
            const folderParent =
                folder.parentNebula?._id || folder.parentNebula;

            if (parentId === null) {
                return !folderParent;
            }

            return folderParent?.toString() === parentId.toString();
        });
    };

    // CHECK WHETHER A FOLDER IS INSIDE ANOTHER FOLDER
    const isFolderInside = (folderId, targetId) => {
        const children = getChildFolders(folderId);

        for (const child of children) {
            if (child._id === targetId) {
                return true;
            }

            if (isFolderInside(child._id, targetId)) {
                return true;
            }
        }

        return false;
    };

    // RENDER FOLDER TREE
    const renderFolder = (folder, depth = 0) => {
        const isExpanded = Boolean(expandedFolders[folder._id]);

        const childFolders = getChildFolders(folder._id);
        const folderStars = getFolderStars(folder._id);

        return (
            <div className="nebula-tree-item" key={folder._id}>
                <div
                    className="nebula-folder-row"
                    style={{
                        paddingLeft: `${depth * 24 + 12}px`
                    }}
                >
                    <button
                        className={`nebula-folder-toggle ${isExpanded ? "expanded" : ""
                            }`}
                        onClick={() => toggleFolder(folder._id)}
                        aria-label={
                            isExpanded
                                ? "Collapse folder"
                                : "Expand folder"
                        }
                    >
                        <ChevronRight size={16} />
                    </button>

                    <div
                        className="nebula-folder-icon"
                        style={{
                            color: folder.color,
                            backgroundColor: `${folder.color}20`
                        }}
                    >
                        {isExpanded ? (
                            <FolderOpen size={19} />
                        ) : (
                            <Folder size={19} />
                        )}
                    </div>

                    <button
                        className="nebula-folder-name"
                        onClick={() => toggleFolder(folder._id)}
                    >
                        {folder.name}
                    </button>

                    <span className="nebula-folder-count">
                        {folderStars.length}
                    </span>

                    <button
                        className="nebula-folder-action"
                        title="Create subfolder"
                        onClick={() => openCreateForm(folder._id)}
                    >
                        <Plus size={16} />
                    </button>

                    <button
                        className="nebula-folder-action"
                        title="Rename folder"
                        onClick={() => handleRenameFolder(folder)}
                    >
                        <Pencil size={15} />
                    </button>

                    <select
                        className="nebula-folder-move-select"
                        title="Move folder"
                        value={
                            folder.parentNebula?._id ||
                            folder.parentNebula ||
                            ""
                        }
                        onChange={(e) =>
                            handleMoveFolder(folder, e.target.value)
                        }
                    >
                        <option value="">Root</option>

                        {nebulae
                            .filter((item) => {
                                if (item._id === folder._id) {
                                    return false;
                                }

                                if (isFolderInside(folder._id, item._id)) {
                                    return false;
                                }

                                return true;
                            })
                            .map((item) => (
                                <option
                                    key={item._id}
                                    value={item._id}
                                >
                                    {item.name}
                                </option>
                            ))}
                    </select>

                    <button
                        className="nebula-folder-action delete"
                        title="Delete folder"
                        onClick={() => handleDeleteNebula(folder)}
                    >
                        <Trash2 size={15} />
                    </button>
                </div>

                {isExpanded && (
                    <div className="nebula-folder-children">
                        {childFolders.map((child) =>
                            renderFolder(child, depth + 1)
                        )}

                        {folderStars.map((star) => (
                            <div
                                className="nebula-star-row"
                                key={star._id}
                                style={{
                                    paddingLeft: `${(depth + 1) * 24 + 42}px`
                                }}
                            >
                                <FileText size={16} />

                                <span className="nebula-star-title">
                                    {star.title}
                                </span>

                                <select
                                    value={folder._id}
                                    onChange={(e) =>
                                        handleMoveStar(
                                            star._id,
                                            e.target.value
                                        )
                                    }
                                    title="Move Star"
                                >
                                    <option value={folder._id}>
                                        In this folder
                                    </option>

                                    <option value="">
                                        Move to unfiled
                                    </option>

                                    {nebulae
                                        .filter(
                                            (item) =>
                                                item._id !== folder._id
                                        )
                                        .map((item) => (
                                            <option
                                                key={item._id}
                                                value={item._id}
                                            >
                                                {item.name}
                                            </option>
                                        ))}
                                </select>
                            </div>
                        ))}

                        {childFolders.length === 0 &&
                            folderStars.length === 0 && (
                                <p
                                    className="nebula-folder-empty"
                                    style={{
                                        paddingLeft: `${(depth + 1) * 24 + 42}px`
                                    }}
                                >
                                    This folder is empty.
                                </p>
                            )}
                    </div>
                )}
            </div>
        );
    };

    const rootFolders = getChildFolders(null);

    const unfiledStars = stars.filter((star) => !star.nebula);

    return (
        <div className="nebulae-page">
            {/* HEADER */}
            <div className="nebulae-header">
                <div>
                    <div className="nebulae-eyebrow">
                        <Sparkles size={15} />
                        ORGANIZE YOUR UNIVERSE
                    </div>

                    <h1>Your Nebulae</h1>

                    <p>
                        Organize your Stars into folders and subfolders.
                    </p>
                </div>

                <button
                    className="nebula-create-button"
                    onClick={() => openCreateForm(null)}
                >
                    <Plus size={18} />
                    New Folder
                </button>
            </div>

            {/* STATUS */}
            {status && (
                <p className="nebula-status">{status}</p>
            )}

            {error && (
                <p className="nebula-error">{error}</p>
            )}

            {/* CREATE FOLDER FORM */}
            {showForm && (
                <div className="nebula-form-card">
                    <div className="nebula-form-heading">
                        <h2>
                            {parentNebula
                                ? "Create Subfolder"
                                : "Create Folder"}
                        </h2>

                        <button
                            className="nebula-close-button"
                            onClick={() => setShowForm(false)}
                        >
                            <X size={19} />
                        </button>
                    </div>

                    {parentNebula && (
                        <p className="nebula-form-parent">
                            Inside:{" "}
                            {nebulae.find(
                                (item) => item._id === parentNebula
                            )?.name}
                        </p>
                    )}

                    <form onSubmit={handleCreateNebula}>
                        <label>Folder Name</label>

                        <input
                            type="text"
                            placeholder="e.g. Web Development"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            required
                        />

                        <label>Description</label>

                        <textarea
                            placeholder="What belongs in this folder?"
                            value={description}
                            onChange={(e) =>
                                setDescription(e.target.value)
                            }
                        />

                        <label>Folder Color</label>

                        <div className="nebula-color-row">
                            <input
                                type="color"
                                value={color}
                                onChange={(e) =>
                                    setColor(e.target.value)
                                }
                            />

                            <span>{color}</span>
                        </div>

                        <button
                            type="submit"
                            className="nebula-submit-button"
                        >
                            <Plus size={17} />
                            Create Folder
                        </button>
                    </form>
                </div>
            )}

            {/* FOLDER EXPLORER */}
            {loading ? (
                <div className="nebula-empty-state">
                    <Sparkles size={30} />
                    <p>Exploring your folders...</p>
                </div>
            ) : (
                <div className="nebula-explorer">
                    <div className="nebula-explorer-heading">
                        <Folder size={19} />
                        <h2>Folder Explorer</h2>
                        <span>{nebulae.length} folders</span>
                    </div>

                    {rootFolders.length === 0 ? (
                        <div className="nebula-explorer-empty">
                            <Folder size={30} />
                            <p>No folders yet. Create your first folder.</p>
                        </div>
                    ) : (
                        <div className="nebula-folder-tree">
                            {rootFolders.map((folder) =>
                                renderFolder(folder)
                            )}
                        </div>
                    )}

                    {/* UNFILED STARS */}
                    <div className="nebula-unfiled-section">
                        <div className="nebula-unfiled-heading">
                            <FileText size={18} />
                            <h3>Unfiled Stars</h3>
                            <span>{unfiledStars.length}</span>
                        </div>

                        {unfiledStars.length === 0 ? (
                            <p className="nebula-folder-empty">
                                All your Stars are organized.
                            </p>
                        ) : (
                            unfiledStars.map((star) => (
                                <div
                                    className="nebula-star-row unfiled"
                                    key={star._id}
                                >
                                    <FileText size={16} />

                                    <span className="nebula-star-title">
                                        {star.title}
                                    </span>

                                    <select
                                        value=""
                                        onChange={(e) =>
                                            handleMoveStar(
                                                star._id,
                                                e.target.value
                                            )
                                        }
                                    >
                                        <option value="">
                                            Move to folder
                                        </option>

                                        {nebulae.map((folder) => (
                                            <option
                                                key={folder._id}
                                                value={folder._id}
                                            >
                                                {folder.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

export default Nebulae;